import { Link, NavLink, Outlet } from "react-router-dom";
import { useState } from "react";

import useAuth from "../auth/useAuth";

const adminLinks = [
  { to: "/admin", label: "Dashboard", end: true },
  { to: "/admin/orders", label: "Pesanan" },
  { to: "/admin/menu", label: "Menu" },
  { to: "/admin/promos", label: "Promo" },
  { to: "/admin/locations", label: "Lokasi" },
  { to: "/admin/profile", label: "Profil" },
];

function AdminLayout() {
  const { user, logout } = useAuth();
  const [logoutError, setLogoutError] = useState("");

  async function handleLogout() {
    setLogoutError("");
    try {
      await logout();
    } catch (error) {
      setLogoutError(error.message || "Logout gagal. Coba kembali.");
    }
  }

  const visibleLinks = user?.role === "SUPERADMIN"
    ? [...adminLinks, { to: "/admin/users", label: "Admin User" }]
    : adminLinks;

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/" aria-label="Jane Doenut, kembali ke beranda">
          <span className="admin-brand__mark" aria-hidden="true">JD</span>
          <span>Jane <strong>Doenut</strong></span>
        </Link>
        <nav className="admin-navigation" aria-label="Navigasi admin">
          {visibleLinks.map((link) => (
            <NavLink
              className={({ isActive }) => `admin-navigation__link${isActive ? " is-active" : ""}`}
              end={link.end}
              key={link.to}
              to={link.to}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="admin-sidebar__account">
          <span>{user?.name}</span>
          <button className="admin-sidebar__exit" onClick={handleLogout} type="button">
            Keluar
          </button>
          {logoutError && <p className="admin-login__error" role="alert">{logoutError}</p>}
        </div>
      </aside>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}

export default AdminLayout;
