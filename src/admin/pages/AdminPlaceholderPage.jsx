function AdminPlaceholderPage({ title, description, owner }) {
  return (
    <section className="admin-placeholder" aria-labelledby="admin-placeholder-title">
      <header className="admin-placeholder__header">
        <div>
          <p className="eyebrow">Jane Doenut · Admin</p>
          <h1 id="admin-placeholder-title">{title}</h1>
          <p>{description}</p>
        </div>
      </header>
      <div className="admin-placeholder__notice" role="status">
        <strong>Dalam pengembangan</strong>
        <p>Halaman ini belum mengambil atau menampilkan data dari database.</p>
        <p>Penanggung jawab: {owner}</p>
      </div>
      <p className="admin-placeholder__security">
        Autentikasi dan pembatasan akses Admin/SuperAdmin sudah diterapkan. Statistik dashboard akan tersedia setelah integrasi API selesai.
      </p>
    </section>
  );
}

export default AdminPlaceholderPage;
