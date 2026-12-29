import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import apiClient from "../../services/apiClient";

const orderStatuses = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "COMPLETED",
  "CANCELLED",
];
const shippingStatuses = [
  "PENDING",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
];
const currency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
});

function AdminOrdersPage() {
  const [status, setStatus] = useState("");
  const [shippingStatus, setShippingStatus] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loadResult, setLoadResult] = useState({ key: "", data: null, error: "" });
  const requestKey = `${page}:${status}:${shippingStatus}:${refresh}`;
  const isLoading = loadResult.key !== requestKey;
  const result = isLoading ? null : loadResult.data;
  const errorMessage = isLoading ? "" : loadResult.error;

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (status) params.set("status", status);
    if (shippingStatus) params.set("shippingStatus", shippingStatus);

    apiClient(`orders?${params}`)
      .then((response) => {
        if (active) setLoadResult({ key: requestKey, data: response, error: "" });
      })
      .catch((error) => {
        if (active) {
          setLoadResult({
            key: requestKey,
            data: null,
            error: error.message || "Daftar pesanan tidak dapat dimuat.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [page, status, shippingStatus, refresh, requestKey]);

  function handleFilterChange(setFilter) {
    return (event) => {
      setPage(1);
      setFilter(event.target.value);
    };
  }

  return (
    <section className="admin-orders" aria-labelledby="admin-orders-title">
      <header className="admin-orders__header">
        <div>
          <p className="eyebrow">Admin · Aqsa</p>
          <h1 id="admin-orders-title">Pesanan</h1>
          <p>Data pesanan dari backend. Pembayaran tercatat sebagai simulasi.</p>
        </div>
        <button className="button button--secondary" onClick={() => setRefresh((value) => value + 1)} type="button">
          Muat ulang
        </button>
      </header>

      <div className="admin-orders__filters">
        <label>
          Status pesanan
          <select aria-label="Filter status pesanan" onChange={handleFilterChange(setStatus)} value={status}>
            <option value="">Semua</option>
            {orderStatuses.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label>
          Status pengiriman
          <select aria-label="Filter status pengiriman" onChange={handleFilterChange(setShippingStatus)} value={shippingStatus}>
            <option value="">Semua</option>
            {shippingStatuses.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
      </div>

      {isLoading && <p role="status">Memuat daftar pesanan...</p>}
      {errorMessage && <p className="order-message order-message--error" role="alert">{errorMessage}</p>}
      {!isLoading && !errorMessage && result?.data.length === 0 && (
        <div className="order-empty" role="status">
          <h2>Belum ada pesanan</h2>
          <p>Pesanan yang dibuat pelanggan akan tampil di sini.</p>
        </div>
      )}
      {!isLoading && !errorMessage && result?.data.length > 0 && (
        <>
          <div className="admin-orders__table-wrap">
            <table className="admin-orders__table">
              <thead>
                <tr>
                  <th scope="col">Nomor</th>
                  <th scope="col">Pelanggan</th>
                  <th scope="col">Pesanan</th>
                  <th scope="col">Pengiriman</th>
                  <th scope="col">Pembayaran</th>
                  <th scope="col">Total</th>
                  <th scope="col"><span className="sr-only">Detail</span></th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((order) => (
                  <tr key={order.id}>
                    <td>{order.orderNumber}</td>
                    <td>{order.customerName}<br />{order.customerPhone}</td>
                    <td>{order.status}</td>
                    <td>{order.shippingStatus}</td>
                    <td>{order.payment?.status || "-"}</td>
                    <td>{currency.format(Number(order.total))}</td>
                    <td><Link to={`/admin/orders/${encodeURIComponent(order.id)}`}>Buka</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav className="admin-orders__pagination" aria-label="Halaman daftar pesanan">
            <button className="button button--secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} type="button">
              Sebelumnya
            </button>
            <span>Halaman {result.page} · {result.total} pesanan</span>
            <button
              className="button button--secondary"
              disabled={page * result.pageSize >= result.total}
              onClick={() => setPage((value) => value + 1)}
              type="button"
            >
              Berikutnya
            </button>
          </nav>
        </>
      )}
    </section>
  );
}

export default AdminOrdersPage;
