# ChezNous Boardgame Cafe

## Booking dan dashboard

Halaman booking, checkout, dan dashboard `/admin` menyimpan data di `localStorage` browser. Booking dan pesanan pelanggan hanya dapat dilihat dari browser dan profil yang sama; data tidak dikirim ke API atau disinkronkan antarperangkat. Menghapus data situs di browser juga menghapus data tersebut.

Login dashboard memeriksa `VITE_ADMIN_USERNAME` dan `VITE_ADMIN_PASSWORD` dari `.env`. Karena pemeriksaan berlangsung di browser, kredensial ini ikut terkirim ke frontend dan bukan perlindungan yang aman untuk dashboard publik. Gunakan hanya untuk penggunaan lokal/demo; jangan mengandalkannya untuk data sensitif atau deployment publik.

Siapkan konfigurasi lokal:

```sh
cp -n .env.example .env
```

Ganti nilai `VITE_ADMIN_PASSWORD` dengan password unik minimal 12 karakter. Jalankan aplikasi:

```sh
npm run dev -- --host 0.0.0.0
```

Buka alamat Vite dan masuk ke `/admin`. Tidak perlu menjalankan `npm run dev:api` untuk memakai aplikasi.

## Data dashboard

Alur pelayanan booking:

1. Booking masuk
2. Dikonfirmasi
3. Sudah check-in
4. Sedang dilayani
5. Selesai

Pesanan checkout berstatus menunggu pembayaran. Pesanan baru menjadi pemasukan kategori penjualan setelah admin mengonfirmasi pembayaran; konfirmasi berulang tidak menggandakan pemasukan. Pembelian stok menambah persediaan sekaligus mencatat pengeluaran kategori Bahan baku.

Perubahan katalog menu dan boardgame, inventaris, booking, pesanan, serta keuangan juga disimpan lokal di browser. Data yang sebelumnya tersimpan pada file server tidak dimigrasikan otomatis.

Dashboard juga menyediakan promo & paket, log aktivitas, dan pengaturan kafe. Data fitur tersebut mengikuti penyimpanan lokal yang sama. Promo, pajak, service charge, dan metode pembayaran tersimpan sebagai data pengelolaan, tetapi belum diterapkan otomatis ke harga kasir/checkout.

## Build

```sh
npm run build
```
