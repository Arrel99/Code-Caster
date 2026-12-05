# Panduan Self-Hosting Full-Stack — Code-Caster: Bubble Duel

Aplikasi ini terdiri dari frontend statis (`dist/`) dan backend Node.js + database **SQLite** bawaan (`server/index.mjs`, tersimpan otomatis di `data/bubble_duel.db`) tanpa perlu instalasi database eksternal.

## 1. Build & Jalankan Langsung (Node.js 22+)
```bash
npm install
npm run build
npm start
```
Server berjalan di `http://localhost:4173` (menyajikan game sekaligus REST API `/api/*`).
- Ganti port lewat environment variable `PORT` (misal PowerShell: `$env:PORT=8080; npm start`).
- Lokasi file SQLite bisa diatur lewat `DATA_DIR` (bawaan: `./data`).

## 2. Hosting di VPS dengan Nginx + PM2
1. Jalankan backend di latar belakang:
   ```bash
   npm install
   npm run build
   pm2 start server/index.mjs --name bubble-duel
   ```
2. Pasang konfigurasi reverse proxy dari [nginx.conf](./nginx.conf) di Nginx agar domain mengarah ke `127.0.0.1:4173`.

## 3. Hosting dengan Docker (Persistent SQLite)
```bash
docker build -t bubble-duel .
docker run -d -p 8080:4173 -v bubble_duel_data:/app/data --name bubble-duel bubble-duel
```
Volume `bubble_duel_data` menjaga database akun, Cloud Save, dan Leaderboard tetap aman saat container diperbarui.

## 4. Ringkasan Endpoint Backend API
- `GET /api/health` — Cek status server & SQLite.
- `POST /api/auth/register` & `POST /api/auth/login` & `POST /api/auth/logout` — Registrasi, masuk, dan keluar sesi.
- `GET /api/me` — Profil akun, statistik, dan Cloud Save aktif.
- `POST /api/profile/materi` — Simpan status selesai 3 Gulungan Materi.
- `GET /api/saves`, `PUT /api/saves/:mode`, `DELETE /api/saves/:mode` — Cloud Save per mode (`campaign` / `endless`).
- `POST /api/runs` — Catat hasil run (Menang/Gugur/Menyerah) ke statistik & Leaderboard Global.
- `GET /api/leaderboard?mode=all|campaign|endless` — Ambil papan peringkat global.
