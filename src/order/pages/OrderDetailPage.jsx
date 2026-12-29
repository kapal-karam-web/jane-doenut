import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import apiClient from "../../services/apiClient";
import { readOrderAccessToken, storeOrderAccessToken } from "../services/cartAdapter";

const currency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
});

function OrderDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const [loadResult, setLoadResult] = useState({ id: "", order: null, error: "" });
  const accessToken = location.state?.accessToken || readOrderAccessToken(id);
  const order = loadResult.id === id ? loadResult.order : null;
  const isLoading = Boolean(accessToken) && loadResult.id !== id;
  const errorMessage = !accessToken
    ? "Token akses pesanan tidak ditemukan di sesi browser ini."
    : loadResult.id === id
      ? loadResult.error
      : "";

  useEffect(() => {
    let active = true;
    if (location.state?.accessToken) {
      storeOrderAccessToken(id, location.state.accessToken);
    }
    if (!accessToken) return undefined;

    apiClient(`orders/${encodeURIComponent(id)}`, {
      headers: { "X-Order-Access-Token": accessToken },
    })
      .then((result) => {
        if (active) setLoadResult({ id, order: result, error: "" });
      })
      .catch((error) => {
        if (active) setLoadResult({ id, order: null, error: error.message || "Detail pesanan tidak dapat dimuat." });
      });

    return () => {
      active = false;
    };
  }, [id, accessToken, location.state?.accessToken]);

  return (
    <section className="container order-page" aria-labelledby="order-detail-title">
      <p className="eyebrow">Area pemesanan · Aqsa</p>
      <h1 id="order-detail-title">Detail Pesanan</h1>
      {isLoading && <p role="status">Memuat detail pesanan...</p>}
      {errorMessage && <p className="order-message order-message--error" role="alert">{errorMessage}</p>}
      {order && (
        <div className="order-card">
          <h2>Nomor {order.orderNumber}</h2>
          <dl className="order-status-list">
            <div><dt>Status pesanan</dt><dd>{order.status}</dd></div>
            <div><dt>Status pengiriman</dt><dd>{order.shippingStatus}</dd></div>
            <div><dt>Status pembayaran</dt><dd>{order.payment?.status || "Belum tersedia"}</dd></div>
            <div><dt>Metode simulasi</dt><dd>{order.payment?.method || "-"}</dd></div>
          </dl>
          <h3>Item</h3>
          <ul className="order-items">
            {order.items.map((item) => (
              <li key={item.id}>
                <span>{item.productName} × {item.quantity}</span>
                <strong>{currency.format(Number(item.lineTotal))}</strong>
              </li>
            ))}
          </ul>
          <p className="order-total">Total: {currency.format(Number(order.total))}</p>
          <p>Pembayaran simulasi belum otomatis dianggap lunas saat pesanan dibuat.</p>
        </div>
      )}
      <Link className="button button--secondary" to="/menu">Kembali ke menu</Link>
    </section>
  );
}

export default OrderDetailPage;
