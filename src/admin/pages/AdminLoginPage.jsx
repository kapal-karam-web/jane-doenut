import { Link } from "react-router-dom";

function AdminLoginPage() {
  return (
    <main className="admin-login">
      <section className="admin-login__card" aria-labelledby="admin-login-title">
        <p className="eyebrow">Jane Doenut · Admin</p>
        <h1 id="admin-login-title">Login Admin</h1>
        <p>Autentikasi JWT belum diimplementasikan. Halaman ini hanya placeholder.</p>
        <p className="foundation-placeholder__status">Dalam pengembangan</p>
        <p className="foundation-placeholder__owner">Penanggung jawab: Aqsa</p>
        <Link className="button button--primary" to="/">
          Kembali ke website
        </Link>
      </section>
    </main>
  );
}

export default AdminLoginPage;
