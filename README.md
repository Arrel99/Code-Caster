# Code-Caster: Bubble Duel

Game kartu web **Roguelike Card Battler** bergaya pixel art 16-bit yang seluruh sistem pertarungannya ditenagai oleh algoritma **Bubble Sort**.

## Fitur Game
- **Pelatihan Materi Wajib (3 Gulungan):** belajar konsep dasar Bubble Sort, Cawan `TEMP`, dan `swapped` / Early Exit sebelum arena terbuka.
- **Petualangan (6 Babak + Final Boss Naga Kristal)** & **Mode Endless (Menara Tak Terbatas):** kesulitan naik di tiap wave (jumlah kartu 4→7, HP & serangan naik, cooldown serangan lebih cepat, kabut berganda, arah berganti, hingga serangan kabut ulang di Wave 6+).
- **Save & Quit serta Menyerah:** simpan progres duel maupun layar pilih Relik untuk dilanjutkan nanti dari Layar Judul, atau akhiri run lebih awal dengan skor tetap masuk Papan Rekor.
- **Pertarungan Berbasis Bubble Sort**:
  - **Bubble Burst**: setiap akhir 1 *Pass*, kartu ujung kanan terkunci dan menembakkan Damage ke Boss sekaligus menunda serangan Boss.
  - **Ritual Cawan `TEMP`**: pertukaran 3 langkah aman (`temp = kiri` → `kiri = kanan` → `kanan = temp`) memberi bonus Perisai & Mana.
  - **Early Exit CRIT**: menyelesaikan 1 *Pass* tanpa pertukaran (`swapped = SALAH`) membuka **Serangan Kritis 2.5×** (hingga **3.5×** dengan Relik).
  - **Skill Mana Aktif**: *Perisai Gelembung*, *Lensa Oracle* (buka kabut & petunjuk pasti), dan *Ledakan Cawan*.
- **Draft Kartu Relik**: pilih 1 dari 3 Relik penguat (*Cawan TEMP Emas*, *Kristal Kombo*, *Segel Early Exit*, *Inti Golem*, dll.) atau istirahat pulihkan HP setelah mengalahkan tiap Boss.
- **Kontrol Mouse & Keyboard**: klik kartu langsung atau pakai `[A]` Tukar, `[D]` Tetap, `[1][2][3]` Skill Mana / langkah Ritual `TEMP`.

- **Backend Full-Stack (Node.js 22 + SQLite):** akun pemain (password *scrypt* + token sesi), **Cloud Save** lintas perangkat per mode, sinkronisasi status materi, dan **Leaderboard Global** (tetap bisa dimainkan sebagai Tamu offline di `localStorage`).

## Menjalankan Lokal
```bash
npm install
npm run build
npm start
```
Untuk pengembangan dengan hot-reload: jalankan `npm start` di terminal 1 (API port 4173) dan `npm run dev` di terminal 2 (Vite proxy otomatis meneruskan `/api` ke port 4173).

## Self-Hosting
Panduan lengkap untuk Node.js, VPS Nginx + PM2, dan Docker (dengan persistent SQLite volume) tersedia di [DEPLOY.md](./DEPLOY.md).
