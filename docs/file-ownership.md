# Pembagian Ownership Tahap II

Dokumen ini menentukan area kerja awal agar perubahan tiga anggota dapat berjalan paralel. Perubahan kontrak bersama seperti `src/App.jsx`, `backend/src/app.module.ts`, schema Prisma, dokumentasi API, dan package manifest perlu dikoordinasikan sebelum diedit.

| Anggota | Area utama | File/folder yang menjadi titik awal |
|---|---|---|
| Aqsa | Fondasi backend, Prisma, auth/authorization, users, orders, payments, admin orders, integrasi, deployment | `backend/`, `src/order/pages/CheckoutPage.jsx`, `src/order/pages/OrderDetailPage.jsx`, `src/order/services/cartAdapter.js`, `src/admin/pages/AdminOrdersPage.jsx`, `src/admin/pages/AdminOrderDetailPage.jsx`, `src/services/apiClient.js`, `docs/` |
| Langga | Products, categories, integrasi menu customer, cart UI, admin menu | `backend/src/products/`, `backend/src/categories/`, `src/order/`, halaman/komponen menu existing, `src/admin/pages/` untuk menu |
| Eru | Promos, locations, business profile, contacts, dashboard, admin promo/lokasi/profil | `backend/src/promos/`, `backend/src/locations/`, `backend/src/profile/`, `backend/src/contacts/`, `backend/src/dashboard/`, halaman admin terkait |

`src/order/` tetap area bersama: Langga memiliki cart UI dan Aqsa memiliki checkout/order detail. Kontrak adapter cart: `sessionStorage` key `jane-doenut:cart` dengan `{ items: [{ productId, quantity }] }`; Aqsa tidak mengambil alih komponen atau alur UI cart Langga. Perubahan kontrak bersama pada `src/App.jsx`, `backend/src/app.module.ts`, schema Prisma, dokumentasi API, dan package manifest perlu dikoordinasikan sebelum diedit. Gunakan feature branch dan integrasikan melalui pull request ke branch pengembangan tim.
