# Kontrak Awal API Tahap II

NestJS memakai prefix `/api` dan Swagger UI tersedia di `/api/docs`. Health check, autentikasi di bawah, dan endpoint status yang dilindungi untuk dashboard/orders/users/contacts tersedia. Fitur bisnis lain pada tabel masih kontrak untuk implementasi berikutnya dan bukan klaim bahwa CRUD sudah berfungsi.

## Konvensi

- `ADMIN` dapat mengelola dashboard, order, produk, promo, lokasi, dan profil usaha.
- `SUPERADMIN` memiliki hak `ADMIN` serta satu-satunya role untuk mengelola akun admin. User publik tidak dapat memilih atau menaikkan role sendiri.
- Public berarti tidak memerlukan autentikasi. Endpoint admin memakai cookie JWT `HttpOnly`; akses diambil dari role dan status akun yang dibaca backend.
- Auth admin menggunakan JWT dalam cookie `jd_admin_access` yang `HttpOnly`; token tidak dikembalikan dalam JSON atau disimpan ke `localStorage`. Cookie menggunakan `SameSite=Lax` untuk development dan `SameSite=None; Secure` untuk production lintas-origin.
- Browser mengambil signed CSRF token dari `GET /api/auth/csrf`, kemudian mengirimkannya melalui `X-CSRF-Token` dan cookie `jd_csrf` untuk setiap request yang mengubah state. CORS production harus memakai satu origin frontend yang eksplisit dan `credentials: true`.
- Logout menghapus cookie pada browser, tetapi tidak mencabut token yang sudah disalin; token stateless masih berlaku hingga kedaluwarsa. User yang dinonaktifkan atau dihapus ditolak pada request berikutnya karena role/status dimuat ulang dari database.
- Pagination koleksi menggunakan `page` (default 1) dan `pageSize` (default 20, maksimum 100); respons koleksi berbentuk `{ data: T[], page, pageSize, total }`.
- Request invalid `400`, tidak terautentikasi `401`, tidak berhak `403`, tidak ditemukan `404`, konflik unique/state `409`, dan sukses mengikuti status pada tabel. Validasi body/query dan response error detail menjadi tanggung jawab implementasi modul.
- Nilai uang berupa string desimal 2 digit; timestamp ISO-8601. Harga/total dan status pembayaran harus dihitung/diverifikasi backend, bukan dipercaya dari client.
- Order dapat dibuat pengunjung tanpa akun. Detail order customer hanya boleh dibuka dengan access token acak yang diberikan saat pembuatan order, dikirim lewat header `X-Order-Access-Token`; simpan hash token, bukan token mentah. Admin memakai cookie JWT.
- Pembayaran adalah simulasi: `QRIS_SIMULATION`, `BANK_TRANSFER_SIMULATION`, atau `OFFLINE_COD`. Membuat payment selalu `PENDING`; metode yang dipilih tidak otomatis menjadikan payment lunas. Status order terpisah dari status payment. Tidak ada gateway/webhook uang sungguhan.

## Auth — Aqsa

| Method dan path | Request DTO | Response sukses | Status | Akses |
|---|---|---|---|---|
| `GET /api/auth/csrf` | — | `{ csrfToken }`; juga set cookie `jd_csrf` | `200` | Public; ambil sebelum request yang mengubah state |
| `POST /api/auth/login` | `{ email, password }`, header `X-CSRF-Token` | `{ user: { id, name, email, role }, expiresIn }`; JWT hanya di cookie `HttpOnly` | `200`; `400`, `401`, `403` | Public; tidak menyediakan registration |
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
| `POST /api/orders` | `{ customerName, customerEmail?, customerPhone, deliveryAddress?, notes?, items: [{ productId, quantity }] }` | `{ id, orderNumber, accessToken, status, subtotal, total, items, createdAt }` | `201`; `400`, `404`, `409` | Public; server membaca ulang harga/ketersediaan dan menghitung total. Return access token hanya saat dibuat. |
| `GET /api/orders?page=&pageSize=&status=` | Query filter/pagination | `{ data: [OrderSummary], page, pageSize, total }` | `200`; `401`, `403` | `ADMIN`/`SUPERADMIN` |
| `GET /api/orders/:id` | Header `X-Order-Access-Token` untuk customer | `OrderDetail` dengan item, status history, dan ringkasan payment | `200`; `401`, `403`, `404` | Admin cookie JWT atau customer access token valid |
| `PATCH /api/orders/:id/status` | `{ status, note? }` | `{ id, status, statusHistory }` | `200`; `400`, `401`, `403`, `404`, `409` | `ADMIN`/`SUPERADMIN`; catat history dan validasi transisi status |

`OrderDetail` tidak mengembalikan access-token hash. Status pesanan yang direncanakan: `PENDING`, `CONFIRMED`, `PREPARING`, `READY`, `COMPLETED`, `CANCELLED`.

## Payments — Aqsa

| Method dan path | Request DTO | Response sukses | Status | Akses |
|---|---|---|---|---|
| `POST /api/payments` | `{ orderId, method: "QRIS_SIMULATION" \| "BANK_TRANSFER_SIMULATION" \| "OFFLINE_COD" }` | `{ id, orderId, method, status: "PENDING", amount, createdAt }` | `201`; `400`, `401`, `404`, `409` | Public dengan order access token pada header `X-Order-Access-Token` |
| `GET /api/payments/:id` | Header `X-Order-Access-Token` untuk customer | `{ id, orderId, method, status, amount, paidAt }` | `200`; `401`, `403`, `404` | Admin cookie JWT atau customer access token valid |

Payment status terencana: `PENDING`, `PAID`, `FAILED`, `CANCELLED`, `REFUNDED`. Perubahan status manual adalah simulasi internal, tidak menghubungi payment provider.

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
| `GET /api/users?page=&pageSize=` | Query pagination | `{ data: [{ id, name, email, role, isActive, createdAt }], page, pageSize, total }` | `200`; `401`, `403` | `SUPERADMIN` |
| `GET /api/users/:id` | — | Admin user tanpa password hash | `200`; `401`, `403`, `404` | `SUPERADMIN` |
| `POST /api/users` | `{ name, email, password }` | Admin user (`role: "ADMIN"`) | `201`; `400`, `401`, `403`, `409` | `SUPERADMIN`; tidak menerima role dari client |
| `PATCH /api/users/:id` | `{ name?, email?, password?, isActive? }` | Admin user tanpa password hash | `200`; `400`, `401`, `403`, `404`, `409` | `SUPERADMIN`; role tidak dapat dinaikkan melalui DTO ini |
| `DELETE /api/users/:id` | — | `204` | `204`; `401`, `403`, `404`, `409` | `SUPERADMIN`; cegah penghapusan akun superadmin terakhir |

