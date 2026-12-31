# DESA PREP 90

Website statis untuk persiapan seleksi perangkat desa selama 90 hari.

## Isi paket
- `index.html`: tampilan website.
- `curriculum.js`: materi 90 hari dan 270 soal unik. Berkas ini yang dibaca website.
- `curriculum.json`: salinan data yang sama untuk keperluan lain. Tidak dibaca website.
- `app.js`: kuis, timer, progres, latihan ulang, cadangan, dan mode admin.
- `Code.gs`: penerima hasil kuis untuk Google Sheets.

## Cara menjalankan
Buka `index.html` di browser, atau unggah semua berkas ke GitHub Pages / Netlify dalam satu folder.

Memperbarui website lama: timpa semua berkas di alamat yang sama. Progres peserta di browser tetap terbaca.

## Sebelum dibagikan
1. Ganti `ADMIN_PIN` di bagian atas `app.js` (awalnya `DESA90`).
2. Hubungkan Google Sheets bila perlu.

## Menghubungkan Google Sheets
1. Buat Google Sheet baru, lalu buka Extensions > Apps Script.
2. Tempel isi `Code.gs`, lalu simpan.
3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
4. Salin URL yang berakhiran `/exec` ke `SHEETS_ENDPOINT` di `app.js`.
5. Unggah ulang `app.js`, lalu kerjakan satu kuis untuk mengujinya.

Sudah memakai versi lama? Tempel `Code.gs` baru, lalu Deploy > Manage deployments > Edit > New version.

Bila internet putus, hasil mengantre di perangkat dan dikirim lagi saat website dibuka.

## Mengubah soal
Di `curriculum.js`, setiap soal berada pada satu baris. `answer` dihitung dari 0: 0=A, 1=B, 2=C, 3=D.
Soal dengan `id` yang sama muncul lagi di evaluasi dan tryout, jadi ubah di semua tempat.

## Batasan
- Progres tersimpan di browser masing-masing. Gunakan "Cadangkan progres" untuk pindah perangkat.
- PIN admin hanya pengunci tampilan. Orang yang membuka kode dapat melihat PIN dan kunci jawaban.
- URL Google Sheets bersifat publik. Jangan kirim data sensitif.
- Materi bukan kisi-kisi resmi dan belum ditinjau ahli. Cocokkan dengan pengumuman panitia dan peraturan kabupaten.
- PP 16/2026 (berlaku 27 Maret 2026) mencabut PP 43/2014. Periksa rinciannya pada naskah resmi: https://peraturan.bpk.go.id/Details/349409/pp-no-16-tahun-2026
