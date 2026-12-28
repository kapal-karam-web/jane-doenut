# Setup Tahap II

## Prasyarat

- Node.js 20 atau lebih baru (disarankan Node.js 22) dan npm.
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

Isi `DATABASE_URL` dan `DIRECT_URL` pada `backend/.env` dengan connection strings development dari Neon. Jangan commit file `.env` atau gunakan koneksi production untuk percobaan lokal. Simpan JWT secret hanya pada environment lokal/deployment; JWT belum diterapkan di kode.

```powershell
npm run prisma:validate
npm run prisma:generate
npm run start:dev
```

NestJS berjalan pada `http://localhost:3000`; endpoint health adalah `/api/health` dan Swagger UI `/api/docs`. Modul bisnis selain health hanya mengembalikan response status `not_implemented`.

Untuk membuat migrasi development setelah schema disepakati:

```powershell
npm run prisma:migrate -- --name foundation
```

Jalankan hanya terhadap database development yang dapat dibuang. Jangan gunakan `migrate reset`, jangan otomatis menjalankan migrasi atau seed ke production. Seed hanya menambahkan kategori contoh jika `NODE_ENV=development` dan opt-in eksplisit `ENABLE_DEMO_SEED=true`; seed menolak semua environment selain development.

## Test dan build

Dari folder `backend`:

```powershell
npm test
npm run build
```

Smoke test tidak membutuhkan Neon. Vitest menemukan unit test di samping kode modul (`src/**/*.spec.ts`) dan integration/smoke test di `test/**/*.spec.ts`. Build backend menjalankan Prisma Client generation dari schema.

Frontend:

```powershell
cd ..
npm run lint
npm run build
```

## Deployment (target, belum dikonfigurasi)

- Vercel: root frontend, build `npm run build`, output `dist`, set `VITE_API_BASE_URL` ke API Render.
- Render: root directory `backend`, build `npm install && npm run build`, start `npm run start`; konfigurasi `DATABASE_URL`, `DIRECT_URL`, `FRONTEND_URL`, dan secret runtime melalui dashboard Render.
- Neon: gunakan database production terpisah dari development. Review dan terapkan migrasi sebagai langkah deployment yang disetujui tim, bukan seed otomatis.

CI/CD dan konfigurasi deployment otomatis belum ditambahkan.
