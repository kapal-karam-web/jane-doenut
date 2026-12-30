import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import apiClient from "../../services/apiClient";
import {
  exportOrdersDocx,
  exportOrdersExcel,
  exportOrdersPdf,
  loadOrdersForExport,
} from "../orderExport";
import {
  labelShippingStatus,
} from "../orderStatusLabels";

const currency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
});

function AdminOrdersPage() {
  const [status, setStatus] = useState("");
  const [shippingStatus, setShippingStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportState, setExportState] = useState({ loading: false, error: "" });
  const [loadResult, setLoadResult] = useState({ key: "", data: null, error: "" });
  const requestKey = `${page}:${status}:${shippingStatus}:${search}:${refresh}`;
  const isLoading = loadResult.key !== requestKey;
  const result = isLoading ? null : loadResult.data;
  const errorMessage = isLoading ? "" : loadResult.error;

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (status) params.set("status", status);
    if (shippingStatus) params.set("shippingStatus", shippingStatus);
    if (search.trim()) params.set("q", search.trim());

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
  }, [page, status, shippingStatus, search, refresh, requestKey]);

  async function handleExport(format) {
    setExportOpen(false);
    setExportState({ loading: true, error: "" });
    try {
      const orders = await loadOrdersForExport({ status, shippingStatus, search });
      if (format === "pdf") exportOrdersPdf(orders);
      if (format === "docx") await exportOrdersDocx(orders);
      if (format === "xlsx") exportOrdersExcel(orders);
    } catch (error) {
      setExportState({
        loading: false,
        error: error.message || "Data pesanan tidak dapat diekspor.",
      });
      return;
    }
    setExportState({ loading: false, error: "" });
  }

  const statusTabs = [
    ["", "Semua"],
    ["PENDING", "Menunggu"],
    ["PREPARING", "Diproses"],
    ["SHIPPING:OUT_FOR_DELIVERY", "Dikirim"],
    ["COMPLETED", "Selesai"],
    ["CANCELLED", "Dibatalkan"],
  ];

  return (
    <section className="admin-orders" aria-labelledby="admin-orders-title">
      <header className="admin-orders__header">
        <div>
          <p className="eyebrow">Admin · Pesanan</p>
          <h1 id="admin-orders-title">Daftar Pesanan</h1>
          <p>{result?.total ?? 0} pesanan tercatat</p>
        </div>
        <div className="admin-orders__header-actions">
          <button
            className="button button--secondary"
            onClick={() => setRefresh((value) => value + 1)}
            type="button"
          >
            Muat Ulang
          </button>
          <div className="admin-orders__export">
            <button
              className="button"
              disabled={exportState.loading}
              onClick={() => setExportOpen((value) => !value)}
              type="button"
            >
              {exportState.loading ? "Menyiapkan..." : "Ekspor Data"}
            </button>
            {exportOpen && (
              <div className="admin-orders__export-menu" role="menu">
                <button onClick={() => handleExport("pdf")} role="menuitem" type="button">Export PDF</button>
                <button onClick={() => handleExport("docx")} role="menuitem" type="button">Export Word (.docx)</button>
                <button onClick={() => handleExport("xlsx")} role="menuitem" type="button">Export Excel (.xlsx)</button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="admin-orders__filters">
        <div className="admin-orders__tabs" aria-label="Filter status">
          {statusTabs.map(([value, label]) => (
            <button
              className={
                value.startsWith("SHIPPING:")
                  ? shippingStatus === value.replace("SHIPPING:", "")
                    ? "is-active"
                    : ""
                  : status === value && !shippingStatus
                    ? "is-active"
                    : ""
              }
              key={value}
              onClick={() => {
                setPage(1);
                if (value.startsWith("SHIPPING:")) {
                  setStatus("");
                  setShippingStatus(value.replace("SHIPPING:", ""));
                } else {
                  setShippingStatus("");
                  setStatus(value);
                }
              }}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
        <label className="admin-orders__search">
          Cari pesanan
          <input
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            placeholder="Cari ID pesanan atau nama pelanggan"
            type="search"
            value={search}
          />
        </label>
      </div>
      {exportState.error && <p className="order-message order-message--error" role="alert">{exportState.error}</p>}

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
                  <th scope="col">ID Pesanan</th>
                  <th scope="col">Pelanggan</th>
                  <th scope="col">Item</th>
                  <th scope="col">Total</th>
                  <th scope="col">Metode Pembayaran</th>
                  <th scope="col">Status</th>
                  <th scope="col">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((order) => (
                  <tr key={order.id}>
                    <td>{order.orderNumber}</td>
                    <td>{order.customerName}<br />{order.customerPhone}</td>
                    <td>{order.itemCount ?? 0} item</td>
                    <td>{currency.format(Number(order.total))}</td>
                    <td>{order.payment?.method || "Belum tersedia"}</td>
                    <td>
                      <span className={`admin-orders__status is-${order.status.toLowerCase()}`}>
                        {labelShippingStatus(order.shippingStatus)}
                      </span>
                    </td>
                    <td><Link className="admin-orders__detail-link" to={`/admin/orders/${encodeURIComponent(order.id)}`}>Detail</Link></td>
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
