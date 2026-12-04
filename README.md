# MASTERJIRO PICKS

Website katalog produk multi-marketplace dengan dashboard admin berbasis Supabase.

## Isi proyek
- `index.html` — halaman katalog publik + modal dashboard admin.
- `styles.css` — desain responsif forest green, gold, ivory.
- `app.js` — katalog, filter, pencarian, autentikasi, CRUD, dan click tracking.
- `schema.sql` — tabel, indeks, trigger, RPC, dan kebijakan RLS Supabase.

## 1. Siapkan Supabase
1. Buat project baru di Supabase.
2. Buka **SQL Editor**.
3. Jalankan seluruh isi `schema.sql`.
4. Buka **Project Settings → API** (atau Data API / API Keys sesuai tampilan dashboard).
5. Salin Project URL dan publishable/anon key. Jangan pernah memakai `service_role` atau secret key di browser.

## 2. Hubungkan website
Buka `app.js`, ganti dua nilai berikut di bagian paling atas:

```js
const SUPABASE_URL = 'YOUR_SUPABASE_URL';
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';
```

Gunakan Project URL dan publishable key (atau anon key legacy). Key publik memang dipakai di frontend; keamanan data dijaga oleh RLS.

## 3. Buat akun admin
1. Di Supabase, buka **Authentication → Users**.
2. Tambahkan user admin dengan email dan password yang kuat. Matikan public sign-up bila tidak diperlukan.
3. Salin UUID user tersebut.
4. Jalankan query berikut di SQL Editor, ganti UUID-nya:

```sql
insert into public.admin_users (user_id)
values ('UUID-USER-ADMIN');
```

Hanya UUID yang terdaftar di `admin_users` yang bisa mengelola produk. Jangan membuat fitur pendaftaran admin publik.

## 4. Jalankan lokal / deploy
- Tes lokal: buka folder dengan Acode preview atau gunakan server lokal yang mendukung static files.
- Deploy: upload folder ini ke GitHub repository, lalu import repository ke Vercel sebagai project **Other** / static site. Tidak perlu build command; output directory adalah root (`.`).
- Setelah deploy, tes katalog publik dan login admin.

## 5. Kelola katalog
1. Buka website dan tekan ikon roda gigi di kanan bawah.
2. Login dengan akun admin.
3. Pilih **Tambah produk**.
4. Isi nama, kategori, link gambar (opsional), harga, marketplace, dan link produk.
5. Centang produk unggulan atau tampilkan di katalog sesuai kebutuhan.

Link produk harus URL `https://` atau `http://`. Link gambar saat ini memakai URL eksternal; fitur upload gambar ke Supabase Storage belum termasuk versi awal.

## 6. Cara kerja click tracking
Saat pengunjung menekan **Lihat produk**, browser memanggil RPC `track_product_click`. RPC menaikkan `click_count` dan menyimpan waktu klik di `product_clicks`. Pengunjung tetap diarahkan ke link marketplace yang tersimpan.

Catatan: click tracking menghitung klik tombol keluar, bukan transaksi atau pembelian yang berhasil. Data penjualan hanya bisa diketahui dari laporan affiliate/marketplace jika tersedia.

## Keamanan
- Jangan commit `service_role` key.
- Jangan menonaktifkan RLS.
- Buat admin lewat Supabase Auth, lalu whitelist UUID melalui SQL Editor.
- Untuk produksi, gunakan password kuat dan batasi akses admin.
