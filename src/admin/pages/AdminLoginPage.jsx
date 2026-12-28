import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import useAuth from "../auth/useAuth";

function AdminLoginPage() {
  const { user, isLoading, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) {
      navigate("/admin", { replace: true });
    }
  }, [navigate, user]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await login({ email, password });
      const requestedPath = location.state?.from?.pathname;
      const safePath = requestedPath?.startsWith("/admin") && requestedPath !== "/admin/login"
        ? requestedPath
        : "/admin";
      navigate(safePath, { replace: true });
    } catch (loginError) {
      setError(loginError.message || "Login gagal. Periksa kembali kredensial.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="admin-login">
      <section className="admin-login__card" aria-labelledby="admin-login-title">
        <p className="eyebrow">Jane Doenut · Admin</p>
        <h1 id="admin-login-title">Login Admin</h1>
        <p>Masuk menggunakan akun admin yang telah diberikan oleh SuperAdmin.</p>
        <form className="admin-login__form" onSubmit={handleSubmit}>
          <label htmlFor="admin-email">Email</label>
          <input
            autoComplete="username"
            autoFocus
            id="admin-email"
            maxLength={254}
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
          <label htmlFor="admin-password">Password</label>
          <input
            autoComplete="current-password"
            id="admin-password"
            maxLength={256}
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
          {error && <p className="admin-login__error" role="alert">{error}</p>}
          <button
            className="button button--primary"
            disabled={isLoading || isSubmitting}
            type="submit"
          >
            {isSubmitting ? "Memeriksa..." : "Masuk"}
          </button>
        </form>
        <Link to="/">Kembali ke website</Link>
      </section>
    </main>
  );
}

export default AdminLoginPage;
