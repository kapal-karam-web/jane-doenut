import { createBrowserRouter, RouterProvider } from "react-router-dom";

import MainLayout from "./components/layout/MainLayout";
import AboutPage from "./pages/AboutPage";
import ContactPage from "./pages/ContactPage";
import HomePage from "./pages/HomePage";
import LocationPage from "./pages/LocationPage";
import MenuPage from "./pages/MenuPage";
import NotFoundPage from "./pages/NotFoundPage";
import PromoDetailPage from "./pages/PromoDetailPage";
import PromoPage from "./pages/PromoPage";
import AdminLayout from "./admin/layouts/AdminLayout";
import AdminLoginPage from "./admin/pages/AdminLoginPage";
import AdminPlaceholderPage from "./admin/pages/AdminPlaceholderPage";
import { AdminAuthProvider } from "./admin/auth/AuthContext";
import ProtectedAdminRoute from "./admin/auth/ProtectedAdminRoute";
import OrderPlaceholderPage from "./order/pages/OrderPlaceholderPage";

const router = createBrowserRouter([
  {
    path: "/",
    element: <MainLayout />,
    errorElement: <NotFoundPage />,
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: "menu",
        element: <MenuPage />,
      },
      {
        path: "promo",
        element: <PromoPage />,
      },
      {
        path: "promo/:slug",
        element: <PromoDetailPage />,
      },
      {
        path: "about",
        element: <AboutPage />,
      },
      {
        path: "location",
        element: <LocationPage />,
      },
      {
        path: "contact",
        element: <ContactPage />,
      },
      {
        path: "order",
        element: (
          <OrderPlaceholderPage
            title="Mulai Pesanan"
            description="Pilih produk untuk memulai alur pemesanan."
            owner="Aqsa"
            links={[{ to: "/menu", label: "Lihat menu" }, { to: "/cart", label: "Keranjang" }]}
          />
        ),
      },
      {
        path: "cart",
        element: (
          <OrderPlaceholderPage
            title="Keranjang"
            description="Pengelolaan produk dan jumlah dalam keranjang akan dikerjakan pada tahap berikutnya."
            owner="Langga"
            links={[
              { to: "/menu", label: "Kembali ke menu" },
              { to: "/checkout", label: "Lanjut ke checkout" },
            ]}
          />
        ),
      },
      {
        path: "checkout",
        element: (
          <OrderPlaceholderPage
            title="Checkout"
            description="Formulir pembeli, pilihan simulasi pembayaran, dan validasi total akan disiapkan di sini."
            owner="Aqsa"
            links={[{ to: "/cart", label: "Kembali ke keranjang" }]}
          />
        ),
      },
      {
        path: "orders/:id",
        element: (
          <OrderPlaceholderPage
            title="Detail Pesanan"
            description="Detail pesanan akan tersedia setelah API order diimplementasikan."
            owner="Aqsa"
            links={[{ to: "/menu", label: "Kembali ke menu" }]}
          />
        ),
      },
    ],
  },
  {
    path: "/admin",
    element: <AdminAuthProvider />,
    children: [
      {
        path: "login",
        element: <AdminLoginPage />,
      },
      {
        element: (
          <ProtectedAdminRoute>
            <AdminLayout />
          </ProtectedAdminRoute>
        ),
        children: [
          {
            index: true,
            element: (
              <AdminPlaceholderPage
                title="Dashboard"
                description="Ringkasan usaha akan menampilkan data nyata setelah backend tersedia."
                owner="Eru"
              />
            ),
          },
          {
            path: "orders",
            element: (
              <AdminPlaceholderPage
                title="Pesanan"
                description="Daftar dan filter pesanan belum terhubung ke database."
                owner="Aqsa"
              />
            ),
          },
          {
            path: "orders/:id",
            element: (
              <AdminPlaceholderPage
                title="Detail Pesanan"
                description="Rincian dan perubahan status pesanan belum diimplementasikan."
                owner="Aqsa"
              />
            ),
          },
          {
            path: "menu",
            element: (
              <AdminPlaceholderPage
                title="Kelola Menu"
                description="Pengelolaan produk dan kategori disiapkan untuk integrasi berikutnya."
                owner="Langga"
              />
            ),
          },
          {
            path: "promos",
            element: (
              <AdminPlaceholderPage
                title="Kelola Promo"
                description="Pengelolaan promo belum terhubung ke backend."
                owner="Eru"
              />
            ),
          },
          {
            path: "locations",
            element: (
              <AdminPlaceholderPage
                title="Kelola Lokasi"
                description="Pengelolaan outlet belum terhubung ke backend."
                owner="Eru"
              />
            ),
          },
          {
            path: "users",
            element: (
              <ProtectedAdminRoute requiredRole="SUPERADMIN">
                <AdminPlaceholderPage
                  title="Admin User"
                  description="Pengelolaan akun admin hanya untuk SuperAdmin."
                  owner="Aqsa"
                />
              </ProtectedAdminRoute>
            ),
          },
          {
            path: "profile",
            element: (
              <AdminPlaceholderPage
                title="Profil Usaha"
                description="Pengaturan konten profil belum terhubung ke backend."
                owner="Eru"
              />
            ),
          },
        ],
      },
    ],
  },
]);

function App() {
  return <RouterProvider router={router} />;
}

export default App;