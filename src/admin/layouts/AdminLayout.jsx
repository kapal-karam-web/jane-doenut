import { Link, NavLink, Outlet } from "react-router-dom";

const adminLinks = [
  { to: "/admin", label: "Dashboard", end: true },
  { to: "/admin/orders", label: "Pesanan" },
  { to: "/admin/menu", label: "Menu" },
  { to: "/admin/promos", label: "Promo" },
  { to: "/admin/locations", label: "Lokasi" },
  { to: "/admin/users", label: "Admin User" },
  { to: "/admin/profile", label: "Profil" },
];

function AdminLayout() {
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/" aria-label="Jane Doenut, kembali ke beranda">
          <span className="admin-brand__mark" aria-hidden="true">JD</span>
          <span>Jane <strong>Doenut</strong></span>
        </Link>
        <nav className="admin-navigation" aria-label="Navigasi admin">
          {adminLinks.map((link) => (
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
        <NavLink className="admin-sidebar__exit" to="/admin/login">
          Area login
        </NavLink>
      </aside>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}

export default AdminLayout;
