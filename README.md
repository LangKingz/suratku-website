# Suratku

Aplikasi surat lamaran berbasis Next.js App Router, TypeScript strict, Tailwind CSS, Firebase Auth, Cloud Firestore, dan Cloud Storage. Gunakan Node.js 22.18+ dan npm.

## Konfigurasi produksi

1. Jalankan `npm ci`. Salin [.env.example](.env.example) menjadi `.env.local`, lalu isi keenam nilai `NEXT_PUBLIC_FIREBASE_*` dari **Project settings → Your apps → Web app**. Pakai nama bucket persis seperti di Console, tanpa awalan `gs://`. Jangan masukkan private key atau akun layanan. Konfigurasi web dibaca saat build; mulai ulang server atau build ulang setelah mengubahnya.
2. Aktifkan **Authentication → Sign-in method → Google** saja. Tambahkan domain aplikasi (dan localhost untuk pengembangan) di **Authorized domains**. Buat database Firestore **(default)** dalam Native mode dan bucket Storage. Pastikan proyek memenuhi persyaratan billing Firebase untuk Storage.
3. Instal Firebase CLI (`npm install -g firebase-tools`), masuk dengan `firebase login`, lalu tinjau dan terapkan aturan ke proyek yang dituju:
   ```sh
   firebase deploy --only firestore:rules,storage --project PROJECT_ID
   ```
   Aturan ini ditujukan untuk proyek Suratku. Jika database atau bucket dipakai bersama aplikasi lain, gabungkan dahulu dengan aturan yang sudah ada.
4. Agar browser dapat membaca tanda tangan privat lewat Firebase Storage SDK, sesuaikan origin di [cors.example.json](cors.example.json), gabungkan dengan konfigurasi CORS bucket yang sudah ada, lalu terapkan dengan Google Cloud CLI:
   ```sh
   gcloud storage buckets update gs://NAMA_BUCKET --cors-file=cors.example.json
   ```
5. Jalankan `npm run dev` dan buka http://localhost:3000. Untuk produksi, set variabel di lingkungan build, jalankan `npx tsc --noEmit`, `npm run build`, kemudian `npm start` pada host yang mendukung server Next.js. Jangan aktifkan emulator di produksi.

Tanpa konfigurasi, landing page dan desain contoh tetap terlihat, tetapi login menampilkan pesan konfigurasi. Aplikasi tidak menyimpan surat lokal sebagai pengganti Firebase.

## Admin pertama dan template

Login sekali dengan Google. Buka **Firestore Console → `lamaran_users` → dokumen UID akun Anda**, ubah field string `role` dari `user` menjadi `admin`. Menu Admin akan muncul setelah sinkronisasi. Buka **Admin → Kelola Template → Tambahkan 3 template awal**. Seeder hanya berjalan saat koleksi kosong, memakai ID tetap dan transaksi, serta tidak menimpa template yang sudah ada. Admin dapat mengatur role akun lain, tetapi tidak bisa mengubah role sendiri melalui aplikasi.

Pada proyek Firebase bersama, Suratku membuat profil baru saat dokumen `lamaran_users/{uid}` belum ada. Data dan role dari aplikasi lain tidak disalin. Pastikan aturan [Firestore](firestore.rules) sudah digabungkan dengan aturan proyek bersama sebelum login.

## Penggunaan dan model data

- Isi **Profil** sebelum membuat lamaran. Saat template dipilih, data pengirim, lampiran, isi, bahasa dan tata letak disalin ke draf. Edit isi contoh sesuai pengalaman yang sebenarnya. Perubahan profil, penghapusan template, atau penonaktifan template tidak menulis ulang surat lama.
- `lamaran_users/{uid}` memakai UID Auth. Untuk `templates` dan `applications`, properti `id` dibaca dari ID dokumen, bukan disimpan dua kali. Tanggal audit memakai waktu server, `letterDate` memakai tanggal lokal YYYY-MM-DD. Batas: judul 160 karakter, isi 20.000 karakter, hingga 12 lampiran berbentuk daftar teks, dan 2.000 karakter untuk tiap field pendek.
- `signatureUrl` menyimpan path Storage privat `signatures/{uid}/{uuid}`, bukan URL publik. File diambil dengan izin pemilik dan ditampilkan lewat object URL sementara. Penggantian mempertahankan berkas lama untuk snapshot; menghapus berkas aktif juga menghilangkannya dari pratinjau surat yang merujuk file tersebut. PNG, JPG, dan WEBP hingga 2 MiB. Rules memeriksa tipe MIME dan ukuran, bukan isi biner.
- Variabel isi: `{{fullName}}`, `{{birthInfo}}`, `{{address}}`, `{{phone}}`, `{{emailContact}}`, `{{education}}`, `{{city}}`, `{{date}}`, `{{companyName}}`, `{{recipientName}}`, `{{companyAddress}}`, `{{position}}`, `{{attachments}}`. Tanda tangan dan nama penutup dirender otomatis. Gaya modern dan minimal menambahkan nama serta kontak di kepala surat. Baris kosong memisahkan paragraf.
- Tunggu indikator **Tersimpan** sebelum menutup tab. Saat mencetak, gunakan A4, skala 100%, margin default, header/footer browser nonaktif. **Simpan ke PDF** memakai dialog cetak native, bukan tangkapan layar. Isi panjang bisa mengalir ke halaman berikutnya.
- Guard UI menunggu status Auth, sedangkan Security Rules mengamankan data. Admin dapat membaca surat untuk statistik tetapi tidak mengedit surat orang lain. Data privat hanya dimuat oleh komponen klien setelah login.

## Preferensi

Buka **Menu akun → Pengaturan** (`/settings`). Pilihan disimpan di `lamaran_users/{uid}.preferences`. Terapkan perubahan blok profil dari [firestore.rules](firestore.rules) pada rules gabungan proyek bersama. Hanya pemilik yang dapat menulis preferensinya, termasuk ketika pengguna lain adalah admin. Profil lama tanpa preferensi diinisialisasi saat login tanpa mengubah data diri atau role.

- **Tampilan:** tema awal mengikuti sistem. Ikon bulan/matahari di navbar langsung menyimpan pilihan tema. Di halaman pengaturan, pilih tema untuk melihat pratinjau lalu tekan **Simpan preferensi**. Hanya pilihan tema yang disimpan di browser (localStorage dan cookie untuk tampilan awal); Firebase menjadi sumber preferensi akun.
- **Surat & cetak:** pengaturan awal adalah serif 12 pt, margin normal 18,9 mm dan Bahasa Indonesia. Bahasa menentukan filter awal galeri jika tersedia, bukan terjemahan isi surat. Font, ukuran, dan margin mengikuti preferensi akun saat surat baru maupun lama ditampilkan dan dicetak, tanpa menambah field di dokumen lamaran. Lembar A4 tetap hitam di atas putih.
- **Editor:** simpan otomatis aktif secara default. Jika nonaktif, tekan **Simpan draf** atau **Ctrl+S** (macOS: **Cmd+S**) sebelum keluar. **Reset ke Default** mengembalikan dan menyimpan keenam pengaturan awal.

## Pengujian lokal tanpa proyek produksi

Gunakan Java 21 dan Firebase CLI. Dari root proyek, jalankan terminal pertama:

```sh
firebase emulators:start --only auth,firestore,storage --project demo-suratku
```

Di PowerShell kedua, jalankan perintah berikut untuk memberi SDK identitas **emulator saja**. Tidak ada kredensial produksi yang diperlukan.

```powershell
$env:NEXT_PUBLIC_USE_EMULATORS="true"
$env:NEXT_PUBLIC_FIREBASE_PROJECT_ID="demo-suratku"
$env:NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN="demo-suratku.firebaseapp.com"
$env:NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET="demo-suratku.appspot.com"
$env:NEXT_PUBLIC_FIREBASE_API_KEY=[guid]::NewGuid().ToString("N")
$env:NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID="1234567890"
$env:NEXT_PUBLIC_FIREBASE_APP_ID="1:1234567890:web:demo"
npm run dev
```

Gunakan popup Google simulasi. Untuk mengelola akun lokal melalui Emulator UI, set `emulators.ui.enabled` menjadi `true` di [firebase.json](firebase.json) sebelum menyalakan emulator. Jangan memakai data pribadi asli di emulator. Tutup terminal pengembangan sebelum membangun versi produksi.

- `npm test` — render variabel dan snapshot, tanpa layanan eksternal.
- `npm run test:rules` — jalankan dengan emulator Firestore dan Storage aktif di 127.0.0.1:8080 dan 127.0.0.1:9199. Tes menggunakan proyek terisolasi `demo-suratku-rules` dan mereset database proyek uji tersebut.
- `npx tsc --noEmit` dan `npm run build` — pemeriksaan tipe dan build produksi.

[Catatan aset visual](docs/visual.md).
