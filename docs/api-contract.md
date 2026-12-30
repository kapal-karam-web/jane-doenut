# Kontrak API Tahap II

NestJS memakai prefix `/api` dan Swagger UI tersedia di `/api/docs`. Auth, checkout dan detail order customer, pengelolaan pesanan admin, serta simulasi payment tersedia. Products, categories, promos, locations, profile, contacts, dashboard, dan users di luar auth masih placeholder sesuai ownership.

## Konvensi

- `ADMIN` dapat mengelola dashboard, order, produk, promo, lokasi, dan profil usaha.
- `SUPERADMIN` memiliki hak `ADMIN` serta satu-satunya role untuk mengelola akun admin. User publik tidak dapat memilih atau menaikkan role sendiri.
- Public berarti tidak memerlukan autentikasi. Endpoint admin memakai cookie JWT `HttpOnly`; akses diambil dari role dan status akun yang dibaca backend.
- Auth admin menggunakan JWT dalam cookie `jd_admin_access` yang `HttpOnly`; token tidak dikembalikan dalam JSON atau disimpan ke `localStorage`. Cookie menggunakan `SameSite=Lax` untuk development dan `SameSite=None; Secure` untuk production lintas-origin.
- Browser mengambil signed CSRF token dari `GET /api/auth/csrf`, kemudian mengirimkannya melalui `X-CSRF-Token` dan cookie `jd_csrf` untuk setiap request yang mengubah state. CORS production harus memakai satu origin frontend yang eksplisit dan `credentials: true`.
- Logout menghapus cookie pada browser, tetapi tidak mencabut token yang sudah disalin; token stateless masih berlaku hingga kedaluwarsa. User yang dinonaktifkan atau dihapus ditolak pada request berikutnya karena role/status dimuat ulang dari database.
- Pagination koleksi menggunakan `page` (default 1) dan `pageSize` (default 20, maksimum 100); respons koleksi berbentuk `{ data: T[], page, pageSize, total }`.
- Request invalid `400`, tidak terautentikasi `401`, tidak berhak `403`, tidak ditemukan `404`, konflik state/unique `409`, dan sukses mengikuti status pada tabel.
- Nilai uang berupa string desimal 2 digit; timestamp ISO-8601. Harga/total dan status pembayaran harus dihitung/diverifikasi backend, bukan dipercaya dari client.
- Order dapat dibuat pengunjung tanpa akun. Detail order customer hanya boleh dibuka dengan access token acak yang diberikan sekali saat checkout, dikirim lewat header `X-Order-Access-Token`; database menyimpan hash token saja. Browser menyimpan token customer dalam `sessionStorage` untuk detail pesanan pada tab tersebut; admin memakai cookie JWT.
- Checkout menerima item `{ productId, quantity }` saja. Harga, ketersediaan, dan nama diambil ulang dari database; duplikat item ditolak. Cart UI Langga dapat menyimpan `{ items: [{ productId, quantity }] }` pada `sessionStorage` key `jane-doenut:cart`. Browser tidak mengirim harga atau total.
- Pembayaran adalah simulasi: `QRIS_SIMULATION`, `BANK_TRANSFER_SIMULATION`, atau `OFFLINE_COD`. Checkout membuat payment `PENDING`; metode yang dipilih tidak otomatis menjadikan payment lunas. Admin dapat mengubah status simulasi melalui endpoint khusus. Status order, pengiriman, dan payment terpisah. Tidak ada gateway/webhook uang sungguhan.

## Auth — Aqsa

| Method dan path | Request DTO | Response sukses | Status | Akses |
|---|---|---|---|---|
| `GET /api/auth/csrf` | — | `{ csrfToken }`; juga set cookie `jd_csrf` | `200` | Public; ambil sebelum request yang mengubah state |
| `POST /api/auth/login` | `{ email, password }`, header `X-CSRF-Token` | `{ user: { id, name, email, role }, expiresIn }`; JWT hanya di cookie `HttpOnly` | `200`; `400`, `401`, `403` | Public; password salah/email tidak dikenal mendapat pesan umum; akun nonaktif dengan password benar mendapat arahan menghubungi SuperAdmin; tidak menyediakan registration |
| `GET /api/auth/me` | — | `{ user: { id, name, email, role } }` | `200`; `401` | Cookie JWT valid, user aktif |
| `POST /api/auth/logout` | Header `X-CSRF-Token` | Tidak ada body; menghapus cookie auth dan CSRF | `204`; `401`, `403` | Cookie JWT valid; clear-cookie bukan token revocation |

Auth endpoints dan RBAC sudah diimplementasikan. `POST /api/auth/register` tidak tersedia. User API yang tercantum di bagian Users masih kontrak awal; endpoint status `GET /api/users` yang ada hanya mengembalikan placeholder dan diproteksi untuk `SUPERADMIN`. Provisioning `SUPERADMIN` pertama dilakukan manual oleh operator dengan script `npm run admin:provision`; tidak ada pembuatan akun otomatis saat server start.

## Products dan categories — Langga

| Method dan path | Request DTO | Response sukses | Status | Akses |
|---|---|---|---|---|
| `GET /api/products?q=&categoryId=&page=&pageSize=` | Query pencarian/filter/pagination | `{ data: [{ id, name, slug, description, price, imageUrl, isAvailable, category }], page, pageSize, total }` | `200` | Public |
| `GET /api/products/:id` | — | `{ id, name, slug, description, price, imageUrl, isAvailable, category }` | `200`; `404` | Public |
| `POST /api/products` | `{ name, slug, description?, price, imageUrl?, categoryId, isAvailable? }` | `{ id, ...fields }` | `201`; `400`, `401`, `403`, `409` | `ADMIN`/`SUPERADMIN` |
| `PATCH /api/products/:id` | Partial product DTO | `{ id, ...fields }` | `200`; `400`, `401`, `403`, `404`, `409` | `ADMIN`/`SUPERADMIN` |
| `DELETE /api/products/:id` | — | `204` | `204`; `401`, `403`, `404`, `409` | `ADMIN`/`SUPERADMIN`; prefer deactivation when historical order references exist |
| `GET /api/categories` | Query pagination opsional | `{ data: [{ id, name, slug, description }], page, pageSize, total }` | `200` | Public |
| `POST /api/categories` | `{ name, slug, description? }` | `{ id, name, slug, description }` | `201`; `400`, `401`, `403`, `409` | `ADMIN`/`SUPERADMIN` |
| `PATCH /api/categories/:id` | Partial category DTO | `{ id, name, slug, description, isActive }` | `200`; `400`, `401`, `403`, `404`, `409` | `ADMIN`/`SUPERADMIN` |

## Orders — Aqsa (customer cart integration — Langga)

| Method dan path | Request DTO | Response sukses | Status | Akses |
|---|---|---|---|---|
| `POST /api/orders` | `{ customerName, customerEmail?, customerPhone, deliveryAddress?, notes?, paymentMethod, items: [{ productId, quantity }] }`; header `X-CSRF-Token` | `{ id, orderNumber, accessToken, status, shippingStatus, subtotal, total, items, payment, createdAt }` | `201`; `400`, `403`, `409` | Public + CSRF; transaksi membuat order, item snapshot, payment `PENDING`, dan initial history atomik |
| `GET /api/orders?page=&pageSize=&status=&shippingStatus=` | Query pagination dan filter status optional | `{ data: [OrderSummary], page, pageSize, total }` | `200`; `400`, `401`, `403` | `ADMIN`/`SUPERADMIN` |
| `GET /api/orders/:id` | Header `X-Order-Access-Token` untuk customer | Detail dengan item, status history, dan ringkasan payment | `200`; `401`, `404` | Admin cookie JWT atau customer access token valid; token customer invalid dan order tidak ditemukan sama-sama `404` |
| `PATCH /api/orders/:id/status` | `{ status?, shippingStatus?, note? }`; header `X-CSRF-Token` | Detail order terbaru dengan history | `200`; `400`, `401`, `403`, `404`, `409` | `ADMIN`/`SUPERADMIN`; transisi status divalidasi, history order dicatat. Cancel order juga harus membatalkan shipping |

DTO checkout membatasi 1–50 item unik dan quantity 1–99. Status order: `PENDING`, `CONFIRMED`, `PREPARING`, `READY`, `COMPLETED`, `CANCELLED`. Status pengiriman: `PENDING`, `PREPARING`, `READY`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`. `OrderDetail` tidak mengembalikan access-token hash.

## Payments — Aqsa

| Method dan path | Request DTO | Response sukses | Status | Akses |
|---|---|---|---|---|
| `GET /api/payments/:id` | — | `{ id, orderId, method, status, amount, paidAt }` | `200`; `401`, `403`, `404` | `ADMIN`/`SUPERADMIN` |
| `PATCH /api/payments/:id/status` | `{ status }`; header `X-CSRF-Token` | Updated payment simulation | `200`; `400`, `401`, `403`, `404`, `409` | `ADMIN`/`SUPERADMIN`; eksplisit untuk simulasi, bukan bukti transaksi uang |

`POST /api/orders` membuat satu record payment secara atomik bersama order. Payment status: `PENDING`, `PAID`, `FAILED`, `CANCELLED`, `REFUNDED`. Tidak ada endpoint publik untuk menandai pembayaran lunas.

## Promos — Eru

| Method dan path | Request DTO | Response sukses | Status | Akses |
|---|---|---|---|---|
| `GET /api/promos?page=&pageSize=` | Query pagination | `{ data: [Promo], page, pageSize, total }` | `200` | Public; hanya promo aktif dan dalam periode |
| `GET /api/promos/:id` | — | `Promo` | `200`; `404` | Public; hanya promo aktif |
| `POST /api/promos` | `{ title, slug, description?, imageUrl?, discountAmount?, discountPercent?, startsAt?, endsAt? }` | `Promo` | `201`; `400`, `401`, `403`, `409` | `ADMIN`/`SUPERADMIN` |
| `PATCH /api/promos/:id` | Partial promo DTO termasuk `status` | `Promo` | `200`; `400`, `401`, `403`, `404`, `409` | `ADMIN`/`SUPERADMIN` |
| `DELETE /api/promos/:id` | — | `204` | `204`; `401`, `403`, `404` | `ADMIN`/`SUPERADMIN` |

## Locations — Eru

| Method dan path | Request DTO | Response sukses | Status | Akses |
|---|---|---|---|---|
| `GET /api/locations?page=&pageSize=` | Query pagination | `{ data: [Location], page, pageSize, total }` | `200` | Public; hanya lokasi aktif |
| `GET /api/locations/:id` | — | `Location` | `200`; `404` | Public; hanya lokasi aktif |
| `POST /api/locations` | `{ name, address, phone?, openingHours?, latitude?, longitude? }` | `Location` | `201`; `400`, `401`, `403` | `ADMIN`/`SUPERADMIN` |
| `PATCH /api/locations/:id` | Partial location DTO termasuk `isActive` | `Location` | `200`; `400`, `401`, `403`, `404` | `ADMIN`/`SUPERADMIN` |
| `DELETE /api/locations/:id` | — | `204` | `204`; `401`, `403`, `404` | `ADMIN`/`SUPERADMIN`; prefer deactivation |

## Profile dan contacts — Eru

| Method dan path | Request DTO | Response sukses | Status | Akses |
|---|---|---|---|---|
| `GET /api/profile` | — | `{ businessName, tagline, description, heroTitle, heroDescription, heroImageUrl, heroImageAlt, featuredProductIds }` | `200`; `404` | Public |
| `PUT /api/profile` | Profile DTO | Updated profile | `200`; `400`, `401`, `403` | `ADMIN`/`SUPERADMIN` |
| `POST /api/contacts` | `{ name, email, phone?, subject?, message }` | `{ id, createdAt }` | `201`; `400` | Public |
| `GET /api/contacts?page=&pageSize=&isRead=` | Query filter/pagination | `{ data: [ContactMessage], page, pageSize, total }` | `200`; `401`, `403` | `ADMIN`/`SUPERADMIN` |
| `PATCH /api/contacts/:id` | `{ isRead }` | Updated contact message | `200`; `400`, `401`, `403`, `404` | `ADMIN`/`SUPERADMIN` |

## Dashboard — Eru

| Method dan path | Request DTO | Response sukses | Status | Akses |
|---|---|---|---|---|
| `GET /api/dashboard/summary?from=&to=` | Optional date range | `{ orders: { total, pending }, revenue: { total, currency }, products: { active }, promos: { active } }` | `200`; `400`, `401`, `403` | `ADMIN`/`SUPERADMIN`; semua nilai berasal dari query database, tidak ada angka mock |

## Users — Aqsa

| Method dan path | Request DTO | Response sukses | Status | Akses |
|---|---|---|---|---|
| `GET /api/users?page=&pageSize=&q=&role=&isActive=` | Query pencarian, role/status, dan pagination | `{ data: [{ id, name, email, role, isActive, createdAt, updatedAt }], page, pageSize, total }` | `200`; `400`, `401`, `403` | `SUPERADMIN` |
| `GET /api/users/:id` | — | Admin user tanpa password hash | `200`; `401`, `403`, `404` | `SUPERADMIN` |
| `POST /api/users` | `{ name, email, password }`; header `X-CSRF-Token` | Admin user (`role: "ADMIN"`) | `201`; `400`, `401`, `403`, `409` | `SUPERADMIN`; role selalu dibuat sebagai `ADMIN` |
| `PATCH /api/users/:id` | `{ name?, email?, password?, role?, isActive? }`; header `X-CSRF-Token` | Admin user tanpa password hash | `200`; `400`, `401`, `403`, `404`, `409` | `SUPERADMIN`; perubahan sendiri dan eskalasi SuperAdmin tidak dapat mencabut proteksi akun terakhir |
| `PATCH /api/users/:id/status` | `{ isActive }`; header `X-CSRF-Token` | Admin user terbaru | `200`; `400`, `401`, `403`, `404`, `409` | `SUPERADMIN` |
| `DELETE /api/users/:id` | Header `X-CSRF-Token` | Tidak ada body | `204`; `401`, `403`, `404`, `409` | `SUPERADMIN`; soft deactivation agar riwayat order/audit tetap aman |

