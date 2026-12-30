import { useEffect, useState } from "react";

import useAuth from "../auth/useAuth";
import apiClient from "../../services/apiClient";

function emptyForm() {
  return { name: "", email: "", password: "", role: "ADMIN", isActive: true };
}

function AdminUsersPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loadResult, setLoadResult] = useState({ key: "", data: null, error: "" });
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  const requestKey = `${page}:${query}:${role}:${status}:${refresh}`;
  const isLoading = loadResult.key !== requestKey;
  const result = isLoading ? null : loadResult.data;

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (query.trim()) params.set("q", query.trim());
    if (role) params.set("role", role);
    if (status) params.set("isActive", status);

    apiClient(`users?${params}`)
      .then((response) => {
        if (active) setLoadResult({ key: requestKey, data: response, error: "" });
      })
      .catch((error) => {
        if (active) {
          setLoadResult({
            key: requestKey,
            data: null,
            error: error.message || "Daftar admin tidak dapat dimuat.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [page, query, role, status, refresh, requestKey]);

  function openCreate() {
    setForm(emptyForm());
    setActionError("");
    setSuccess("");
    setModal({ type: "create" });
  }

  function openEdit(account) {
    setForm({
      name: account.name,
      email: account.email,
      password: "",
      role: account.role,
      isActive: account.isActive,
    });
    setActionError("");
    setSuccess("");
    setModal({ type: "edit", account });
  }

  function closeModal() {
    if (!saving) setModal(null);
  }

  async function submitForm(event) {
    event.preventDefault();
    setSaving(true);
    setActionError("");
    setSuccess("");

    try {
      if (modal.type === "create") {
        await apiClient("users", {
          method: "POST",
          body: { name: form.name, email: form.email, password: form.password },
        });
        setSuccess("Akun admin berhasil ditambahkan.");
      } else {
        const body = { name: form.name, email: form.email, role: form.role, isActive: form.isActive };
        if (form.password) body.password = form.password;
        await apiClient(`users/${encodeURIComponent(modal.account.id)}`, {
          method: "PATCH",
          body,
        });
        setSuccess("Akun admin berhasil diperbarui.");
      }
      setModal(null);
      setRefresh((value) => value + 1);
    } catch (error) {
      setActionError(error.message || "Perubahan akun gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeactivate() {
    setSaving(true);
    setActionError("");
    try {
      await apiClient(`users/${encodeURIComponent(modal.account.id)}`, { method: "DELETE" });
      setSuccess("Akun admin berhasil dinonaktifkan.");
      setModal(null);
      setRefresh((value) => value + 1);
    } catch (error) {
      setActionError(error.message || "Akun tidak dapat dinonaktifkan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="admin-users" aria-labelledby="admin-users-title">
      <header className="admin-users__header">
        <div>
          <p className="eyebrow">Admin · SuperAdmin</p>
          <h1 id="admin-users-title">Admin User</h1>
          <p>Kelola akun admin yang tersimpan di database.</p>
        </div>
        <button className="button" onClick={openCreate} type="button">Tambah Admin</button>
      </header>

      {success && <p className="order-message order-message--success" role="status">{success}</p>}

      <div className="admin-users__filters">
        <label>
          Cari nama atau email
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setPage(1);
              setQuery(event.target.value);
            }}
            placeholder="Nama atau email"
          />
        </label>
        <label>
          Role
          <select value={role} onChange={(event) => { setPage(1); setRole(event.target.value); }}>
            <option value="">Semua</option>
            <option value="ADMIN">ADMIN</option>
            <option value="SUPERADMIN">SUPERADMIN</option>
          </select>
        </label>
        <label>
          Status
          <select value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}>
            <option value="">Semua</option>
            <option value="true">Aktif</option>
            <option value="false">Nonaktif</option>
          </select>
        </label>
      </div>

      {isLoading && <p role="status">Memuat daftar akun...</p>}
      {!isLoading && loadResult.error && <p className="order-message order-message--error" role="alert">{loadResult.error}</p>}
      {!isLoading && !loadResult.error && result?.data.length === 0 && (
        <div className="order-empty" role="status">
          <h2>Belum ada akun yang cocok</h2>
          <p>Tambahkan akun admin atau ubah pencarian dan filter.</p>
        </div>
      )}
      {!isLoading && !loadResult.error && result?.data.length > 0 && (
        <>
          <div className="admin-users__table-wrap">
            <table className="admin-users__table">
              <thead>
                <tr>
                  <th scope="col">Nama</th>
                  <th scope="col">Email</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((account) => {
                  const isCurrentUser = account.id === user?.id;

                  return (
                    <tr key={account.id}>
                      <td>{account.name}</td>
                      <td>{account.email}</td>
                      <td>{account.role}</td>
                      <td><span className={`admin-users__status ${account.isActive ? "is-active" : "is-inactive"}`}>{account.isActive ? "Aktif" : "Nonaktif"}</span></td>
                      <td className="admin-users__actions">
                        <button className="button button--secondary" onClick={() => openEdit(account)} type="button">Edit</button>
                        {account.isActive && !isCurrentUser && (
                          <button
                            className="button button--danger"
                            onClick={() => { setActionError(""); setModal({ type: "deactivate", account }); }}
                            type="button"
                          >
                            Nonaktifkan
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <nav className="admin-users__pagination" aria-label="Halaman daftar akun">
            <button className="button button--secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} type="button">Sebelumnya</button>
            <span>Halaman {result.page} · {result.total} akun</span>
            <button className="button button--secondary" disabled={page * result.pageSize >= result.total} onClick={() => setPage((value) => value + 1)} type="button">Berikutnya</button>
          </nav>
        </>
      )}

      {modal && (
        <div className="admin-users__backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}>
          <section className="admin-users__modal" role="dialog" aria-modal="true" aria-labelledby="admin-users-modal-title">
            {modal.type === "deactivate" ? (
              <>
                <h2 id="admin-users-modal-title">Nonaktifkan akun?</h2>
                <p>{modal.account.name} tidak akan bisa login atau memakai sesi lama.</p>
                {actionError && <p className="order-message order-message--error" role="alert">{actionError}</p>}
                <div className="admin-users__modal-actions">
                  <button className="button button--secondary" disabled={saving} onClick={closeModal} type="button">Batal</button>
                  <button className="button button--danger" disabled={saving} onClick={confirmDeactivate} type="button">{saving ? "Memproses..." : "Nonaktifkan"}</button>
                </div>
              </>
            ) : (
              <>
                <h2 id="admin-users-modal-title">{modal.type === "create" ? "Tambah Admin" : "Edit Admin"}</h2>
                {actionError && <p className="order-message order-message--error" role="alert">{actionError}</p>}
                <form className="admin-users__form" onSubmit={submitForm}>
                  <label>Nama<input required minLength={2} maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
                  <label>Email<input required type="email" maxLength={254} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
                  <label>
                    {modal.type === "create" ? "Password awal" : "Password baru (opsional)"}
                    <input
                      aria-describedby="admin-user-password-help"
                      required={modal.type === "create"}
                      type="password"
                      minLength={modal.type === "create" ? 12 : undefined}
                      maxLength={128}
                      autoComplete="new-password"
                      value={form.password}
                      onChange={(event) => setForm({ ...form, password: event.target.value })}
                    />
                    <small id="admin-user-password-help">
                      Minimal 12 karakter, gunakan huruf besar dan kecil, angka, serta simbol.
                    </small>
                  </label>
                  {modal.type === "edit" && modal.account.id !== user?.id && (
                    <div className="admin-users__form-row">
                      <label>Role
                        <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
                          <option value="ADMIN">ADMIN</option>
                          <option value="SUPERADMIN">SUPERADMIN</option>
                        </select>
                      </label>
                      <label>Status
                        <select value={String(form.isActive)} onChange={(event) => setForm({ ...form, isActive: event.target.value === "true" })}>
                          <option value="true">Aktif</option>
                          <option value="false">Nonaktif</option>
                        </select>
                      </label>
                    </div>
                  )}
                  <div className="admin-users__modal-actions">
                    <button className="button button--secondary" disabled={saving} onClick={closeModal} type="button">Batal</button>
                    <button className="button" disabled={saving} type="submit">{saving ? "Menyimpan..." : "Simpan"}</button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  );
}

export default AdminUsersPage;
