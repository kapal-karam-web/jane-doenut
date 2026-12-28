# Pembagian Ownership Tahap II

Dokumen ini menentukan area kerja awal agar perubahan tiga anggota dapat berjalan paralel. Perubahan kontrak bersama seperti `src/App.jsx`, `backend/src/app.module.ts`, schema Prisma, dokumentasi API, dan package manifest perlu dikoordinasikan sebelum diedit.

| Anggota | Area utama | File/folder yang menjadi titik awal |
|---|---|---|
| Aqsa | Fondasi backend, Prisma, auth/authorization, users, orders, payments, admin orders, integrasi, deployment | `backend/`, `src/order/`, `src/admin/layouts/`, `src/admin/pages/`, `src/services/apiClient.js`, `docs/` |
| Langga | Products, categories, integrasi menu customer, cart UI, admin menu | `backend/src/products/`, `backend/src/categories/`, `src/order/`, halaman/komponen menu existing, `src/admin/pages/` untuk menu |
| Eru | Promos, locations, business profile, contacts, dashboard, admin promo/lokasi/profil | `backend/src/promos/`, `backend/src/locations/`, `backend/src/profile/`, `backend/src/contacts/`, `backend/src/dashboard/`, halaman admin terkait |

Halaman placeholder dan file backend di atas belum berisi fitur final. File layout/routing dan schema dapat disentuh lebih dari satu ownership area; sepakati perubahan bersama, gunakan feature branch, dan integrasikan melalui pull request ke branch pengembangan tim. Jangan mengubah halaman Tahap I milik anggota lain sebagai bagian dari skeleton ini.
