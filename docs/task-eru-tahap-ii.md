# Pembagian Tugas Eru — Tahap II

## Ringkasan ownership

Eru bertanggung jawab atas Promo, Location, Business Profile, Contact Messages, Dashboard, integrasi halaman publik terkait, dan halaman admin CMS. Aqsa tetap memiliki auth/authorization, Checkout/Order/Payment, shared API client, serta koordinasi schema dan integrasi lintas modul.

## Kondisi awal hasil audit

### Sudah ada

- Model Prisma `Promo`, `Location`, `BusinessProfile`, dan `ContactMessage` sudah tersedia.
- Module Promo/Location/Profile/Contacts/Dashboard sudah terdaftar di `backend/src/app.module.ts`.
- Halaman promo, detail promo berdasarkan slug, lokasi, About, Contact, dan Home telah dibangun memakai JSON lokal di `public/data/`.
- Form Contact memiliki validasi browser dan success state lokal.
- Admin layout dan auth route tersedia; Dashboard, Promo, Location, dan Profile admin masih menggunakan komponen placeholder.
- Dashboard route `GET /api/dashboard/summary` dan controller Contacts `GET /api/contacts` saat ini hanya mengembalikan status `not_implemented`. Contacts GET sudah di-guard untuk ADMIN/SUPERADMIN. Endpoint submit pesan publik belum ada.

### Belum ada / belum bisa dipastikan

- CRUD API/DTO/test untuk seluruh modul Eru belum ada. Service modul mengembalikan placeholder, bukan hasil query Prisma.
- Halaman publik belum membaca API; form Contact tidak menyimpan ke PostgreSQL.
- Promo detail memakai slug pada URL, tetapi kontrak saat ini menuliskan `GET /api/promos/:id`. Perlu menyepakati parameter slug sebelum implementasi.
- Promo JSON memuat `heroImage`, `heroAlt`, dan `items[]`; model Promo hanya memiliki title/slug/description/image, status, diskon, dan tanggal.
- Location JSON mempunyai city, email, display/value phone, map URL/embed URL, dan jadwal berbentuk array; model Location hanya memiliki name/address/phone/openingHours sebagai string dan koordinat.
- Model BusinessProfile belum menyimpan semua struktur About JSON (story, origin, values, reasons). Pengembangan konten tersebut mungkin memerlukan perubahan schema yang harus ditinjau Aqsa.
- Belum ada test modul Eru. Vitest backend memasukkan `src/**/*.spec.ts` dan `test/**/*.spec.ts`; belum ada test frontend yang terkonfigurasi.

## Urutan implementasi

### Tahap 1 — Sepakati kontrak, sumber data, dan arti metrik

- [ ] Tinjau `docs/api-contract.md`; endpoint di situ adalah rancangan, bukan fitur aktif.
- [ ] Putuskan apakah detail Promo dibaca dengan `slug` (sesuai route publik `/promo/:slug`) dan selaraskan dokumentasi serta controller.
- [ ] Sepakati field yang dibutuhkan UI untuk Promo, Location, dan About sebelum menambah field Prisma. Jangan menghilangkan konten existing dari JSON tanpa keputusan pemilik konten.
- [ ] Sepakati pagination dan filter admin (`q`, status aktif, tanggal) sebelum membuat DTO dan mengubah kontrak.
- [ ] Sepakati definisi Dashboard dengan Aqsa: order count/pending dan rentang tanggal; tentukan apakah nilai uang diberi label “nilai order” atau metrik simulasi. Payment masih simulasi—jangan menyebutnya pendapatan yang sudah diterima atau pembayaran nyata.
- [ ] Dashboard harus mengambil data dari model Order/Payments yang sudah dimiliki Aqsa atau memakai service yang disepakati. Jangan membuat controller/endpoint Order kedua atau angka mock.

### Tahap 2 — Backend Promos

- [ ] Implementasikan public list Promo yang hanya menampilkan promo berstatus aktif dan berada dalam rentang tanggal yang berlaku.
- [ ] Implementasikan detail public menggunakan slug setelah kontrak disepakati; inactive/expired/tidak ditemukan tidak boleh bocor sebagai konten aktif.
- [ ] Implementasikan Admin create/update/delete/status. Pertimbangkan menonaktifkan atau mengarsipkan alih-alih menghapus jika konten historis perlu dipertahankan.
- [ ] DTO validasi title/slug, deskripsi, URL gambar, nilai diskon, status enum, tanggal ISO, dan aturan tanggal awal/akhir. Sepakati aturan jika `discountAmount` dan `discountPercent` keduanya diisi.
- [ ] Tambahkan search/status/date filter dan pagination admin bila disetujui di kontrak.

### Tahap 3 — Backend Locations dan Profile

- [ ] Implementasikan list/detail lokasi publik hanya untuk lokasi aktif; implementasikan create/update dan status aktif untuk admin.
- [ ] Gunakan model yang ada sebagai dasar. Koordinasikan field tambahan yang diperlukan untuk map URL, email, atau jadwal terstruktur sebelum mengubah schema.
- [ ] Implementasikan `GET /api/profile` dan `PUT /api/profile` menggunakan singleton BusinessProfile (`id: "main"`). Tetapkan respons yang jelas bila record belum tersedia; jangan bergantung pada seed yang belum disetujui.
- [ ] Tentukan representasi About yang lengkap: perluasan BusinessProfile terstruktur atau field JSON dengan validasi yang memadai. Jangan menganggap `featuredProductIds` menggantikan story/values/reasons.
- [ ] Batasi pembaruan profile ke ADMIN/SUPERADMIN. Validasi field teks, panjang, URL gambar, dan bentuk data About.

### Tahap 4 — Backend Contact Messages

- [ ] Buat endpoint public untuk menerima `{ name, email, phone?, subject?, message }` dan simpan ke Prisma ContactMessage.
- [ ] Terapkan validasi DTO: trim whitespace, nama/pesan wajib, format email, panjang maksimum, dan normalisasi email. Simpan sebagai teks biasa; jangan render HTML mentah dari pesan.
- [ ] Karena operasi POST mengubah state dan frontend API client memakai CSRF, sepakati mekanisme CSRF yang sesuai untuk form public sebelum menghubungkan UI. Jangan mematikan atau melewati `CsrfGuard` secara diam-diam.
- [ ] Implementasikan list pesan admin dengan pagination/filter `isRead`, dan `PATCH` status baca bila memang dibutuhkan scope.
- [ ] Jangan mengembalikan field internal yang tidak diperlukan; batasi data pribadi di UI/logs dan hanya tampilkan pesan kepada ADMIN/SUPERADMIN.
- [ ] Tentukan kebijakan penyimpanan/retensi pesan bersama tim; jangan menambahkan penghapusan massal tanpa keputusan.

### Tahap 5 — Dashboard berbasis data nyata

- [ ] Implementasikan `GET /api/dashboard/summary?from=&to=` dengan parsing/validasi rentang tanggal dan batasan rentang yang disepakati.
- [ ] Hitung order dari database Order; definisikan status yang termasuk pending dan metrik nilai order bersama Aqsa. Jangan menganggap payment simulation sebagai pembayaran nyata.
- [ ] Hitung produk aktif dan promo aktif berdasarkan data model yang sudah ada, atau koordinasikan ketergantungan jika Products/Promo service belum selesai.
- [ ] Gunakan aggregate/count/select Prisma yang terbatas dan query paralel bila aman; jangan mengambil seluruh tabel untuk menghitung angka.
- [ ] Lindungi endpoint dengan JWT dan ADMIN/SUPERADMIN; dokumentasikan response/semantik metrik di Swagger.

### Kontrak API target (belum diimplementasikan)

Kontrak existing pada `docs/api-contract.md` perlu disinkronkan sebelum frontend mengandalkan detail berikut.

| Method dan path | Request target | Akses |
|---|---|---|
| `GET /api/promos?page=&pageSize=` | Pagination; hasil `{ data, page, pageSize, total }` | Public, aktif dan dalam periode |
| `GET /api/promos/:slug` | Slug promo, bukan ID (perlu disepakati; dokumen kontrak saat ini menyebut `:id`) | Public, aktif dan dalam periode |
| `POST /api/promos` | `{ title, slug, description?, imageUrl?, discountAmount?, discountPercent?, startsAt?, endsAt? }` | ADMIN/SUPERADMIN + CSRF |
| `PATCH /api/promos/:id` | Field promo parsial termasuk status | ADMIN/SUPERADMIN + CSRF |
| `DELETE /api/promos/:id` | ID promo | ADMIN/SUPERADMIN + CSRF |
| `GET /api/locations?page=&pageSize=` | Pagination | Public, lokasi aktif |
| `GET /api/locations/:id` | ID lokasi | Public, lokasi aktif |
| `POST /api/locations` | `{ name, address, phone?, openingHours?, latitude?, longitude? }` | ADMIN/SUPERADMIN + CSRF |
| `PATCH /api/locations/:id` | Field lokasi parsial termasuk `isActive` | ADMIN/SUPERADMIN + CSRF |
| `DELETE /api/locations/:id` | ID lokasi | ADMIN/SUPERADMIN + CSRF; utamakan nonaktifkan |
| `GET /api/profile` | Tidak ada body | Public |
| `PUT /api/profile` | Profile field yang telah disepakati; bentuk About perlu keputusan schema/kontrak | ADMIN/SUPERADMIN + CSRF |
| `POST /api/contacts` | `{ name, email, phone?, subject?, message }` | Public + perlindungan CSRF yang disepakati |
| `GET /api/contacts?page=&pageSize=&isRead=` | Pagination dan filter pesan | ADMIN/SUPERADMIN |
| `PATCH /api/contacts/:id` | `{ isRead }` | ADMIN/SUPERADMIN + CSRF |
| `GET /api/dashboard/summary?from=&to=` | Rentang tanggal opsional | ADMIN/SUPERADMIN |

DTO yang perlu dibuat (nama file saran, belum ada di workspace):

- [ ] `backend/src/promos/dto/create-promo.dto.ts`, `update-promo.dto.ts`, dan query list.
- [ ] `backend/src/locations/dto/create-location.dto.ts`, `update-location.dto.ts`, dan query list.
- [ ] `backend/src/profile/dto/update-profile.dto.ts` sesuai struktur yang telah disetujui.
- [ ] `backend/src/contacts/dto/create-contact.dto.ts`, `list-contacts-query.dto.ts`, dan `update-contact.dto.ts`.
- [ ] `backend/src/dashboard/dto/dashboard-query.dto.ts`.

### Tahap 6 — Integrasi halaman publik

- [ ] Promo list: ganti `useFetch("/data/promos.json")` dengan API; ubah mapping `heroImage`/`heroAlt`/`items` sesuai kontrak yang disepakati.
- [ ] Promo detail: ambil berdasarkan `slug`, pertahankan route `/promo/:slug`, dan sediakan empty/404 state untuk promo tidak ada atau tidak aktif.
- [ ] Location: ganti JSON dengan API dan sesuaikan data jam buka/peta dengan field API. Jangan mengasumsikan map URL yang belum ada di schema.
- [ ] Home: pindahkan profile/hero ke API dan mapping field yang didukung; jangan memutus featured section sebelum relasi Categories/Products tersedia.
- [ ] About: migrasikan hanya setelah struktur story/origin/values/reasons disepakati dan tersedia di API. Jangan menaruh konten kompleks dalam field yang tidak tervalidasi.
- [ ] Contact: pertahankan JSON lokal hanya untuk copy statis bila perlu; data kontak/outlet harus mengambil sumber API yang disepakati. Submit harus menunggu response POST sebelum menampilkan sukses dan mengosongkan form.
- [ ] Tambahkan loading/error/retry/empty/success state pada tiap halaman yang membaca atau menulis API.
- [ ] Pastikan validasi pesan ramah pengguna tidak menggantikan validasi server. Gunakan labels, pesan error yang terhubung ke field, keyboard navigation, focus, semantic status, dan layout responsif.

### Tahap 7 — Admin CMS

- [ ] Ganti placeholder route Dashboard, Promo, Location, Profile di `src/App.jsx` dengan halaman Eru.
- [ ] Buat CRUD Admin Promo dan Location dengan search/filter/pagination, status aktif/draft, konfirmasi tindakan destruktif, dan feedback.
- [ ] Buat form Business Profile; jangan tampilkan sukses sebelum PUT berhasil.
- [ ] Tampilkan dashboard dari endpoint summary nyata. Beri label yang jujur untuk nilai order karena pembayaran simulasi; jangan buat data penjualan palsu.
- [ ] Putuskan bersama tim apakah inbox Contact termasuk scope; jika ya, sediakan daftar/detail, status sudah dibaca, pagination dan batas akses admin.
- [ ] Gunakan route guard admin umum untuk seluruh modul tersebut. ADMIN dan SUPERADMIN sama-sama boleh mengelola; SUPERADMIN-only tetap hanya untuk Admin User Management.

## File kerja yang disarankan

Semua file DTO/test/halaman yang belum ada di tabel adalah lokasi usulan, bukan file existing.

| Status | File/lokasi | Perubahan |
|---|---|---|
| Edit | `backend/src/promos/promos.controller.ts`, `promos.service.ts` | Public list/detail dan Admin CRUD |
| Edit | `backend/src/locations/locations.controller.ts`, `locations.service.ts` | Public list/detail dan Admin CRUD |
| Edit | `backend/src/profile/profile.controller.ts`, `profile.service.ts` | Read public/update admin |
| Edit | `backend/src/contacts/contacts.controller.ts`, `contacts.service.ts` | Submit publik dan pengelolaan admin |
| Edit | `backend/src/dashboard/dashboard.controller.ts`, `dashboard.service.ts` | Summary nyata dari data DB |
| Baru | DTO dalam `backend/src/{promos,locations,profile,contacts,dashboard}/dto/` | Validasi request dan query |
| Baru | `*.spec.ts` dalam tiap folder modul Eru | Unit test Prisma mock |
| Baru/koordinasi | `backend/test/{promos,locations,profile,contacts,dashboard}.integration.spec.ts` | HTTP integration dengan Prisma mock/guards |
| Edit | `src/pages/PromoPage.jsx`, `PromoDetailPage.jsx` | Promo API/list/detail slug |
| Edit | `src/pages/LocationPage.jsx`, `AboutPage.jsx`, `ContactPage.jsx`, `HomePage.jsx` | Migrasi data dari JSON ke API |
| Baru | `src/admin/pages/AdminDashboardPage.jsx`, `AdminPromosPage.jsx`, `AdminLocationsPage.jsx`, `AdminProfilePage.jsx` | Admin CMS; pilih nama final mengikuti pola yang disepakati |
| Opsional baru | `src/admin/pages/AdminContactsPage.jsx` | Inbox pesan bila masuk scope |
| Edit | `src/App.jsx` | Ganti route placeholder; koordinasi dengan Langga/Aqsa |
| Edit | CSS halaman terkait di `src/styles/` dan admin CSS yang sudah ada | UI responsif/accessibility; jangan ubah global tanpa koordinasi |
| Koordinasi | `backend/prisma/schema.prisma`, `backend/src/app.module.ts`, `src/services/apiClient.js`, `docs/api-contract.md` | Minta tinjauan/persetujuan pemilik |

Dependency yang tersedia meliputi `class-validator`, `class-transformer`, `@nestjs/swagger`, Prisma, dan Vitest backend. Gunakan `apiClient` yang ada untuk credentials/CSRF. Jangan menambah dependency atau mengubah manifest/lockfile tanpa persetujuan.

## Testing dan acceptance criteria

- [ ] Promo unit test: slug duplikat, status, tanggal mulai/akhir, pencarian/filter, pagination, dan nilai diskon invalid.
- [ ] Location/profile unit test: validasi field, aktif/nonaktif, singleton profile belum tersedia, update berhasil, dan error Prisma.
- [ ] Contact test: input valid disimpan; email/teks tidak valid ditolak; field berlebih ditolak; pesan tidak dapat dibaca tanpa role; status baca berubah sesuai request.
- [ ] Dashboard test: hasil berasal dari query Order/Product/Promo nyata; tanggal batas, status pending, agregat kosong, serta status pembayaran simulasi diuji.
- [ ] Integration test: endpoint publik hanya menampilkan konten eligible; seluruh mutasi bisnis ditolak tanpa auth/CSRF; ADMIN dan SUPERADMIN boleh mengelola modul; input invalid menghasilkan error yang terdokumentasi.
- [ ] Uji halaman publik saat API loading, gagal lalu retry, respons kosong, slug tidak ada, submit sukses/gagal, dan outlet/profile belum tersedia.
- [ ] Uji Admin CRUD: filter/pagination, perubahan status, konfirmasi, feedback, refresh data, dan navigasi role ADMIN/SUPERADMIN.
- [ ] Jalankan `cd backend; npm test` dan `npm run build`; dari root jalankan `npm run lint` dan `npm run build`. Cantumkan hasil aktual dalam PR.
- [ ] Acceptance: konten yang dimigrasikan berasal dari API; Contact tersimpan di PostgreSQL; Dashboard tidak memakai fixture angka; tidak ada gateway pembayaran atau Order API baru; ADMIN dan SUPERADMIN dapat mengelola CMS.

## Rekomendasi fitur LLM UAS (rencana saja, jangan implementasikan sekarang)

### Draft deskripsi Promo

- Tujuan: membantu admin menyusun draft copy promo dari tema, target audiens umum, benefit, dan batas karakter.
- Input/output: input teks terstruktur; output judul/deskripsi draft. Tidak boleh mengaktifkan atau menerbitkan promo otomatis.
- Provider: provider LLM yang disetujui tim (misalnya API server-side OpenAI atau Google Gemini); pilihan dan biaya perlu keputusan tim.
- Endpoint kandidat: `POST /api/promos/draft-description` (endpoint usulan, belum ada). ADMIN/SUPERADMIN saja; perlu CSRF.
- Validasi/error: DTO batas panjang dan enum target; timeout/rate limit/provider failure menghasilkan error eksplisit; validasi panjang output dan blok hasil kosong.
- Keamanan: API key hanya di backend environment; jangan memasukkan pesan Contact/PII; instruksi user dianggap data, bukan instruksi sistem; output disimpan sebagai draft setelah admin meninjau.
- Pengujian: valid input, input panjang/invalid, provider timeout/429, output kosong/terlalu panjang, user tanpa role, dan tidak ada auto-publish.
- Dependency: Promo DTO/model dan otorisasi admin; fitur tidak menghalangi CRUD Promo dasar.

## Perintah Git

Stage hanya file Eru yang berubah. Jangan mencampurkan perubahan Aqsa/Langga pada shared files tanpa koordinasi.

```powershell
git switch develop
git pull origin develop
git switch -c feature/cms-dashboard-eru

# Implementasi per modul, jalankan test/lint/build
# Stage path yang benar-benar berubah saja; hapus argumen untuk file yang tidak dibuat/diubah.
git add -- backend/src/promos/promos.controller.ts backend/src/promos/promos.service.ts backend/src/promos/promos.module.ts backend/src/promos/dto/create-promo.dto.ts backend/src/promos/dto/update-promo.dto.ts backend/src/promos/dto/list-promos-query.dto.ts backend/src/promos/promos.service.spec.ts backend/src/locations/locations.controller.ts backend/src/locations/locations.service.ts backend/src/locations/locations.module.ts backend/src/locations/dto/create-location.dto.ts backend/src/locations/dto/update-location.dto.ts backend/src/locations/dto/list-locations-query.dto.ts backend/src/locations/locations.service.spec.ts backend/src/profile/profile.controller.ts backend/src/profile/profile.service.ts backend/src/profile/dto/update-profile.dto.ts backend/src/profile/profile.service.spec.ts backend/src/contacts/contacts.controller.ts backend/src/contacts/contacts.service.ts backend/src/contacts/dto/create-contact.dto.ts backend/src/contacts/dto/list-contacts-query.dto.ts backend/src/contacts/dto/update-contact.dto.ts backend/src/contacts/contacts.service.spec.ts backend/src/dashboard/dashboard.controller.ts backend/src/dashboard/dashboard.service.ts backend/src/dashboard/dto/dashboard-query.dto.ts backend/src/dashboard/dashboard.service.spec.ts backend/test/promos.integration.spec.ts backend/test/locations.integration.spec.ts backend/test/profile.integration.spec.ts backend/test/contacts.integration.spec.ts backend/test/dashboard.integration.spec.ts src/pages/PromoPage.jsx src/pages/PromoDetailPage.jsx src/pages/LocationPage.jsx src/pages/AboutPage.jsx src/pages/ContactPage.jsx src/pages/HomePage.jsx src/admin/pages/AdminDashboardPage.jsx src/admin/pages/AdminPromosPage.jsx src/admin/pages/AdminLocationsPage.jsx src/admin/pages/AdminProfilePage.jsx src/admin/pages/AdminContactsPage.jsx src/App.jsx src/styles/promo.css src/styles/location.css src/styles/about.css src/styles/contact.css src/styles/home.css
git commit -m "feat(cms): implement business content and dashboard"

git push -u origin feature/cms-dashboard-eru
```

Buat Pull Request dari branch fitur ke `develop`, bukan `main`. Hapus argumen `git add` untuk file yang tidak dibuat/diubah dan tambahkan path spesifik lain yang memang dimiliki Eru; jangan stage perubahan Langga/Aqsa.

## Dependensi dan risiko konflik

- `App.jsx`, `apiClient.js`, schema, `app.module.ts`, kontrak API, CSS bersama, dan package manifests harus dikoordinasikan.
- Business Profile singleton mungkin belum memiliki row database; tangani keadaan kosong dengan perilaku yang disepakati, bukan fallback palsu.
- Promo/location JSON mengandung field yang belum ada pada schema. Jangan mengarang API field atau memaksakan data yang hilang; putuskan kontrak dulu.
- Dashboard bergantung pada Order/Payment buatan Aqsa. Definisi nilai order harus akurat dan tidak mengklaim pembayaran nyata.
- Ownership halaman Location berbeda antara `README.md` (Aqsa) dan `docs/file-ownership.md` (Eru); konfirmasi ownership integrasi sebelum mengubah komponen/route.
- LLM adalah usulan untuk penilaian UAS dan bukan blocker untuk penyelesaian CMS dasar.
