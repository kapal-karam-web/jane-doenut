# Koordinasi Pembagian Tugas Tahap II

## Tujuan dan status audit

Dokumen ini membagi implementasi paralel Aqsa, Langga, dan Eru tanpa mengulang fitur yang sudah aktif. Branch yang diperiksa adalah `develop`; worktree bersih saat audit. Tidak ada test/build/lint yang dijalankan dalam audit ini.

Source membedakan modul bisnis yang model Prisma-nya sudah ada dengan modul API yang masih placeholder. Keberadaan model, module registration, atau kontrak endpoint di dokumentasi **bukan** bukti bahwa CRUD sudah berfungsi atau telah diuji.

### Ringkasan status sekarang

| Area | Source saat ini | Test source yang ditemukan |
|---|---|---|
| Auth/RBAC | JWT cookie HttpOnly, CSRF, roles, login admin, route protection tersedia | Auth service spec, auth integration, smoke |
| Users | Admin User UI dan backend bukan scope Langga/Eru; route UI dibatasi SUPERADMIN | `users.service.spec.ts` |
| Orders/Checkout/Payments | Checkout dan admin orders menggunakan API; payment hanya simulasi; harga diambil server-side | Order/payment service spec dan orders integration |
| Products/Categories | Prisma models + registered modules; controllers/services hanya status `not_implemented`; UI Menu masih JSON | Belum ada test modul |
| Promos/Locations/Profile | Prisma models + registered modules; endpoint masih status placeholder; public UI masih JSON | Belum ada test modul |
| Contacts | Model ada; hanya GET status placeholder terlindungi, tidak ada POST publik; form hanya success lokal | Belum ada test modul |
| Dashboard | Route summary protected tapi service placeholder; UI dashboard placeholder | Belum ada test modul |
| Cart/Admin CMS | Cart dan Admin Menu/Promo/Location/Profile/Dashboard masih placeholder | Tidak ditemukan frontend test runner/test files |

Daftar test file backend yang ditemukan: `backend/src/auth/auth.service.spec.ts`, `backend/src/users/users.service.spec.ts`, `backend/src/orders/orders.service.spec.ts`, `backend/src/payments/payments.service.spec.ts`, `backend/test/app.smoke.spec.ts`, `backend/test/auth.integration.spec.ts`, dan `backend/test/orders.integration.spec.ts`. Daftar ini membuktikan file test ada, bukan bahwa test baru saja dijalankan atau lulus.

## Matriks pembagian tanggung jawab

| Area | Aqsa | Langga | Eru |
|---|---|---|---|
| Fondasi NestJS/Prisma, auth, JWT, CSRF, RBAC | Pemilik utama; menerima usulan perubahan schema/shared API | Tidak membuat auth baru; konsumsi kontrak | Tidak membuat auth baru; konsumsi kontrak |
| Products/Categories backend | Review perubahan schema/`app.module.ts` dan kontrak bersama | Pemilik implementasi CRUD, DTO, Swagger, service/query, tests | Tidak mengubah kecuali ada dependency konten promo/profile yang disepakati |
| Products/Menu public | Menjaga `apiClient`/integrasi global | Pemilik Menu API integration, product selection dan filter | Tidak mengubah Menu |
| Cart/Checkout | Pemilik Checkout, Order dan nilai final | Pemilik Cart UI/storage, mengirim `{ productId, quantity }` | Tidak membuat Order/Checkout |
| Admin Menu | Meninjau proteksi/shared route bila diperlukan | Pemilik CRUD Products/Categories UI | Tidak mengubah |
| Promos | Review perubahan schema/shared route/API contract | Tidak mengubah | Pemilik Promo API, public list/detail slug, Admin Promo |
| Locations | Review koordinasi owner lama dan perubahan schema | Tidak mengubah | Pemilik integrasi API dan Admin Location setelah ownership ditegaskan |
| Business Profile/About | Review schema dan shared endpoint contract | Tidak mengubah | Pemilik profile/About UI/API; koordinasikan konten kompleks |
| Contact Messages | Meninjau CSRF dan kebijakan data | Tidak mengubah | Pemilik submit/list API dan form/UI; Admin inbox jika masuk scope |
| Dashboard | Menyediakan/sinkronkan semantik data Order, tidak membuat API Order kedua | Memberi dependency Products | Pemilik summary/dashboard berbasis data nyata |
| Admin User Management | Pemilik, khusus SUPERADMIN | Tidak mengubah | Tidak mengubah |
| Dokumentasi API/shared docs | Pemilik integrasi; menerima kontribusi yang telah disepakati | Mengusulkan/menyiapkan bagian Products | Mengusulkan/menyiapkan bagian CMS |

ADMIN dan SUPERADMIN memiliki hak yang sama atas Dashboard, Orders, Products/Categories, Promos, Locations, dan Business Profile. Hanya Admin User Management yang SUPERADMIN-only. Jangan membatasi Locations ke SUPERADMIN.

## File bersama dan aturan perubahan

| File/lokasi | Pemilik utama | Boleh diubah oleh | Aturan koordinasi |
|---|---|---|---|
| `backend/prisma/schema.prisma` | Aqsa | Aqsa; Langga/Eru mengajukan field/model yang diperlukan | Review relasi, constraint, migration impact, dan data historis sebelum merge. Schema saat ini sudah memiliki model dasar Products, Categories, Promo, Location, BusinessProfile, ContactMessage, Order, dan Payment. |
| `backend/src/app.module.ts` | Aqsa | Aqsa; pemilik modul mengusulkan perubahan | Modul Products/Categories/Promo/Location/Profile/Contacts/Dashboard sudah diregistrasikan; jangan menambah import duplikat. |
| `src/App.jsx` | Aqsa/integrator | Langga dan Eru hanya pada route miliknya dengan koordinasi | Dua pemilik akan mengganti placeholder secara paralel; gabungkan perubahan route terpisah secara manual/review, jangan overwrite file penuh. |
| `src/services/apiClient.js` | Aqsa | Aqsa; kontribusi lain lewat PR/koordinasi | Sudah mengatur credentials, CSRF, JSON, dan error. Jangan membuat token storage/localStorage atau helper alternatif. |
| CSS global/shared | Aqsa/integrator | Pemilik halaman untuk CSS scoped | Utamakan stylesheet modul; perubahan `index.css`/foundation harus dibahas karena berpengaruh ke semua halaman. |
| `package.json`, lockfile root/backend | Aqsa/integrator | Hanya setelah dependency diperlukan dan disetujui | Vitest backend tersedia; root tidak memiliki script/test harness Vitest. Jangan menambah dependency hanya untuk kenyamanan tanpa persetujuan. |
| `docs/api-contract.md` | Aqsa/integrator | Kontribusi modul setelah review | Endpoint yang tercantum untuk Products/CMS masih rancangan; dokumentasikan perubahan kontrak sebelum/bersama implementasi. |
| `docs/file-ownership.md` | Tim/Aqsa | Perlu keputusan tim | Ownership Location berbeda antara README (Aqsa) dan file ownership (Eru). Konfirmasi pemilik integrasi; jangan mengubah README dalam pekerjaan ini. |
| `src/order/` | Aqsa untuk checkout/order; Langga untuk Cart UI | Aqsa dan Langga sesuai batas ownership | Cart memakai adapter Aqsa dan format sessionStorage yang sudah ditetapkan. |
| `backend/src/orders/`, payments, auth | Aqsa | Aqsa | Langga/Eru tidak menggandakan atau mengubah domain ini kecuali koordinasi bug/kontrak. |

### Kontrak bersama yang harus disepakati

- [ ] Gunakan prefix `/api`; dokumentasikan request/response, pagination, status HTTP, dan error di Swagger/API contract.
- [ ] Gunakan pagination `{ data, page, pageSize, total }`, default/batas sesuai kontrak bersama (`pageSize` maksimum 100).
- [ ] Semua endpoint admin menggunakan cookie JWT HttpOnly; mutasi browser harus membawa CSRF token lewat `apiClient`.
- [ ] Role `ADMIN` dan `SUPERADMIN` untuk semua CMS bisnis. Backend tetap menjadi enforcement utama.
- [ ] Harga Product/Order berupa Decimal/string dua digit pada API sesuai kontrak; browser tidak menentukan harga/total final.
- [ ] Cart menyimpan `{ items: [{ productId, quantity }] }` pada `sessionStorage` key `jane-doenut:cart`.
- [ ] Checkout tetap `POST /api/orders` Aqsa; metode yang didukung hanya `QRIS_SIMULATION`, `BANK_TRANSFER_SIMULATION`, `OFFLINE_COD`; tidak ada gateway/webhook uang sungguhan.
- [ ] Products: sepakati response field (`imageUrl` vs UI `image`, kategori relasi, `isAvailable`) dan detail produk aktif/unavailable.
- [ ] Categories: sepakati apakah Category admin CRUD termasuk Admin Menu dan bagaimana `isActive` memengaruhi filter.
- [ ] Promos: sepakati penggunaan slug untuk detail karena UI memakai `/promo/:slug`, sedangkan kontrak saat ini menyebut `:id`; sepakati representasi Promo JSON `items[]` yang belum tercakup model.
- [ ] Locations: sepakati jam buka terstruktur, koordinat/map URLs, email, dan field UI yang tidak ada di schema.
- [ ] Profile/About: sepakati representasi struktur About JSON (story/origin/values/reasons) sebelum migration/schema change.
- [ ] Contacts: sepakati CSRF untuk POST publik, batas data/retensi, dan apakah inbox admin termasuk scope.
- [ ] Dashboard: sepakati makna “revenue” pada sistem pembayaran simulasi, rentang tanggal dan status order yang dihitung. Jangan menyebut nilai order sebagai penerimaan uang nyata.

## Dependency antarmodul

1. Langga membutuhkan Products yang tersedia di database agar Menu/Cart dapat menghasilkan ID nyata; Checkout Aqsa memvalidasi produk tersedia melalui Prisma.
2. Cart Langga bergantung pada adapter Checkout Aqsa, bukan Order API baru. Cart harus mempertahankan field productId/quantity saja.
3. Eru Dashboard bergantung pada Order schema/query/status Aqsa. Dashboard boleh menghitung summary dari data yang sama melalui service/query yang disepakati, tetapi tidak membuat Orders controller kedua.
4. Dashboard active product counts bergantung pada interpretasi `Product.isAvailable`; active promo counts bergantung pada status/tanggal Promo.
5. About, Promo, dan Location UI menampilkan data yang lebih kaya daripada model dasar tertentu. Sepakati kebutuhan field sebelum mengubah Prisma.
6. Frontend Eru dan Langga sama-sama mengubah `src/App.jsx`, tetapi halaman CSS/modulnya relatif dapat dikerjakan terpisah. Merge route dilakukan dengan review eksplisit.
7. Test frontend end-to-end belum memiliki runner yang tampak dalam repository. Untuk tahap ini backend Vitest dan pengujian build/lint/browser manual dapat digunakan; penambahan tooling perlu persetujuan.

## Urutan implementasi dan merge yang disarankan

1. **Kontrak lebih dulu:** Aqsa, Langga, Eru sepakati response/DTO, slug Promo, field model tambahan, role, CSRF, dan semantik dashboard. Perbarui API contract melalui PR terkoordinasi.
2. **Schema bila diperlukan:** Langga/Eru ajukan perubahan konkrit; Aqsa review Prisma relation/constraint dan dampak migration. Tidak menjalankan migration/seed terhadap Neon tanpa persetujuan.
3. **Backend per modul:** implementasikan service/controller/DTO/Swagger dan unit test dengan Prisma mock. Hindari edit silang pada controller/service pemilik lain.
4. **Integrasi API:** Langga selesaikan katalog Products/Categories; Eru selesaikan modul CMS. Pertahankan route dan `apiClient` shared changes kecil dan koordinatif.
5. **UI per pemilik:** Langga Menu/Cart/Admin Menu; Eru Promo/Location/Profile/About/Contact/Dashboard/Admin CMS.
6. **Integrasi checkout:** setelah Product ID API nyata tersedia, verifikasi Cart → `/checkout` → `POST /api/orders`; Aqsa tetap satu-satunya pemilik logika total/Order/payment.
7. **Merge PR ke `develop`:** merge perubahan backend/schema yang diperlukan sebelum UI bergantung padanya; integrasikan dua PR feature secara berurutan dan resolve hanya konflik shared files yang diketahui.
8. **Validasi akhir:** backend `npm test`, `npm run build`; root `npm run lint`, `npm run build`; browser verification alur publik/admin. Tulis hasil yang benar-benar dijalankan di masing-masing PR.
9. **Rilis:** `main` hanya melalui alur rilis tim setelah integrasi di `develop`; jangan merge langsung dari feature branch ke `main`.

## Checklist integrasi akhir

- [ ] Semua endpoint yang dipakai UI benar-benar diimplementasikan, didokumentasikan, dan tidak lagi mengembalikan placeholder.
- [ ] Swagger `/api/docs` menampilkan DTO/response dan role/CSRF sesuai perilaku aktual.
- [ ] ADMIN dan SUPERADMIN bisa mengelola Products, Categories, Promos, Locations, Profile, Dashboard, Orders; hanya SUPERADMIN mengelola admin user.
- [ ] Tidak ada navigasi/UI yang dianggap sebagai pengganti guard backend.
- [ ] Frontend memakai `apiClient`; tidak ada token JWT di localStorage dan tidak ada CSRF bypass.
- [ ] Menu → Cart → Checkout bekerja dengan product ID DB dan server-side pricing.
- [ ] Contact form hanya mengonfirmasi sukses setelah server menyimpan pesan; pesan tampil hanya pada akses admin.
- [ ] Dashboard menghitung data dari database/Orders Aqsa; tidak ada statistik hardcoded, mock, atau interpretasi pembayaran simulasi sebagai transaksi sungguhan.
- [ ] Loading, error/retry, empty, form validation, dan feedback mutation tersedia serta aksesibel.
- [ ] Test untuk modul baru ada dan dijalankan; hasil lint/build/test dilaporkan tanpa klaim yang belum diverifikasi.
- [ ] Perubahan schema/migration diperiksa Aqsa dan diterapkan hanya lewat prosedur database tim yang disetujui.

## Requirement UAS yang masih terbuka

- [ ] Tim menentukan provider, batas biaya, penyimpanan secret server-side, privasi data, batas request, dan bukti pengujian sebelum pekerjaan LLM dimulai.
- [ ] Langga dapat mengusulkan rekomendasi produk berdasarkan preferensi pelanggan; bergantung pada katalog Products. Output harus divalidasi terhadap produk aktif dan tidak mengubah harga/checkout.
- [ ] Eru dapat mengusulkan draft deskripsi Promo untuk ditinjau admin; output tidak boleh auto-publish. Hindari mengirim pesan Contact/PII ke provider.
- [ ] Setiap proposal perlu mendefinisikan input/output, endpoint server, auth/role, validasi, error provider, batas panjang/rate limit, pengujian, dan cara menunjukkan kontribusi individu.
- [ ] Jangan mengirim API key ke frontend atau menyimpan data sensitif pelanggan dalam prompt/log tanpa kebijakan yang disetujui.

## Risiko teknis dan rekomendasi

| Risiko | Dampak | Rekomendasi |
|---|---|---|
| Kontrak API menyebut endpoint lengkap yang masih placeholder | Frontend terintegrasi ke response status, bukan data bisnis | Verifikasi source + Swagger, implementasikan backend sebelum UI mengandalkan endpoint |
| Perubahan `src/App.jsx` paralel | Konflik route Langga/Eru | Masing-masing commit hanya perubahan route yang relevan; gabungkan dengan review satu per satu |
| Field JSON tidak cocok dengan Prisma | Konten hilang/response tidak dapat memenuhi layout | Inventarisasi field, putuskan kontrak, minta Aqsa review schema sebelum migration |
| ID JSON Produk bukan ID database | Cart/Checkout ditolak | Cart hanya memasukkan produk yang diterima API; jangan menyalin local ID ke payload |
| Dashboard memakai istilah revenue meski payment simulasi | Statistik menyesatkan | Definisikan status yang dihitung dan label sebagai nilai order bila belum ada transaksi nyata |
| Penghapusan produk/lokasi/promo mengganggu referensi atau konten | Riwayat tidak konsisten | Pilih soft deactivation/status bila sesuai dan pertahankan order snapshots |
| Form Contact menampilkan sukses tanpa penyimpanan | Pengguna mengira pesan terkirim | Hanya tampilkan success setelah `POST` berhasil; uji server error/retry |
| Endpoint publik POST dan CSRF | Request sah dapat ditolak atau perlindungan dibypass | Sepakati alur CSRF browser dengan Aqsa; jangan menonaktifkan guard untuk memperbaiki integrasi |
| Ownership Location berbeda antar dokumen | Perubahan saling menimpa | Konfirmasi ownership integrasi sebelum pekerjaan; README tidak diubah oleh tugas ini |
| Belum ada runner test frontend | Perubahan UI kurang cakupan otomatis | Gunakan lint/build dan browser acceptance; ajukan dependency test terpisah bila diwajibkan |

## Saran commit dokumentasi

Setelah ketiga dokumen ini direview dan memang dibuat di workspace, commit dokumentasi saja secara terpisah:

```powershell
git add docs/task-langga-tahap-ii.md docs/task-eru-tahap-ii.md docs/task-coordination-tahap-ii.md
git commit -m "docs: add tahap II task breakdown for Langga and Eru"
```

Commit/push/PR tidak dijalankan sebagai bagian dari penulisan dokumen.
