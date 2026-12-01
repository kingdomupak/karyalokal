'use strict';

const KEY = 'karyalokal_v3';
const SAH = ['dibayar', 'dikemas', 'dikirim', 'selesai'];           // status pesanan yang dihitung sebagai penjualan
const ONGKIR = { 'JNE Reguler': 15000, 'J&T Express': 12000, 'Pos Indonesia': 10000 };
const WARNA = ['#f3d9c4', '#d9e4d0', '#e9d4e4', '#d4e1ea', '#f1e3b8', '#e6d2c6'];
const EMOJI = ['👜', '🏺', '📿', '🥣', '🧶', '🕯️', '🎁', '🪵', '🌿', '🎨'];
const ARTISAN_LOGIN_ID = 1;                                          // artisan demo = "Rumah Sari"

/* ---------- Utilitas ---------- */
const $ = (s, r = document) => r.querySelector(s);
const rp = n => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const hari = iso => new Date(iso).toLocaleDateString('sv-SE');       // yyyy-mm-dd (zona waktu lokal)
const tglIndo = iso => new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const warnaKat = id => WARNA[(id - 1) % WARNA.length];
const badge = s => `<span class="badge ${esc(s)}">${esc(String(s).replace(/_/g, ' '))}</span>`;
const nextId = arr => arr.reduce((m, x) => Math.max(m, x.id), 0) + 1;
const aid = () => (S.user && S.user.artisanId) || ARTISAN_LOGIN_ID;       // id artisan yang sedang login
async function sha(s) {                                                  // hash password akun yang didaftarkan
  try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  catch (e) { let h = 5381; for (const c of s) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return 'x' + h; }
}

/* ---------- State ---------- */
function seedPesanan() {
  const t = d => new Date(Date.now() - d * 864e5).toISOString();
  const item = (id, qty) => { const p = PRODUK_AWAL.find(x => x.id === id); return { id, nama: p.nama, harga: p.harga, qty }; };
  const buat = (kode, d, items, status, metode) => {
    const sub = items.reduce((a, i) => a + i.harga * i.qty, 0);
    return { kode, tgl: t(d), pemilik: 'Pembeli Demo', nama: 'Pembeli Demo', telepon: '081234567890', alamat: 'Jl. Contoh No. 1, Surabaya',
             kurir: 'JNE Reguler', ongkir: 15000, total: sub + 15000, items, status, metode };
  };
  return [
    buat('KL0001A', 0, [item(1, 1), item(3, 2)], 'dibayar', 'QRIS'),
    buat('KL0002B', 3, [item(2, 1)], 'dikirim', 'Virtual Account'),
    buat('KL0003C', 8, [item(4, 3), item(6, 2)], 'selesai', 'E-Wallet'),
    buat('KL0004D', 1, [item(5, 1)], 'menunggu_pembayaran', null)
  ];
}
function seed() {
  return { v: 1, user: null, wishlist: [], cart: [], kategori: clone(KATEGORI_AWAL), artisan: clone(ARTISAN_AWAL),
           produk: clone(PRODUK_AWAL), pesanan: seedPesanan(), akun: [], log: [] };
}
function load() {
  try { const r = JSON.parse(localStorage.getItem(KEY)); if (r && r.v === 1) { r.akun = r.akun || []; return r; } } catch (e) { /* abaikan */ }
  return seed();
}
let S = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* penyimpanan penuh/diblokir */ } };
function catat(aksi) { S.log.unshift({ aksi, tgl: new Date().toISOString(), oleh: S.user ? S.user.nama : 'sistem' }); S.log = S.log.slice(0, 30); }

/* ---------- Helper data ---------- */
const getProduk = id => S.produk.find(p => p.id === id);
const getArtisan = id => S.artisan.find(a => a.id === id);
const getKat = id => S.kategori.find(k => k.id === id);
const tampil = p => p.status === 'disetujui' && (getArtisan(p.artisanId) || {}).status === 'aktif';
function thumb(p, besar) {
  const foto = p.foto || `https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=900&q=80`;
  return `<div class="thumb ${besar ? 'besar' : ''}"><img src="${esc(foto)}" alt="${esc(p.nama)}" loading="lazy" onerror="this.style.display='none';this.parentElement.classList.add('foto-gagal')"></div>`;
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('tampil');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('tampil'), 2400);
}
const jmlCart = () => S.cart.reduce((a, c) => a + c.qty, 0);
function cartItems() {
  return S.cart.map(c => { const p = getProduk(c.id); return p && tampil(p) ? { ...p, qty: Math.min(c.qty, p.stok) } : null; })
               .filter(p => p && p.qty > 0);
}
function pesananSah(dari, sampai) {
  return S.pesanan.filter(o => SAH.includes(o.status) && (!dari || hari(o.tgl) >= dari) && (!sampai || hari(o.tgl) <= sampai));
}

/* ---------- Navigasi ---------- */
function renderNav() {
  const u = S.user, h = location.hash;
  const a = (href, label, extra = '') => `<a href="${href}" class="${h === href || (href !== '#/' && h.startsWith(href)) ? 'aktif' : ''}">${label}${extra}</a>`;
  let html = a('#/', 'Beranda') + a('#/kategori', 'Kategori') + a('#/wishlist', 'Wishlist', S.wishlist.length ? `<span class="pill">${S.wishlist.length}</span>` : '')
           + a('#/keranjang', 'Keranjang', jmlCart() ? `<span class="pill">${jmlCart()}</span>` : '');
  if (u) {
    if (u.role === 'artisan') html += a('#/artisan-panel', 'Dashboard Artisan');
    if (u.role === 'admin') html += a('#/admin', 'Admin Panel');
    html += a('#/pesanan', 'Pesanan') + `<button data-act="logout">Keluar (${esc(u.nama.split(' ')[0])})</button>`;
  } else html += a('#/login', 'Masuk');
  $('#nav').innerHTML = html;
}

/* ---------- Tampilan: Pembeli ---------- */
const F = { q: '', kat: 0, urut: 'terbaru' };      // filter beranda

function vBeranda() {
  return `
  <section class="hero">
    <h1>Temukan karya yang punya cerita.</h1>
    <p class="muted">Produk handmade dari artisan lokal.</p>
    <div class="filters">
      <input id="fq" type="search" placeholder="Cari produk..." value="${esc(F.q)}" aria-label="Cari produk">
      <select id="fkat" aria-label="Kategori"><option value="0">Semua kategori</option>
        ${S.kategori.map(k => `<option value="${k.id}" ${F.kat === k.id ? 'selected' : ''}>${esc(k.nama)}</option>`).join('')}</select>
      <select id="furut" aria-label="Urutkan">
        ${[['terbaru', 'Terbaru'], ['termurah', 'Termurah'], ['termahal', 'Termahal'], ['populer', 'Terlaris']]
          .map(([v, l]) => `<option value="${v}" ${F.urut === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    </div>
  </section>
  <div id="grid" class="grid"></div>`;
}
function renderGrid() {
  const q = F.q.trim().toLowerCase();
  let list = S.produk.filter(tampil)
    .filter(p => !F.kat || p.kategoriId === F.kat)
    .filter(p => !q || [p.nama, p.deskripsi, (getArtisan(p.artisanId) || {}).nama].join(' ').toLowerCase().includes(q));
  const urut = { terbaru: (a, b) => b.id - a.id, termurah: (a, b) => a.harga - b.harga, termahal: (a, b) => b.harga - a.harga, populer: (a, b) => b.terjual - a.terjual };
  list.sort(urut[F.urut] || urut.terbaru);
  $('#grid').innerHTML = list.length ? list.map(kartu).join('') : '<p class="note" style="grid-column:1/-1">Belum ada produk yang cocok.</p>';
}
function kartu(p) {
  const a = getArtisan(p.artisanId), fav = S.wishlist.includes(p.id);
  return `<article class="produk">
    <div style="position:relative">${thumb(p)}
      <button class="wish" data-act="wish" data-id="${p.id}" aria-label="${fav ? 'Hapus dari' : 'Tambah ke'} favorit" aria-pressed="${fav}">${fav ? '♥' : '♡'}</button>
      ${p.stok < 1 ? '<span class="habis">Stok habis</span>' : ''}</div>
    <div class="isi">
      <small class="muted">${esc((getKat(p.kategoriId) || {}).nama)} · ${esc(a ? a.nama : '')}</small>
      <h3 style="font-size:1rem;margin:0">${esc(p.nama)}</h3>
      <div class="harga">${rp(p.harga)}</div>
      ${p.stok > 0 ? `<small class="muted stok">Sisa stok: ${p.stok}</small>` : ''}
      <a class="btn out sm" href="#/produk/${p.id}">Lihat detail</a>
    </div></article>`;
}

function galeri(p) {
  const l = [p.foto, ...(p.fotos || [])].filter(Boolean);
  if (l.length < 2) return '';
  return `<div class="galeri">${l.map((u, i) => `<button type="button" class="${i ? '' : 'aktif'}" data-act="foto" data-src="${esc(u)}" aria-label="Lihat foto ${i + 1}"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join('')}</div>`;
}

function vKategori(id) {
  if (!id) return `<h2>Kategori</h2><div class="cols-3">${S.kategori.map(k => {
    const n = S.produk.filter(p => p.kategoriId === k.id && tampil(p)).length;
    return `<a class="card kat" href="#/kategori/${k.id}" style="background:${warnaKat(k.id)}"><h3>${esc(k.nama)}</h3><small>${n} produk</small></a>`;
  }).join('')}</div>`;
  const k = getKat(+id);
  if (!k) return '<p class="note">Kategori tidak ditemukan.</p><a class="btn" href="#/kategori">Semua kategori</a>';
  const list = S.produk.filter(p => p.kategoriId === k.id && tampil(p));
  return `<a href="#/kategori">&larr; Semua kategori</a><h2 style="margin-top:.8rem">${esc(k.nama)}</h2>
    <div class="grid">${list.map(kartu).join('') || '<p class="note" style="grid-column:1/-1">Belum ada produk di kategori ini.</p>'}</div>`;
}

function vBantuan() {
  const q = [
    ['Bagaimana cara memesan?', 'Pilih produk, masukkan ke keranjang, isi alamat dan pilih kurir di halaman checkout, lalu lanjutkan ke pembayaran.'],
    ['Metode pembayaran apa yang tersedia?', 'Virtual Account, e-wallet, dan QRIS. Di versi demo ini pembayaran hanya simulasi dan tidak ada data kartu yang diminta.'],
    ['Berapa ongkos kirim?', 'Tergantung kurir yang dipilih saat checkout. Total biaya ditampilkan sebelum pesanan dibuat.'],
    ['Di mana saya melihat status pesanan?', 'Masuk ke akun, lalu buka menu Pesanan.'],
    ['Bagaimana menjadi artisan?', 'Buka halaman Daftar dan pilih peran Artisan. Admin akan mengaktifkan akun, setelah itu Anda dapat mengajukan produk untuk diverifikasi.'],
    ['Mengapa produk saya belum tampil?', 'Produk baru tampil setelah admin menyetujuinya. Jika diminta revisi, catatan admin muncul di dashboard artisan.']
  ];
  return `<div style="max-width:720px;margin-inline:auto"><h2>Bantuan</h2>
    <div class="faq">${q.map(([x, y]) => `<details><summary>${esc(x)}</summary><p>${esc(y)}</p></details>`).join('')}</div>
    <p class="small muted">Butuh bantuan lain? Hubungi halo@karyalokal.test, Senin–Jumat 09.00–17.00 WIB.</p></div>`;
}

function vDaftar() {
  return `<div style="max-width:560px;margin-inline:auto"><h2>Daftar akun</h2>
    <form class="card" data-form="daftar" novalidate><div id="rerr"></div>
      <div class="field"><label for="rp">Daftar sebagai</label><select id="rp" name="peran"><option value="pembeli">Pembeli</option><option value="artisan">Artisan / pembuat</option></select></div>
      <div class="field"><label for="rn">Nama lengkap</label><input id="rn" name="nama" required></div>
      <div class="field"><label for="re">Email</label><input id="re" name="email" type="email" autocomplete="username" required></div>
      <div class="field"><label for="rw">Password (minimal 6 karakter)</label><input id="rw" name="password" type="password" autocomplete="new-password" required></div>
      <div id="fartisan" hidden>
        <div class="field"><label for="rt">Nama toko / usaha</label><input id="rt" name="toko"></div>
        <div class="field"><label for="rk">Keahlian</label><input id="rk" name="keahlian"></div>
        <div class="field"><label for="rc">Kota</label><input id="rc" name="kota"></div>
        <div class="field"><label for="rb">Cerita pembuat</label><textarea id="rb" name="bio" rows="3"></textarea></div>
        <div class="note">Akun artisan diaktifkan admin lebih dulu sebelum dapat mengajukan produk.</div>
      </div>
      <button class="btn block">Daftar</button>
      <p class="small muted login-foot">Sudah punya akun? <a href="#/login">Masuk</a></p>
    </form></div>`;
}

function vProduk(id) {
  const p = getProduk(+id);
  if (!p || !tampil(p)) return '<p class="note">Produk tidak ditemukan.</p><a class="btn" href="#/">Kembali</a>';
  const a = getArtisan(p.artisanId), fav = S.wishlist.includes(p.id);
  const lain = S.produk.filter(x => x.artisanId === p.artisanId && x.id !== p.id && tampil(x)).slice(0, 4);
  return `
  <a href="#/">&larr; Kembali ke galeri</a>
  <div class="cols" style="margin-top:1rem">
    <div>${thumb(p, true)}${galeri(p)}</div>
    <div>
      <small class="muted">${esc((getKat(p.kategoriId) || {}).nama)}</small>
      <h1>${esc(p.nama)}</h1>
      <div class="harga" style="font-size:1.6rem">${rp(p.harga)}</div>
      <p>${esc(p.deskripsi)}</p>
      <ul class="list small"><li><b>Bahan:</b> ${esc(p.bahan || '-')}</li><li><b>Ukuran:</b> ${esc(p.ukuran || '-')}</li><li><b>Stok:</b> ${p.stok}</li></ul>
      ${p.stok > 0 ? `<div class="row" style="margin:1rem 0"><input id="qty" type="number" min="1" max="${p.stok}" value="1" style="width:90px" aria-label="Jumlah">
        <button class="btn" data-act="tambah" data-id="${p.id}">Masukkan ke keranjang</button></div>` : '<p class="note">Stok habis.</p>'}
      <button class="btn out sm" data-act="wish" data-id="${p.id}">${fav ? '♥ Hapus dari favorit' : '♡ Simpan ke favorit'}</button>
    </div>
  </div>
  <div class="card" style="margin-top:1.5rem">
    <h3>Tentang artisan: <a href="#/artisan/${a.id}">${esc(a.nama)}</a></h3>
    <p>${esc(a.bio)}</p><small class="muted">Keahlian: ${esc(a.keahlian)} · ${esc(a.kota)}</small>
  </div>
  ${lain.length ? `<h3 style="margin-top:1.5rem">Karya lain dari artisan ini</h3><div class="grid">${lain.map(kartu).join('')}</div>` : ''}`;
}

function vArtisan(id) {
  const a = getArtisan(+id);
  if (!a || a.status !== 'aktif') return '<p class="note">Artisan tidak ditemukan.</p>';
  const list = S.produk.filter(p => p.artisanId === a.id && tampil(p));
  return `<section class="hero"><h1>${esc(a.nama)}</h1><p>${esc(a.bio)}</p><small class="muted">Keahlian: ${esc(a.keahlian)} · ${esc(a.kota)}</small></section>
    <h3>Daftar karya</h3><div class="grid">${list.map(kartu).join('') || '<p class="muted">Belum ada karya yang tampil.</p>'}</div>`;
}

function vWishlist() {
  const list = S.wishlist.map(getProduk).filter(p => p && tampil(p));
  return `<h2>Wishlist saya</h2>` + (list.length ? `<div class="grid">${list.map(kartu).join('')}</div>`
    : '<p class="note">Belum ada produk favorit. <a href="#/">Lihat produk</a></p>');
}

function vKeranjang() {
  const items = cartItems(), sub = items.reduce((a, i) => a + i.harga * i.qty, 0);
  if (!items.length) return '<h2>Keranjang</h2><p class="note">Keranjang masih kosong. <a href="#/">Lihat produk</a></p>';
  return `<h2>Keranjang</h2>
  <div class="tbl-wrap"><table><thead><tr><th>Produk</th><th>Harga</th><th style="width:110px">Jumlah</th><th>Subtotal</th><th></th></tr></thead><tbody>
    ${items.map(i => `<tr><td>${esc(i.emoji)} ${esc(i.nama)}</td><td>${rp(i.harga)}</td>
      <td><input type="number" min="1" max="${i.stok}" value="${i.qty}" data-act="qty" data-id="${i.id}" aria-label="Jumlah ${esc(i.nama)}"></td>
      <td>${rp(i.harga * i.qty)}</td><td><button class="btn bad sm" data-act="hapusCart" data-id="${i.id}">Hapus</button></td></tr>`).join('')}
  </tbody></table></div>
  <div class="row between" style="margin-top:1rem"><strong>Subtotal: ${rp(sub)}</strong><a class="btn" href="#/checkout">Lanjut ke checkout</a></div>`;
}

function vCheckout() {
  if (!S.user) { flashLogin = 'Masuk dulu untuk melanjutkan checkout.'; return redirect('#/login'); }
  const items = cartItems(), sub = items.reduce((a, i) => a + i.harga * i.qty, 0);
  if (!items.length) return redirect('#/keranjang');
  return `<h2>Checkout</h2>
  <div class="cols">
    <form class="card" data-form="checkout" novalidate>
      <div id="cerr"></div>
      <div class="field"><label for="cn">Nama penerima</label><input id="cn" name="nama" value="${esc(S.user.nama)}" required></div>
      <div class="field"><label for="ct">Telepon</label><input id="ct" name="telepon" inputmode="tel" required></div>
      <div class="field"><label for="ca">Alamat lengkap</label><textarea id="ca" name="alamat" rows="3" required></textarea></div>
      <div class="field"><label for="ck">Pengiriman</label><select id="ck" name="kurir">
        ${Object.entries(ONGKIR).map(([k, v]) => `<option value="${esc(k)}">${esc(k)} (${rp(v)})</option>`).join('')}</select></div>
      <button class="btn block">Buat pesanan &amp; lanjut bayar</button>
    </form>
    <div class="card"><h4>Ringkasan</h4>
      ${items.map(i => `<div class="total-row small"><span>${esc(i.nama)} × ${i.qty}</span><span>${rp(i.harga * i.qty)}</span></div>`).join('')}
      <div class="total-row"><span>Subtotal</span><span>${rp(sub)}</span></div>
      <div class="total-row"><span>Ongkir</span><span id="rOngkir">-</span></div>
      <div class="total-row tebal"><span>Total</span><span id="rTotal">-</span></div>
    </div>
  </div>`;
}
function afterCheckout() {
  const k = $('#ck'); if (!k) return;
  const sub = cartItems().reduce((a, i) => a + i.harga * i.qty, 0);
  const hit = () => { const o = ONGKIR[k.value]; $('#rOngkir').textContent = rp(o); $('#rTotal').textContent = rp(sub + o); };
  k.addEventListener('change', hit); hit();
}

function vBayar(kode) {
  const o = S.pesanan.find(x => x.kode === kode && S.user && x.pemilik === S.user.nama);
  if (!o) return '<p class="note">Pesanan tidak ditemukan.</p>';
  return `<div style="max-width:520px;margin-inline:auto"><h2>Pembayaran</h2><div class="card">
    <p>Kode pesanan: <b>${esc(o.kode)}</b></p><p class="harga" style="font-size:1.6rem">${rp(o.total)}</p>
    ${o.status !== 'menunggu_pembayaran' ? `<p>Status: ${badge(o.status)}</p><a class="btn" href="#/pesanan">Lihat pesanan</a>` : `
      <div class="note">Mode simulasi: tidak ada uang sungguhan dan tidak ada data kartu yang diminta.</div>
      <form data-form="bayar" data-kode="${esc(o.kode)}">
        ${['Virtual Account', 'E-Wallet', 'QRIS'].map((m, i) => `<div class="row" style="margin-bottom:.4rem"><input type="radio" name="metode" id="m${i}" value="${m}" ${i ? '' : 'checked'} style="width:auto"><label for="m${i}" style="margin:0">${m}</label></div>`).join('')}
        <button class="btn" style="margin-top:.8rem">Bayar sekarang</button></form>`}
  </div></div>`;
}

function vPesanan() {
  if (!S.user) return redirect('#/login');
  const list = S.pesanan.filter(o => o.pemilik === S.user.nama).sort((a, b) => b.tgl.localeCompare(a.tgl));
  return `<h2>Pesanan saya</h2>` + (list.length ? list.map(o => `
    <div class="card" style="margin-bottom:1rem">
      <div class="row between"><div><b>${esc(o.kode)}</b> <small class="muted">${tglIndo(o.tgl)}</small></div>${badge(o.status)}</div>
      <ul class="list small">${o.items.map(i => `<li>${esc(i.nama)} × ${i.qty} — ${rp(i.harga * i.qty)}</li>`).join('')}</ul>
      <div class="small">Ongkir (${esc(o.kurir)}): ${rp(o.ongkir)} · <b>Total: ${rp(o.total)}</b></div>
      <div class="small muted">Pembayaran: ${esc(o.metode || '-')}</div>
      ${o.status === 'menunggu_pembayaran' ? `<a class="btn sm" style="margin-top:.6rem" href="#/bayar/${esc(o.kode)}">Bayar sekarang</a>` : ''}
    </div>`).join('') : '<p class="note">Belum ada pesanan.</p>');
}

let flashLogin = '';
function vLogin() {
  const msg = flashLogin; flashLogin = '';
  return `<section class="login-layout">
    <div class="login-intro"><span class="eyebrow">SELAMAT DATANG KEMBALI</span><h1>Masuk ke Karya Lokal</h1>
      <p>Gunakan akun demo di bawah untuk mencoba fitur pembeli, artisan, atau admin.</p>
      <div class="demo-accounts">
        <div class="demo-account"><b>Pembeli</b><span>Email: pembeli@karyalokal.test</span><span>Password: pembeli123</span></div>
        <div class="demo-account"><b>Artisan</b><span>Email: artisan@karyalokal.test</span><span>Password: artisan123</span></div>
        <div class="demo-account"><b>Admin</b><span>Email: admin@karyalokal.test</span><span>Password: admin123</span></div>
      </div>
    </div>
    <form class="card login-card" data-form="login" novalidate>
      <h2>Login</h2><p class="muted small">Masukkan email dan password akun demo.</p>
      ${msg ? `<div class="err">${esc(msg)}</div>` : ''}
      <div class="field"><label for="loginEmail">Email</label><input id="loginEmail" name="email" type="email" placeholder="nama@email.com" autocomplete="username" required></div>
      <div class="field"><label for="loginPassword">Password</label><input id="loginPassword" name="password" type="password" placeholder="Masukkan password" autocomplete="current-password" required></div>
      <button class="btn block" type="submit">Masuk</button>
      <p class="small muted login-foot">Akun ini hanya untuk simulasi website, bukan akun sungguhan.</p>
      <p class="small login-foot">Belum punya akun? <a href="#/daftar">Daftar di sini</a></p>
    </form>
  </section>
  <p class="small muted" style="text-align:center;margin-top:1.5rem"><button class="btn out sm" data-act="reset">Reset data demo</button></p>`;
}

/* ---------- Tampilan: Artisan ---------- */
function vArtisanPanel(sub, id) {
  if (!S.user || S.user.role !== 'artisan') return denied();
  const a = getArtisan(aid());
  if (sub === 'profil') return vArtisanProfil(a);
  if (sub === 'form') return vProdukForm(a, +id);
  const mine = S.produk.filter(p => p.artisanId === a.id);
  let unit = 0, omzet = 0;
  pesananSah().forEach(o => o.items.forEach(i => { const p = getProduk(i.id); if (p && p.artisanId === a.id) { unit += i.qty; omzet += i.qty * i.harga; } }));
  return `
  <div class="row between" style="margin-bottom:1rem"><h2 style="margin:0">${esc(a.nama)} ${badge(a.status)}</h2>
    <div class="row"><a class="btn out sm" href="#/artisan-panel/profil">Edit profil</a>
    ${a.status === 'aktif' ? '<a class="btn sm" href="#/artisan-panel/form">+ Ajukan produk</a>' : ''}</div></div>
  ${a.status !== 'aktif' ? `<div class="note">Akun berstatus <b>${esc(a.status)}</b>. Produk baru dapat diajukan setelah admin mengaktifkan akun.</div>` : ''}
  <div class="cols-3" style="margin-bottom:1.2rem">
    <div class="stat"><small>Produk</small><b>${mine.length}</b></div><div class="stat"><small>Unit terjual</small><b>${unit}</b></div><div class="stat"><small>Omzet</small><b>${rp(omzet)}</b></div></div>
  <div class="tbl-wrap"><table><thead><tr><th>Produk</th><th>Harga</th><th>Stok</th><th>Verifikasi</th><th></th></tr></thead><tbody>
    ${mine.map(p => `<tr><td>${esc(p.emoji)} ${esc(p.nama)}${p.catatan ? `<br><small style="color:var(--bad)">Catatan admin: ${esc(p.catatan)}</small>` : ''}</td>
      <td>${rp(p.harga)}</td><td>${p.stok}</td><td>${badge(p.status)}</td>
      <td><a class="btn out sm" href="#/artisan-panel/form/${p.id}">Ubah</a></td></tr>`).join('') || '<tr><td colspan="5" class="muted">Belum ada produk.</td></tr>'}
  </tbody></table></div>`;
}
function vArtisanProfil(a) {
  return `<div style="max-width:620px;margin-inline:auto"><h2>Profil pembuat</h2>
    <form class="card" data-form="profil" novalidate><div id="perr"></div>
      <div class="field"><label for="pn">Nama toko / usaha</label><input id="pn" name="nama" value="${esc(a.nama)}" required></div>
      <div class="field"><label for="pb">Cerita pembuat</label><textarea id="pb" name="bio" rows="4">${esc(a.bio)}</textarea></div>
      <div class="field"><label for="pk">Keahlian</label><input id="pk" name="keahlian" value="${esc(a.keahlian)}"></div>
      <div class="field"><label for="pc">Kota</label><input id="pc" name="kota" value="${esc(a.kota)}"></div>
      <button class="btn">Simpan</button> <a class="btn out" href="#/artisan-panel">Batal</a></form></div>`;
}
function vProdukForm(a, id) {
  if (a.status !== 'aktif') return redirect('#/artisan-panel');
  const p = id ? S.produk.find(x => x.id === id && x.artisanId === a.id) : { nama: '', kategoriId: S.kategori[0] ? S.kategori[0].id : 0, deskripsi: '', bahan: '', ukuran: '', harga: '', stok: '', emoji: EMOJI[0] };
  if (!p) return '<p class="note">Produk tidak ditemukan.</p>';
  return `<div style="max-width:700px;margin-inline:auto"><h2>${id ? 'Ubah' : 'Ajukan'} produk</h2>
    <form class="card" data-form="produk" data-id="${id || ''}" novalidate><div id="perr"></div>
      <div class="field"><label for="fn">Nama produk</label><input id="fn" name="nama" value="${esc(p.nama)}" required></div>
      <div class="cols"><div class="field"><label for="fk">Kategori</label><select id="fk" name="kategoriId">
        ${S.kategori.map(k => `<option value="${k.id}" ${k.id === p.kategoriId ? 'selected' : ''}>${esc(k.nama)}</option>`).join('')}</select></div>
        <div class="field"><label for="fe">Ikon produk</label><select id="fe" name="emoji">${EMOJI.map(e => `<option ${e === p.emoji ? 'selected' : ''}>${e}</option>`).join('')}</select></div></div>
      <div class="field"><label for="fd">Deskripsi</label><textarea id="fd" name="deskripsi" rows="3">${esc(p.deskripsi)}</textarea></div>
      <div class="field"><label for="ffoto">URL foto produk</label><input id="ffoto" name="foto" type="url" value="${esc(p.foto || '')}" placeholder="https://..." ></div>
      <div class="field"><label for="ffotos">Foto tambahan (satu URL per baris)</label><textarea id="ffotos" name="fotos" rows="2">${esc((p.fotos || []).join('\n'))}</textarea></div>
      <div class="cols"><div class="field"><label for="fb">Bahan</label><input id="fb" name="bahan" value="${esc(p.bahan)}"></div>
        <div class="field"><label for="fu">Ukuran</label><input id="fu" name="ukuran" value="${esc(p.ukuran)}"></div></div>
      <div class="cols"><div class="field"><label for="fh">Harga (Rp)</label><input id="fh" type="number" name="harga" min="1000" value="${esc(p.harga)}" required></div>
        <div class="field"><label for="fs">Stok</label><input id="fs" type="number" name="stok" min="0" value="${esc(p.stok)}" required></div></div>
      <button class="btn">Simpan &amp; ajukan verifikasi</button> <a class="btn out" href="#/artisan-panel">Batal</a></form></div>`;
}

/* ---------- Tampilan: Admin ---------- */
const TAB_ADMIN = [['dashboard', 'Dashboard'], ['artisan', 'Manajemen Artisan'], ['verifikasi', 'Verifikasi Produk'], ['kategori', 'Kategori'], ['pesanan', 'Pesanan & Pembayaran'], ['laporan', 'Laporan Penjualan']];
const R = { dari: null, sampai: null };    // rentang laporan

function vAdmin(tab = 'dashboard', arg) {
  if (!S.user || S.user.role !== 'admin') return denied();
  const tabs = `<aside class="admin-side"><h4>ADMIN PANEL</h4>${TAB_ADMIN.map(([k, l]) => `<a href="#/admin/${k}" class="${k === tab ? 'aktif' : ''}">${l}</a>`).join('')}</aside>`;
  const body = { dashboard: aDashboard, artisan: aArtisan, verifikasi: aVerifikasi, kategori: aKategori, pesanan: aPesanan, laporan: aLaporan }[tab];
  return `<div class="admin-layout">${tabs}<div class="admin-main">${body ? body(arg) : '<p class="note">Halaman tidak ada.</p>'}</div></div>`;
}
function aDashboard() {
  const menunggu = S.produk.filter(p => p.status === 'menunggu').length;
  const aktif = S.artisan.filter(a => a.status === 'aktif').length;
  const baru = S.artisan.filter(a => a.status === 'menunggu').length;
  const today = hari(new Date().toISOString());
  const hariIni = S.pesanan.filter(o => hari(o.tgl) === today).length;
  const tinjau = S.produk.filter(p => ['menunggu', 'revisi'].includes(p.status)).slice(0, 5);
  return `<div class="stat-grid">
    <div class="stat"><small>Menunggu verifikasi</small><b>${menunggu}</b></div><div class="stat"><small>Artisan aktif</small><b>${aktif}</b></div>
    <div class="stat"><small>Artisan menunggu</small><b>${baru}</b></div><div class="stat"><small>Pesanan hari ini</small><b>${hariIni}</b></div></div>
  <div class="cols"><div><h4>Produk perlu ditinjau</h4><div class="tbl-wrap"><table><thead><tr><th>Produk</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
    ${tinjau.map(p => `<tr><td>${esc(p.nama)}</td><td>${badge(p.status)}</td><td><a class="btn out sm" href="#/admin/verifikasi/${p.status}">Tinjau</a></td></tr>`).join('') || '<tr><td colspan="3" class="muted">Tidak ada.</td></tr>'}
    </tbody></table></div></div>
    <div><h4>Aktivitas terbaru</h4><div class="card"><ul class="list">
    ${S.log.slice(0, 8).map(l => `<li>${esc(l.aksi)} <span class="muted">· ${esc(l.oleh)} · ${tglIndo(l.tgl)}</span></li>`).join('') || '<li class="muted">Belum ada aktivitas.</li>'}
    </ul></div></div></div>`;
}
function aArtisan() {
  return `<div class="tbl-wrap"><table><thead><tr><th>Toko</th><th>Kota</th><th>Produk</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
  ${S.artisan.map(a => `<tr><td>${esc(a.nama)}<br><small class="muted">${esc(a.keahlian)}</small></td><td>${esc(a.kota)}</td>
    <td>${S.produk.filter(p => p.artisanId === a.id).length}</td><td>${badge(a.status)}</td>
    <td class="row">${a.status !== 'aktif' ? `<button class="btn ok sm" data-act="artisanStatus" data-id="${a.id}" data-status="aktif">Aktifkan</button>` : ''}
    ${a.status !== 'nonaktif' ? `<button class="btn out sm" data-act="artisanStatus" data-id="${a.id}" data-status="nonaktif">Nonaktifkan</button>` : ''}</td></tr>`).join('')}
  </tbody></table></div>`;
}
function aVerifikasi(filter) {
  const f = ['menunggu', 'disetujui', 'revisi', 'ditolak'].includes(filter) ? filter : 'menunggu';
  const list = S.produk.filter(p => p.status === f);
  return `<div class="tabs">${['menunggu', 'disetujui', 'revisi', 'ditolak'].map(s => `<a href="#/admin/verifikasi/${s}" class="${s === f ? 'aktif' : ''}">${s[0].toUpperCase() + s.slice(1)}</a>`).join('')}</div>
  ${list.map(p => `<div class="card ver" style="margin-bottom:1rem">${thumb(p)}
    <div><h4>${esc(p.nama)} ${badge(p.status)}</h4><small class="muted">${esc((getArtisan(p.artisanId) || {}).nama)} · ${esc((getKat(p.kategoriId) || {}).nama)} · ${rp(p.harga)} · stok ${p.stok}</small><p class="small">${esc(p.deskripsi)}</p></div>
    <div><textarea id="cat-${p.id}" rows="2" placeholder="Catatan (wajib untuk revisi/tolak)" aria-label="Catatan untuk ${esc(p.nama)}">${esc(p.catatan)}</textarea>
      <div class="row" style="margin-top:.4rem">
        <button class="btn ok sm" data-act="verif" data-id="${p.id}" data-status="disetujui">Setujui</button>
        <button class="btn info sm" data-act="verif" data-id="${p.id}" data-status="revisi">Minta revisi</button>
        <button class="btn bad sm" data-act="verif" data-id="${p.id}" data-status="ditolak">Tolak</button></div></div></div>`).join('') || '<p class="note">Tidak ada produk pada status ini.</p>'}`;
}
function aKategori() {
  return `<form class="row" data-form="kategoriBaru" style="margin-bottom:1rem"><input name="nama" placeholder="Nama kategori baru" required style="max-width:320px" aria-label="Nama kategori baru"><button class="btn">Tambah</button></form>
  <div class="tbl-wrap"><table><thead><tr><th>Nama</th><th>Produk</th><th></th></tr></thead><tbody>
  ${S.kategori.map(k => `<tr><td><input id="kn-${k.id}" value="${esc(k.nama)}" aria-label="Nama kategori"></td><td>${S.produk.filter(p => p.kategoriId === k.id).length}</td>
    <td class="row"><button class="btn out sm" data-act="kategoriUbah" data-id="${k.id}">Simpan</button><button class="btn bad sm" data-act="kategoriHapus" data-id="${k.id}">Hapus</button></td></tr>`).join('')}
  </tbody></table></div>`;
}
function aPesanan() {
  const boleh = ['dikemas', 'dikirim', 'selesai', 'dibatalkan'];
  const list = [...S.pesanan].sort((a, b) => b.tgl.localeCompare(a.tgl));
  return `<div class="tbl-wrap"><table><thead><tr><th>Kode</th><th>Pembeli</th><th>Total</th><th>Pembayaran</th><th>Status</th><th>Ubah status</th></tr></thead><tbody>
  ${list.map(o => `<tr><td>${esc(o.kode)}<br><small class="muted">${tglIndo(o.tgl)}</small></td><td>${esc(o.nama)}</td><td>${rp(o.total)}</td><td>${esc(o.metode || '-')}</td><td>${badge(o.status)}</td>
    <td>${['dibayar', 'dikemas', 'dikirim'].includes(o.status) ? `<div class="row"><select id="st-${esc(o.kode)}" aria-label="Status ${esc(o.kode)}">${boleh.map(b => `<option>${b}</option>`).join('')}</select>
      <button class="btn out sm" data-act="pesananStatus" data-kode="${esc(o.kode)}">OK</button></div>` : ''}</td></tr>`).join('')}
  </tbody></table></div>`;
}
function aLaporan() {
  const now = new Date(), awal = hari(new Date(now.getTime() - 29 * 864e5).toISOString());
  const dari = R.dari || awal, sampai = R.sampai || hari(now.toISOString());
  const sah = pesananSah(dari, sampai);
  const omzet = sah.reduce((a, o) => a + o.total - o.ongkir, 0);
  const top = {};
  sah.forEach(o => o.items.forEach(i => { const t = top[i.id] || (top[i.id] = { nama: i.nama, unit: 0, omzet: 0 }); t.unit += i.qty; t.omzet += i.qty * i.harga; }));
  const topList = Object.values(top).sort((a, b) => b.unit - a.unit).slice(0, 5);
  const inRange = S.pesanan.filter(o => hari(o.tgl) >= dari && hari(o.tgl) <= sampai);
  const pay = { sukses: 0, pending: 0, gagal: 0 };
  inRange.forEach(o => { pay[o.status === 'menunggu_pembayaran' ? 'pending' : o.status === 'dibatalkan' ? 'gagal' : 'sukses']++; });
  const harian = {};
  sah.forEach(o => { const d = hari(o.tgl); const h = harian[d] || (harian[d] = { jml: 0, omzet: 0 }); h.jml++; h.omzet += o.total - o.ongkir; });
  return `<form class="row" data-form="laporan" style="margin-bottom:1rem">
    <div><label for="ld">Dari</label><input id="ld" type="date" name="dari" value="${dari}"></div>
    <div><label for="ls">Sampai</label><input id="ls" type="date" name="sampai" value="${sampai}"></div>
    <button class="btn" style="align-self:end">Tampilkan</button></form>
  <div class="cols" style="margin-bottom:1.2rem"><div class="stat"><small>Transaksi sah</small><b>${sah.length}</b></div><div class="stat"><small>Omzet (tanpa ongkir)</small><b>${rp(omzet)}</b></div></div>
  <div class="cols"><div><h4>Produk terlaris</h4><div class="tbl-wrap"><table><thead><tr><th>Produk</th><th>Unit</th><th>Omzet</th></tr></thead><tbody>
    ${topList.map(t => `<tr><td>${esc(t.nama)}</td><td>${t.unit}</td><td>${rp(t.omzet)}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Belum ada data.</td></tr>'}</tbody></table></div></div>
    <div><h4>Status pembayaran</h4><div class="tbl-wrap"><table><thead><tr><th>Status</th><th>Jumlah</th></tr></thead><tbody>
    ${Object.entries(pay).map(([s, n]) => `<tr><td>${badge(s)}</td><td>${n}</td></tr>`).join('')}</tbody></table></div></div></div>
  <h4 style="margin-top:1.2rem">Rekap harian</h4><div class="tbl-wrap"><table><thead><tr><th>Tanggal</th><th>Pesanan</th><th>Omzet</th></tr></thead><tbody>
    ${Object.entries(harian).sort().map(([d, h]) => `<tr><td>${d}</td><td>${h.jml}</td><td>${rp(h.omzet)}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Tidak ada transaksi pada periode ini.</td></tr>'}</tbody></table></div>`;
}

/* ---------- Router ---------- */
const denied = () => '<p class="note">Akses ditolak. <a href="#/login">Masuk</a> dengan peran yang sesuai.</p>';
function redirect(h) { setTimeout(() => { location.hash = h; }, 0); return ''; }

function route() {
  const [name = '', a, b] = location.hash.replace(/^#\/?/, '').split('/');
  const app = $('#app');
  const views = {
    '': () => vBeranda(), produk: () => vProduk(a), artisan: () => vArtisan(a), wishlist: vWishlist, kategori: () => vKategori(a), bantuan: vBantuan, daftar: vDaftar, keranjang: vKeranjang,
    checkout: vCheckout, bayar: () => vBayar(a), pesanan: vPesanan, login: vLogin,
    'artisan-panel': () => vArtisanPanel(a, b), admin: () => vAdmin(a, b)
  };
  app.innerHTML = (views[name] || (() => '<p class="note">Halaman tidak ditemukan.</p>'))();
  if (name === '') renderGrid();
  if (name === 'checkout') afterCheckout();
  renderNav();
  $('#nav').classList.remove('buka'); $('#menuBtn').setAttribute('aria-expanded', 'false');
  window.scrollTo(0, 0);
}

/* ---------- Aksi (klik) ---------- */
const aksi = {
  wish(el) {
    const id = +el.dataset.id, i = S.wishlist.indexOf(id);
    if (i >= 0) { S.wishlist.splice(i, 1); toast('Dihapus dari wishlist.'); } else { S.wishlist.push(id); toast('Ditambahkan ke wishlist.'); }
    save(); route();
  },
  tambah(el) {
    const p = getProduk(+el.dataset.id); if (!p) return;
    const q = Math.max(1, parseInt($('#qty').value, 10) || 1), ada = S.cart.find(c => c.id === p.id);
    if (ada) ada.qty = Math.min(ada.qty + q, p.stok); else S.cart.push({ id: p.id, qty: Math.min(q, p.stok) });
    save(); renderNav(); toast('Produk dimasukkan ke keranjang.');
  },
  foto(el) {
    const box = $('.thumb.besar'), img = box && box.querySelector('img'); if (!img) return;
    box.classList.remove('foto-gagal'); img.style.display = ''; img.src = el.dataset.src;
    el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('aktif', b === el));
  },
  hapusCart(el) { S.cart = S.cart.filter(c => c.id !== +el.dataset.id); save(); route(); },
  logout() { catat('Logout'); S.user = null; save(); location.hash = '#/'; route(); },
  reset() { if (confirm('Kembalikan semua data ke kondisi awal?')) { S = seed(); save(); toast('Data demo dikembalikan.'); location.hash = '#/'; route(); } },
  artisanStatus(el) {
    const a = getArtisan(+el.dataset.id); a.status = el.dataset.status;
    catat(`Artisan "${a.nama}" -> ${a.status}`); save(); toast('Status artisan diperbarui.'); route();
  },
  verif(el) {
    const p = getProduk(+el.dataset.id), st = el.dataset.status, cat = ($('#cat-' + p.id).value || '').trim();
    if (st !== 'disetujui' && !cat) { toast('Isi catatan untuk revisi/penolakan.'); return; }
    p.status = st; p.catatan = st === 'disetujui' ? '' : cat;
    catat(`Produk "${p.nama}" -> ${st}`); save(); toast('Status produk diperbarui.'); route();
  },
  kategoriUbah(el) {
    const k = getKat(+el.dataset.id), n = $('#kn-' + k.id).value.trim();
    if (!n) { toast('Nama kategori tidak boleh kosong.'); return; }
    k.nama = n; catat('Kategori diubah: ' + n); save(); toast('Kategori diperbarui.'); route();
  },
  kategoriHapus(el) {
    const k = getKat(+el.dataset.id);
    if (S.produk.some(p => p.kategoriId === k.id)) { toast('Kategori masih dipakai produk, tidak bisa dihapus.'); return; }
    if (!confirm(`Hapus kategori "${k.nama}"?`)) return;
    S.kategori = S.kategori.filter(x => x.id !== k.id); catat('Kategori dihapus: ' + k.nama); save(); route();
  },
  pesananStatus(el) {
    const o = S.pesanan.find(x => x.kode === el.dataset.kode), st = $('#st-' + o.kode).value;
    o.status = st; catat(`Pesanan ${o.kode} -> ${st}`); save(); toast('Status pesanan diperbarui.'); route();
  }
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el && aksi[el.dataset.act]) aksi[el.dataset.act](el);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.name === 'peran') { const b = $('#fartisan'); if (b) b.hidden = t.value !== 'artisan'; }
  else if (t.id === 'fkat') { F.kat = +t.value; renderGrid(); }
  else if (t.id === 'furut') { F.urut = t.value; renderGrid(); }
  else if (t.dataset && t.dataset.act === 'qty') {
    const p = getProduk(+t.dataset.id), c = S.cart.find(x => x.id === p.id);
    c.qty = Math.max(1, Math.min(parseInt(t.value, 10) || 1, p.stok)); save(); route();
  }
});
document.addEventListener('input', e => { if (e.target.id === 'fq') { F.q = e.target.value; renderGrid(); } });

/* ---------- Form ---------- */
const tampilErr = (id, errs) => { const box = $('#' + id); if (box) box.innerHTML = errs.map(m => `<div class="err">${esc(m)}</div>`).join(''); return errs.length > 0; };
const forms = {
  async login(f) {
    const d = Object.fromEntries(new FormData(f));
    const accounts = {
      'pembeli@karyalokal.test': { password: 'pembeli123', role: 'user', nama: 'Pembeli Demo', tujuan: '#/' },
      'artisan@karyalokal.test': { password: 'artisan123', role: 'artisan', nama: 'Sari Pengrajin', tujuan: '#/artisan-panel' },
      'admin@karyalokal.test': { password: 'admin123', role: 'admin', nama: 'Administrator', tujuan: '#/admin' }
    };
    const email = d.email.trim().toLowerCase();
    let akun = accounts[email];
    if (akun && d.password !== akun.password) akun = null;
    if (!akun) { const r = S.akun.find(x => x.email === email); if (r && r.hash === await sha(d.password)) akun = { ...r, tujuan: r.role === 'artisan' ? '#/artisan-panel' : '#/' }; }
    if (!akun) { flashLogin = 'Email atau password belum sesuai. Coba gunakan akun demo atau daftar akun baru.'; route(); return; }
    S.user = { role: akun.role, nama: akun.nama, email, artisanId: akun.artisanId || (akun.role === 'artisan' ? ARTISAN_LOGIN_ID : undefined) };
    catat('Login sebagai ' + akun.role); save(); location.hash = akun.tujuan;
  },
  async daftar(f) {
    const d = Object.fromEntries(new FormData(f)), err = [];
    const email = (d.email || '').trim().toLowerCase(), nama = (d.nama || '').trim(), artisan = d.peran === 'artisan';
    if (!nama) err.push('Nama wajib diisi.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) err.push('Format email tidak valid.');
    if (['pembeli@karyalokal.test', 'artisan@karyalokal.test', 'admin@karyalokal.test'].includes(email) || S.akun.some(x => x.email === email)) err.push('Email sudah terdaftar.');
    if ((d.password || '').length < 6) err.push('Password minimal 6 karakter.');
    if (artisan && !(d.toko || '').trim()) err.push('Nama toko wajib diisi untuk artisan.');
    if (tampilErr('rerr', err)) return;
    const akun = { email, nama, role: artisan ? 'artisan' : 'user', hash: await sha(d.password) };
    if (artisan) {
      const ar = { id: nextId(S.artisan), nama: d.toko.trim(), bio: (d.bio || '').trim(), keahlian: (d.keahlian || '').trim(), kota: (d.kota || '').trim(), status: 'menunggu' };
      S.artisan.push(ar); akun.artisanId = ar.id;
    }
    S.akun.push(akun);
    S.user = { role: akun.role, nama, email, artisanId: akun.artisanId };
    catat(artisan ? 'Pendaftaran artisan: ' + d.toko.trim() : 'Pendaftaran pembeli'); save();
    toast(artisan ? 'Pendaftaran terkirim. Menunggu aktivasi admin.' : 'Akun berhasil dibuat.');
    location.hash = artisan ? '#/artisan-panel' : '#/';
  },
  checkout(f) {
    const d = Object.fromEntries(new FormData(f)), err = [];
    if (!d.nama.trim()) err.push('Nama penerima wajib diisi.');
    if (!/^[0-9+\- ]{8,20}$/.test(d.telepon.trim())) err.push('Nomor telepon tidak valid.');
    if (d.alamat.trim().length < 10) err.push('Alamat terlalu singkat.');
    if (!(d.kurir in ONGKIR)) err.push('Pilih kurir yang tersedia.');
    if (tampilErr('cerr', err)) return;
    const items = cartItems(), sub = items.reduce((a, i) => a + i.harga * i.qty, 0), ongkir = ONGKIR[d.kurir];
    const kode = 'KL' + hari(new Date().toISOString()).replace(/-/g, '').slice(2) + Math.random().toString(36).slice(2, 6).toUpperCase();
    S.pesanan.push({ kode, tgl: new Date().toISOString(), pemilik: S.user.nama, nama: d.nama.trim(), telepon: d.telepon.trim(), alamat: d.alamat.trim(),
      kurir: d.kurir, ongkir, total: sub + ongkir, items: items.map(i => ({ id: i.id, nama: i.nama, harga: i.harga, qty: i.qty })), status: 'menunggu_pembayaran', metode: null });
    S.cart = []; catat('Checkout ' + kode); save();
    location.hash = '#/bayar/' + kode;
  },
  bayar(f) {
    const o = S.pesanan.find(x => x.kode === f.dataset.kode); if (!o || o.status !== 'menunggu_pembayaran') return;
    const gagal = o.items.find(i => (getProduk(i.id) || { stok: 0 }).stok < i.qty);
    if (gagal) { o.status = 'dibatalkan'; save(); toast('Pembayaran gagal: stok ' + gagal.nama + ' tidak mencukupi.'); route(); return; }
    o.items.forEach(i => { const p = getProduk(i.id); p.stok -= i.qty; p.terjual += i.qty; });
    o.status = 'dibayar'; o.metode = new FormData(f).get('metode');
    catat('Pembayaran sukses ' + o.kode); save(); toast('Pembayaran berhasil (simulasi).');
    location.hash = '#/pesanan';
  },
  profil(f) {
    const d = Object.fromEntries(new FormData(f)); if (tampilErr('perr', d.nama.trim() ? [] : ['Nama toko wajib diisi.'])) return;
    Object.assign(getArtisan(aid()), { nama: d.nama.trim(), bio: d.bio.trim(), keahlian: d.keahlian.trim(), kota: d.kota.trim() });
    save(); toast('Profil diperbarui.'); location.hash = '#/artisan-panel';
  },
  produk(f) {
    const d = Object.fromEntries(new FormData(f)), err = [];
    d.harga = parseInt(d.harga, 10); d.stok = parseInt(d.stok, 10); d.kategoriId = parseInt(d.kategoriId, 10);
    if (!d.nama.trim()) err.push('Nama produk wajib diisi.');
    if (!getKat(d.kategoriId)) err.push('Pilih kategori.');
    if (!(d.harga >= 1000)) err.push('Harga minimal Rp 1.000.');
    if (!(d.stok >= 0)) err.push('Stok tidak valid.');
    if (tampilErr('perr', err)) return;
    const isi = { kategoriId: d.kategoriId, nama: d.nama.trim(), deskripsi: d.deskripsi.trim(), bahan: d.bahan.trim(), ukuran: d.ukuran.trim(), harga: d.harga, stok: d.stok, emoji: d.emoji, foto: d.foto.trim(), fotos: (d.fotos || '').split('\n').map(s => s.trim()).filter(Boolean), status: 'menunggu', catatan: '' };
    const id = parseInt(f.dataset.id, 10);
    if (id) Object.assign(S.produk.find(p => p.id === id && p.artisanId === aid()), isi);
    else S.produk.push({ id: nextId(S.produk), artisanId: aid(), terjual: 0, ...isi });
    catat(`Artisan ${id ? 'mengubah' : 'mengajukan'} produk: ${isi.nama}`); save();
    toast('Produk disimpan dan menunggu verifikasi admin.'); location.hash = '#/artisan-panel';
  },
  kategoriBaru(f) {
    const n = new FormData(f).get('nama').trim(); if (!n) return;
    S.kategori.push({ id: nextId(S.kategori), nama: n }); catat('Kategori ditambahkan: ' + n); save(); toast('Kategori ditambahkan.'); route();
  },
  laporan(f) {
    const d = Object.fromEntries(new FormData(f));
    if (d.dari && d.sampai && d.dari > d.sampai) { toast('Tanggal awal harus sebelum tanggal akhir.'); return; }
    R.dari = d.dari || null; R.sampai = d.sampai || null; route();
  }
};
document.addEventListener('submit', e => {
  const h = forms[e.target.dataset.form];
  if (h) { e.preventDefault(); h(e.target); }
});

/* ---------- Mulai ---------- */
$('#menuBtn').addEventListener('click', () => {
  const n = $('#nav'); const buka = n.classList.toggle('buka'); $('#menuBtn').setAttribute('aria-expanded', String(buka));
});
window.addEventListener('hashchange', route);
route();
