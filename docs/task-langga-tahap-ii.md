# Pembagian Tugas Langga — Tahap II

## Ringkasan ownership

Langga bertanggung jawab atas katalog Products/Categories, integrasi Menu publik, UI Cart, dan Admin Menu. Backend checkout, Order, payment simulation, auth, CSRF, dan perhitungan harga/total tetap milik Aqsa. Cart hanya mengirim ID produk dan quantity ke endpoint Checkout Aqsa.

## Kondisi awal hasil audit

### Sudah ada

- Model Prisma `Product` dan `Category`, relasi Category → Products, `Product.price` bertipe Decimal, `Product.isAvailable`, dan `Category.isActive` sudah tersedia.
- Module, controller, dan service untuk Products/Categories sudah diregistrasikan, tetapi route yang ada hanya mengembalikan `{ status: "not_implemented", ... }`.
- Halaman Menu, kartu produk, search, filter kategori, loading/error/empty state, dan data `public/data/products.json` sudah ada.
- Adapter checkout Aqsa membaca `sessionStorage` key `jane-doenut:cart` dengan item `{ productId, quantity }`. Checkout menerima metode simulasi `QRIS_SIMULATION`, `BANK_TRANSFER_SIMULATION`, dan `OFFLINE_COD`; server mengambil ulang harga dan ketersediaan.
- Auth admin dan pembatasan route admin sudah tersedia. Route `/admin/menu` masih menampilkan placeholder.

### Belum ada / belum bisa dipastikan

- CRUD dan endpoint katalog nyata, DTO Products/Categories, serta test untuk kedua modul belum ada.
- Menu masih mengambil JSON lokal; `ProductCard` belum menyediakan aksi memilih produk.
- `/cart` masih memakai `OrderPlaceholderPage`; belum ada cart UI atau sinkronisasi dengan Checkout.
- Admin Menu belum mengelola produk/kategori melalui API.
- Belum ada test frontend atau frontend Vitest runner yang terlihat. Backend Vitest mencakup file `src/**/*.spec.ts` dan `test/**/*.spec.ts`.
- Keberadaan model Prisma tidak membuktikan data produk/kategori sudah tersedia di Neon; jangan menjalankan seed atau migrasi tanpa persetujuan tim.

## Urutan implementasi

### Tahap 1 — Sepakati kontrak dan model data

- [ ] Tinjau kontrak target di `docs/api-contract.md` bersama Aqsa; endpoint bisnis pada dokumen tersebut belum aktif di source.
- [ ] Pastikan produk publik hanya menampilkan kategori aktif dan produk tersedia; sepakati perilaku produk tidak tersedia di detail dan Cart.
- [ ] Tegaskan arti penghapusan produk: karena OrderItem menyimpan snapshot historis dan relasi produk `Restrict`/`SetNull`, utamakan menonaktifkan ketersediaan melalui `isAvailable: false`; hapus permanen hanya jika aman terhadap referensi Order.
- [ ] Putuskan apakah pengelolaan Categories termasuk Admin Menu (disarankan: ya). `Category.isActive` dapat dipakai untuk menonaktifkan kategori tanpa menghapus riwayat.
- [ ] Sepakati pemetaan field API ke data UI: API memakai `imageUrl`, Decimal `price`, dan kategori ter-relasi; komponen lama memakai `image`, `alt`, `priceDisplay`, `category`, dan ID dari JSON.
- [ ] Jangan mengubah schema Prisma tanpa kebutuhan baru yang disepakati. Model dasar Products/Categories sudah ada.

### Tahap 2 — Backend Products/Categories

- [ ] Implementasikan list/detail publik Products, termasuk `q`, `categoryId`, `page`, dan `pageSize`; gunakan pagination yang batas maksimumnya 100 seperti kontrak bersama.
- [ ] Implementasikan CRUD Products admin: create, partial update, dan penghapusan/penonaktifan aman. Ubah harga dan `isAvailable` hanya melalui backend.
- [ ] Implementasikan list Categories serta create/update dan pengaturan `isActive` untuk admin.
- [ ] Validasi DTO: trimming nama/slug, panjang teks, format URL gambar bila diberikan, harga positif dengan presisi sesuai Decimal, ID kategori, pagination, dan boolean status.
- [ ] Tangani slug unik, kategori tidak ditemukan/nonaktif, dan referensi historis dengan exception NestJS yang menghasilkan status yang sesuai (400/404/409); jangan menelan error database secara umum.
- [ ] Gunakan `select`/`include` seperlunya, urutkan hasil secara stabil, dan ambil `total` bersama data list. Schema sudah memiliki index dasar kategori/ketersediaan dan nama; evaluasi kebutuhan index baru dengan bukti query, bukan menambah index tanpa alasan.
- [ ] Lindungi seluruh operasi mutasi dengan JWT + `RolesGuard` untuk `ADMIN` dan `SUPERADMIN`, serta `CsrfGuard` untuk request yang mengubah state. Endpoint katalog baca tetap public.
- [ ] Tambahkan anotasi Swagger request/response, pagination, cookie auth pada operasi admin, dan respons error.

### Kontrak endpoint target (belum diimplementasikan)

Gunakan sebagai kontrak awal dan sinkronkan melalui PR dokumentasi API sebelum integrasi frontend:

| Method dan path | Request target | Akses |
|---|---|---|
| `GET /api/products?q=&categoryId=&page=&pageSize=` | Query search, kategori, pagination; hasil `{ data, page, pageSize, total }` | Public |
| `GET /api/products/:id` | ID produk | Public; hanya produk yang dapat ditampilkan ke publik |
| `POST /api/products` | `{ name, slug, description?, price, imageUrl?, categoryId, isAvailable? }` | ADMIN/SUPERADMIN + CSRF |
| `PATCH /api/products/:id` | Field product parsial, termasuk `isAvailable` | ADMIN/SUPERADMIN + CSRF |
| `DELETE /api/products/:id` | ID produk | ADMIN/SUPERADMIN + CSRF; utamakan nonaktifkan jika sudah direferensikan Order |
| `GET /api/categories?page=&pageSize=` | Query pagination opsional; hasil `{ data, page, pageSize, total }` | Public |
| `POST /api/categories` | `{ name, slug, description? }` | ADMIN/SUPERADMIN + CSRF |
| `PATCH /api/categories/:id` | Field category parsial, termasuk `isActive` | ADMIN/SUPERADMIN + CSRF |

DTO yang perlu ditambahkan (nama file saran, belum ada di workspace):

- [ ] `backend/src/products/dto/create-product.dto.ts`
- [ ] `backend/src/products/dto/update-product.dto.ts`
- [ ] `backend/src/products/dto/list-products-query.dto.ts`
- [ ] `backend/src/categories/dto/create-category.dto.ts`
- [ ] `backend/src/categories/dto/update-category.dto.ts`
- [ ] `backend/src/categories/dto/list-categories-query.dto.ts` bila query pagination membutuhkan DTO tersendiri.

### Tahap 3 — Menu publik dan Cart

- [ ] Ganti sumber data Menu dari `/data/products.json` ke `GET /api/products`; muat kategori dari `GET /api/categories` atau pertahankan mapping kategori yang disepakati bila pengalaman filter harus tetap identik.
- [ ] Pertahankan query pencarian dan filter kategori di URL/UX yang ada; kirim parameter ke API dan reset halaman pagination saat filter berubah.
- [ ] Buat pemetaan response API → props `ProductCard`; jangan memperlakukan ID JSON seperti `donut-1` sebagai ID database.
- [ ] Tampilkan harga Decimal dengan format Rupiah pada UI; subtotal Cart boleh menjadi estimasi tampilan, bukan nilai final checkout.
- [ ] Tambahkan tindakan pilih/tambah produk ke Cart; cegah penambahan produk yang `isAvailable: false`.
- [ ] Ganti route `/cart` di `src/App.jsx` dari placeholder ke halaman Cart baru. Implementasikan tambah/kurangi quantity, hapus item, jumlah item, subtotal tampilan, dan keadaan keranjang kosong.
- [ ] Simpan Cart dengan format yang dibaca adapter Aqsa: `{ "items": [{ "productId": "...", "quantity": 1 }] }` pada `sessionStorage` key `jane-doenut:cart`. Validasi ulang data yang dibaca karena `sessionStorage` dapat berisi format rusak.
- [ ] Tombol lanjut harus menuju `/checkout`; jangan membuat endpoint, Order DTO, pembayaran, atau penghitungan harga final sendiri.
- [ ] Sediakan loading, error + retry, empty state, dan status produk yang berubah/tidak tersedia. Gunakan pesan yang dapat dibaca screen reader dan fokus keyboard.
- [ ] Pastikan layout Menu/Cart tetap responsif, label kontrol jelas, tombol memiliki nama aksesibel, gambar memiliki alt yang sesuai, dan warna/status tidak menjadi satu-satunya penanda.

### Tahap 4 — Admin Menu

- [ ] Buat halaman admin daftar produk dan ganti elemen placeholder route `/admin/menu` di `src/App.jsx`.
- [ ] Sediakan create/edit produk, ubah ketersediaan, dan tindakan nonaktifkan/hapus dengan konfirmasi yang jelas.
- [ ] Sediakan pengelolaan kategori (buat/edit/nonaktifkan) setelah scope disepakati.
- [ ] Tambahkan search, filter kategori/status, dan pagination yang memakai API, bukan seluruh data lokal.
- [ ] Tampilkan loading, error/retry, empty, aksi sedang disimpan, dan feedback sukses/gagal; refresh data setelah mutasi berhasil.
- [ ] Pastikan route berada di bawah proteksi admin umum. Jangan mengunci menu ke SUPERADMIN; kedua role boleh mengelola.
- [ ] Jangan mengandalkan penyembunyian tombol UI sebagai authorization; backend tetap wajib memeriksa role dan CSRF.

## File kerja yang disarankan

Nama file bertanda “baru” adalah usulan lokasi implementasi, bukan file yang sudah ada.

| Status | File/lokasi | Perubahan |
|---|---|---|
| Edit | `backend/src/products/products.controller.ts`, `products.service.ts` | Ganti status placeholder dengan API Products |
| Edit | `backend/src/categories/categories.controller.ts`, `categories.service.ts` | Ganti status placeholder dengan API Categories |
| Edit | `backend/src/products/products.module.ts`, `backend/src/categories/categories.module.ts` | Tambahkan dependency/provider jika dibutuhkan; modul sudah terdaftar |
| Baru | DTO di `backend/src/products/dto/` dan `backend/src/categories/dto/` | Input/query validation |
| Baru | `backend/src/products/products.service.spec.ts`, `backend/src/categories/categories.service.spec.ts` | Unit test Prisma mock |
| Baru/koordinasi | `backend/test/products.integration.spec.ts`, `backend/test/categories.integration.spec.ts` | HTTP integration test dengan Prisma mock dan guard |
| Edit | `src/pages/MenuPage.jsx`, `src/components/menu/ProductCard.jsx` | API-backed menu, pemetaan produk dan aksi pilih |
| Edit | `src/components/menu/CategoryFilter.jsx`, `src/components/menu/SearchBar.jsx` | Pertahankan kontrol dan dukung data API |
| Baru | `src/order/pages/CartPage.jsx` | UI Cart |
| Edit | `src/App.jsx` | Ganti route Cart/Admin Menu placeholder; koordinasi dengan Aqsa/Eru |
| Edit | `src/styles/menu.css`, CSS Cart/Admin Menu yang sesuai pola project | Responsif dan aksesibilitas; hindari mengubah CSS global bersama |
| Koordinasi | `src/services/apiClient.js` | Gunakan helper yang ada; perubahan helper hanya dengan persetujuan Aqsa |
| Koordinasi | `backend/prisma/schema.prisma`, `backend/src/app.module.ts`, `docs/api-contract.md` | Hindari edit kecuali ada keputusan bersama |

Dependency yang sudah tersedia: `class-validator`, `class-transformer`, `@nestjs/swagger`, Prisma, dan Vitest di backend; frontend memiliki `react-router-dom` dan `apiClient`. Tidak ada dependency baru yang diperlukan untuk scope dasar. Root frontend belum memperlihatkan runner/test script Vitest; jangan menambah dependency tanpa persetujuan.

## Testing dan acceptance criteria

- [ ] Unit test service: filter kategori/status/search, pagination/total, create/update, slug duplikat, kategori tidak valid, dan produk yang punya referensi Order saat dihapus.
- [ ] HTTP integration test: publik dapat membaca katalog; request mutasi tanpa login ditolak; ADMIN dan SUPERADMIN dapat mengelola; request tanpa CSRF ditolak; input invalid ditolak; error 404/409 sesuai kasus.
- [ ] Verifikasi checkout menerima ID produk API, menolak produk unavailable, dan menghitung harga dari database. Jangan mengubah atau menyalin logika Orders Aqsa.
- [ ] Uji alur browser Menu → tambah/ubah/hapus Cart → Checkout; refresh halaman tidak menghilangkan Cart sesi yang valid.
- [ ] Uji data Cart rusak, kategori kosong, pencarian tanpa hasil, API gagal lalu retry, dan produk menjadi tidak tersedia sebelum checkout.
- [ ] Jalankan `cd backend; npm test` dan `npm run build`; dari root jalankan `npm run lint` dan `npm run build`. Laporkan hasil aktual di PR.
- [ ] Acceptance: publik memakai katalog API; search/filter masih berfungsi; Cart memakai format adapter Aqsa; tidak ada harga final dari client; Admin CRUD memakai API dan hanya ADMIN/SUPERADMIN; tidak ada regresi order/checkout.

## Perintah Git

Jalankan dari root repository. Stage hanya file Langga yang memang berubah.

```powershell
git switch develop
git pull origin develop
git switch -c feature/products-cart-admin-menu-langga

# Implementasi bertahap dan jalankan test/lint/build
# Stage path yang benar-benar berubah saja; hapus argumen untuk file yang tidak dibuat/diubah.
git add -- backend/src/products/products.controller.ts backend/src/products/products.service.ts backend/src/products/products.module.ts backend/src/products/dto/create-product.dto.ts backend/src/products/dto/update-product.dto.ts backend/src/products/dto/list-products-query.dto.ts backend/src/products/products.service.spec.ts backend/src/categories/categories.controller.ts backend/src/categories/categories.service.ts backend/src/categories/categories.module.ts backend/src/categories/dto/create-category.dto.ts backend/src/categories/dto/update-category.dto.ts backend/src/categories/dto/list-categories-query.dto.ts backend/src/categories/categories.service.spec.ts backend/test/products.integration.spec.ts backend/test/categories.integration.spec.ts src/pages/MenuPage.jsx src/components/menu/ProductCard.jsx src/components/menu/CategoryFilter.jsx src/components/menu/SearchBar.jsx src/order/pages/CartPage.jsx src/App.jsx src/styles/menu.css
git commit -m "feat(products): implement catalog, cart, and admin menu"

git push -u origin feature/products-cart-admin-menu-langga
```

Buat Pull Request dari feature branch ke `develop`, bukan `main`. Hapus argumen `git add` untuk file yang tidak dibuat/diubah dan tambahkan path spesifik lain yang memang dimiliki Langga; jangan stage file milik anggota lain hanya karena berada di shared folder.

## Dependensi dan risiko konflik

- Checkout/cart bergantung pada bentuk item adapter Aqsa dan produk yang benar-benar tersimpan di database development.
- `src/App.jsx` dipakai Langga dan Eru untuk mengganti placeholder route; koordinasikan perubahan route agar tidak saling menimpa.
- `src/services/apiClient.js` menangani credentials dan CSRF untuk seluruh frontend; jangan membuat fetch helper kedua atau menyimpan token.
- Perubahan schema, module registry, OpenAPI, CSS global, dan manifest perlu koordinasi Aqsa/pemilik file.
- Data produk JSON memiliki 24 entri dan ID lokal; jangan mengasumsikan ID tersebut ada di Neon. Penyiapan data development harus diputuskan operator/tim, tidak otomatis dikerjakan melalui seed oleh tugas ini.
