# 📁 Digitalisasi Kearsipan — Setup Guide

Sistem manajemen arsip dokumen berbasis web.  
**Frontend**: Vercel (Next.js) → **Backend**: Google Apps Script → **Storage**: Google Drive & Sheets

---

## 🏗️ Arsitektur

```
Browser ──► Vercel (index.html + /api/[action])
                │
                └──► Google Apps Script (doPost)
                          │
                          ├──► Google Sheets  (database)
                          └──► Google Drive   (file storage)
```

---

## 🚀 Langkah Setup (Urutan Penting!)

### STEP 1 — Siapkan Google Drive & Sheets

1. Buat **folder baru** di Google Drive → catat **Folder ID** dari URL
   ```
   https://drive.google.com/drive/folders/[FOLDER_ID_INI]
   ```

2. Buat **Google Spreadsheet baru** → catat **Spreadsheet ID** dari URL
   ```
   https://docs.google.com/spreadsheets/d/[SPREADSHEET_ID_INI]/edit
   ```

---

### STEP 2 — Deploy Google Apps Script

1. Buka [script.google.com](https://script.google.com) → **New Project**

2. Hapus kode default, paste seluruh isi `Code.gs`

3. **Edit CONFIG** di baris atas:
   ```javascript
   const CONFIG = {
     ROOT_FOLDER_ID : 'PASTE_FOLDER_ID_ANDA_DISINI',
     SPREADSHEET_ID : 'PASTE_SPREADSHEET_ID_ANDA_DISINI',
     // ...
   }
   ```

4. **Set API Key** — edit fungsi `setupApiKey()`:
   ```javascript
   function setupApiKey() {
     var key = 'buat_string_random_panjang_disini_min_32_char';
     PropertiesService.getScriptProperties().setProperty('API_KEY', key);
   }
   ```
   Lalu jalankan fungsi `setupApiKey()` dari editor (Run → Run Function → setupApiKey)

5. **Test koneksi** — jalankan fungsi `testConnections()` dari editor.
   Cek Execution Log — harus terlihat:
   ```
   ✅ Drive OK — Folder: [nama folder]
   ✅ Sheets OK — Spreadsheet: [nama sheet]
   ✅ initSystem: {"success":true}
   ```

6. **Deploy sebagai Web App**:
   - Klik **Deploy** → **New Deployment**
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone** ⚠️ (wajib, agar bisa diakses dari Vercel)
   - Klik **Deploy** → **Authorize** jika diminta
   - Salin **Web App URL** (format: `https://script.google.com/macros/s/XXXXX/exec`)

> ⚠️ **PENTING**: Setiap kali mengubah `Code.gs`, buat **New Deployment** (bukan "Manage Deployments" → edit). Versi lama tidak auto-update.

---

### STEP 3 — Deploy ke Vercel via GitHub

1. **Push ke GitHub**:
   ```bash
   git init
   git add .
   git commit -m "feat: initial setup kearsipan digital"
   git remote add origin https://github.com/USERNAME/REPO_NAME.git
   git push -u origin main
   ```

2. **Import ke Vercel**:
   - Buka [vercel.com](https://vercel.com) → **Add New Project**
   - Import repository dari GitHub
   - Framework: **Next.js** (auto-detect)
   - Klik **Environment Variables** → tambahkan:

   | Key | Value |
   |-----|-------|
   | `GAS_WEB_APP_URL` | URL Web App dari Step 2.6 |
   | `GAS_API_KEY` | API Key yang dibuat di Step 2.4 |

3. Klik **Deploy** → tunggu build selesai (~2 menit)

4. Buka URL Vercel → akan redirect ke `/app` → halaman login muncul

---

## 🔐 Login Default

| Username | Password |
|----------|----------|
| `admin`  | `admin123` |

> ⚠️ **Ganti password** segera setelah login pertama via menu Pengaturan!

---

## 🔧 Development Lokal

```bash
# Clone
git clone https://github.com/USERNAME/REPO_NAME.git
cd REPO_NAME

# Install
npm install

# Buat file env
cp .env.example .env.local
# Edit .env.local, isi GAS_WEB_APP_URL dan GAS_API_KEY

# Jalankan
npm run dev
# Buka http://localhost:3000
```

---

## 📋 Struktur Folder Google Drive

Setelah `initSystem()` berjalan, folder akan otomatis dibuat:

```
📁 Root Folder (ROOT_FOLDER_ID)
├── 📁 Dokumen LHP
├── 📁 Dokumentasi
├── 📁 DUMAS
├── 📁 MCSP KPK
├── 📁 Surat Masuk
├── 📁 Surat Keluar
└── 📁 Undangan
```

---

## 📊 Struktur Google Sheets

Sheet yang dibuat otomatis:

| Sheet | Kolom |
|-------|-------|
| `Users` | ID, Username, Password (hashed), Nama, Role, CreatedAt |
| `Surat Masuk` | ID, Nomor Surat, Tanggal, Pengirim, Perihal, Kategori, File URL, File Name, File ID, Catatan, CreatedAt |
| `Surat Keluar` | ID, Nomor Surat, Tanggal, Tujuan, Perihal, Kategori, File URL, File Name, File ID, Catatan, CreatedAt |
| `Undangan` | ID, Nomor Surat, Tanggal, Penyelenggara, Perihal, Lokasi, File URL, File Name, File ID, Catatan, CreatedAt |
| `SPT` | ID, Nomor SPT, Nama, NIP, Jabatan, Tujuan, Keperluan, Tanggal Berangkat, Tanggal Kembali, Keterangan, CreatedAt |
| `Arsip` | ID, Nama File, Kategori, Folder, File URL, File Name, File ID, Deskripsi, Ukuran, CreatedAt |

---

## ❗ Troubleshooting

### "Gagal terhubung ke server"
- Pastikan `GAS_WEB_APP_URL` di Vercel sudah benar
- Cek GAS Web App sudah di-deploy dengan akses **Anyone**
- Redeploy Vercel setelah update env variable

### "Unauthorized"
- `GAS_API_KEY` di Vercel tidak cocok dengan yang di-set via `setupApiKey()`
- Jalankan ulang `setupApiKey()` di GAS editor dengan key yang benar

### File tidak terupload ke Drive
- Pastikan GAS di-execute sebagai akun yang punya akses ke `ROOT_FOLDER_ID`
- Cek folder ID sudah benar (bukan URL penuh, hanya ID-nya)
- Cek quota Google Drive tidak penuh

### Sheet tidak terinisiasi
- Jalankan `initSystem()` manual dari GAS editor
- Pastikan `SPREADSHEET_ID` benar

### Setelah update Code.gs tidak ada perubahan
- **Wajib buat New Deployment** (bukan edit deployment yang ada)
- Update `GAS_WEB_APP_URL` di Vercel dengan URL deployment baru

---

## 🔄 Update Kode GAS

1. Edit `Code.gs` di GAS Editor
2. **Deploy → New Deployment** (type: Web app, same settings)
3. Salin URL deployment baru
4. Update `GAS_WEB_APP_URL` di Vercel Dashboard → Settings → Environment Variables
5. **Redeploy** Vercel (Deployments → titik tiga → Redeploy)

---

## 📝 Catatan Keamanan

- Password di-hash dengan SHA-256 + salt sebelum disimpan
- API Key wajib dikirim di setiap request (server-side via Vercel, tidak terekspos ke browser)
- File di Drive di-share "Anyone with link can view" — bukan public search
- Untuk produksi: tambahkan rate limiting dan HTTPS-only di GAS

---

*Dibuat dengan ❤️ — Vercel + Google Apps Script + Google Drive*
