# Setup Tahap II

## Prasyarat

- Node.js 22.12+ atau lebih baru (disarankan Node.js 22.15) dan npm.
- Akun Neon dengan database PostgreSQL development.
- URL database pooled untuk aplikasi dan URL direct untuk Prisma CLI/migrasi.

## Frontend

Dari root repository:

```powershell
npm install
npm run dev
```

Opsional, buat `.env.local` di root untuk mengganti API base URL:

```text
VITE_API_BASE_URL=http://localhost:3000/api
```

Nilai default helper frontend adalah `http://localhost:3000/api`. Halaman Tahap I tetap menggunakan sumber datanya yang ada; helper ini belum mengubahnya menjadi API-backed.

## Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Isi `DATABASE_URL` dan `DIRECT_URL` pada `backend/.env` dengan connection strings development dari Neon. Jangan commit file `.env` atau gunakan koneksi production untuk percobaan lokal. Atur `JWT_SECRET` dengan nilai acak minimal 32 karakter dan `JWT_EXPIRES_IN` dengan durasi seperti `15m` atau `1h` (maksimum 31 hari). Backend menolak secret pendek atau format expiry invalid saat startup.

```powershell
npm run prisma:validate
npm run prisma:generate
npm run start:dev
```

NestJS berjalan pada `http://localhost:3000`; endpoint health adalah `/api/health` dan Swagger UI `/api/docs`. Auth memakai cookie JWT `HttpOnly`; frontend mengirim credentials, tidak menyimpan token di `localStorage`, dan memakai signed double-submit CSRF token untuk POST/PUT/PATCH/DELETE. Pada production cookie menggunakan `SameSite=None; Secure`; `FRONTEND_URL` harus diisi origin frontend yang tepat agar CORS credentials bekerja. HTTPS diwajibkan di production.

Login tersedia di `/api/auth/login`, sesi aktif dapat diperiksa di `/api/auth/me`, dan `/api/auth/logout` menghapus cookie tanpa mengklaim mencabut JWT stateless. Checkout publik ada di `/api/orders`; daftar dan perubahan status pesanan memerlukan Admin/SuperAdmin. Produk, promo, lokasi, profil, kontak, dashboard, dan users di luar auth masih placeholder.

Schema Tahap III menambahkan `ShippingStatus` dan `Order.shippingStatus` dengan default `PENDING`; migration SQL yang dihasilkan bersifat additive. Sebelum mengaplikasikannya, review `backend/prisma/migrations/20261229190000_shipping_status/migration.sql` dan pastikan `DIRECT_URL` menunjuk ke database yang benar. Terapkan hanya migration pending tanpa reset:

```powershell
npx prisma migrate deploy
```

Perintah tersebut menerapkan migration yang belum diterapkan dan tidak melakukan reset database. Jangan gunakan `migrate reset`; production migration harus melalui review/persetujuan deployment. Seed hanya menambahkan kategori contoh jika `NODE_ENV=development` dan opt-in eksplisit `ENABLE_DEMO_SEED=true`; seed menolak semua environment selain development.

### Provisioning SuperAdmin pertama (manual)

Schema `User` yang ada sudah mencakup password hash, role, dan status aktif; script provisioning tidak memerlukan migrasi user tambahan. Script provisioning hanya membuat akun sekali, meminta opt-in eksplisit, memakai advisory lock dan constraint email unik, hash password dengan Argon2id, dan tidak pernah mencetak password. Script tidak dijalankan oleh startup aplikasi.

Siapkan `DIRECT_URL` pada environment operator (atau file `.env` lokal yang tidak di-commit), lalu dari folder `backend` jalankan:

```powershell
$env:ALLOW_SUPERADMIN_PROVISIONING = "true"
$env:SUPERADMIN_NAME = "Nama Operator"
$env:SUPERADMIN_EMAIL = "admin@example.com"
$securePassword = Read-Host "Password awal SuperAdmin" -AsSecureString
$env:SUPERADMIN_PASSWORD = [System.Net.NetworkCredential]::new("", $securePassword).Password
npm run admin:provision
Remove-Item Env:ALLOW_SUPERADMIN_PROVISIONING, Env:SUPERADMIN_NAME, Env:SUPERADMIN_EMAIL, Env:SUPERADMIN_PASSWORD
$securePassword = $null
```

Password diminta tanpa echo terminal dan hanya berada sementara di environment proses operator. Jalankan command ini hanya sekali terhadap database yang memang akan dipakai dan pastikan environment database benar; jangan menyimpan password di script, command literal, log, atau repository. Jika akun `SUPERADMIN` atau alamat email tersebut sudah ada, script berhenti tanpa membuat duplikat.

## Test dan build

Dari folder `backend`:

```powershell
npm test
npm run build
```

Unit test dan HTTP integration test auth menggunakan Prisma mock dan tidak membutuhkan Neon. Vitest menemukan unit test di samping kode modul (`src/**/*.spec.ts`) dan integration/smoke test di `test/**/*.spec.ts`. Build backend menjalankan Prisma Client generation dari schema.

Frontend:

```powershell
cd ..
npm run lint
npm run build
```

## Deployment (target, belum dikonfigurasi)

- Vercel: root frontend, build `npm run build`, output `dist`, set `VITE_API_BASE_URL` ke API Render.
- Render: root directory `backend`, build `npm install && npm run build`, start `npm run start`; konfigurasi `DATABASE_URL`, `DIRECT_URL`, `FRONTEND_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, dan `NODE_ENV=production` melalui dashboard Render. Jangan gunakan nama JWT secret placeholder.
- Neon: gunakan database production terpisah dari development. Review dan terapkan migrasi sebagai langkah deployment yang disetujui tim, bukan seed otomatis.

CI/CD dan konfigurasi deployment otomatis belum ditambahkan.
