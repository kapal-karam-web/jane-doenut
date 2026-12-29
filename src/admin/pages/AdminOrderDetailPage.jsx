import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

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
const paymentStatuses = ["PENDING", "PAID", "FAILED", "CANCELLED", "REFUNDED"];
const currency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
});

function AdminOrderDetailPage() {
  const { id } = useParams();
  const [loadResult, setLoadResult] = useState({ id: "", order: null, error: "" });
  const [orderStatus, setOrderStatus] = useState("");
  const [shippingStatus, setShippingStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [actionState, setActionState] = useState({ id: "", error: "", success: "" });
  const order = loadResult.id === id ? loadResult.order : null;
  const isLoading = loadResult.id !== id;
  const errorMessage = isLoading
    ? ""
    : loadResult.error || (actionState.id === id ? actionState.error : "");
  const successMessage = actionState.id === id ? actionState.success : "";

  useEffect(() => {
    let active = true;
    apiClient(`orders/${encodeURIComponent(id)}`)
      .then((result) => {
        if (!active) return;
        setLoadResult({ id, order: result, error: "" });
        setOrderStatus(result.status);
        setShippingStatus(result.shippingStatus);
        setPaymentStatus(result.payment?.status || "PENDING");
      })
      .catch((error) => {
        if (active) {
          setLoadResult({
            id,
            order: null,
            error: error.message || "Detail pesanan tidak dapat dimuat.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [id]);

  async function handleStatusSubmit(event) {
    event.preventDefault();
    setActionState({ id, error: "", success: "" });
    setIsSaving(true);
    try {
      const updated = await apiClient(`orders/${encodeURIComponent(id)}/status`, {
        method: "PATCH",
        body: { status: orderStatus, shippingStatus, note },
      });
      setLoadResult({ id, order: updated, error: "" });
      setActionState({ id, error: "", success: "Status pesanan dan pengiriman berhasil diperbarui." });
    } catch (error) {
      setActionState({ id, error: error.message || "Status tidak dapat diperbarui.", success: "" });
    } finally {
      setIsSaving(false);
    }
  }

  async function handlePaymentSubmit(event) {
    event.preventDefault();
    if (!order?.payment) return;
    setActionState({ id, error: "", success: "" });
    setIsSaving(true);
    try {
      const payment = await apiClient(`payments/${encodeURIComponent(order.payment.id)}/status`, {
        method: "PATCH",
        body: { status: paymentStatus },
      });
      setLoadResult((current) => ({
        ...current,
        order: { ...current.order, payment },
      }));
      setActionState({ id, error: "", success: "Status pembayaran simulasi berhasil diperbarui." });
    } catch (error) {
      setActionState({ id, error: error.message || "Status pembayaran tidak dapat diperbarui.", success: "" });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="admin-orders" aria-labelledby="admin-order-detail-title">
      <p className="eyebrow">Admin · Aqsa</p>
      <h1 id="admin-order-detail-title">Detail Pesanan</h1>
      <p><Link to="/admin/orders">Kembali ke daftar pesanan</Link></p>
      {isLoading && <p role="status">Memuat detail pesanan...</p>}
      {errorMessage && <p className="order-message order-message--error" role="alert">{errorMessage}</p>}
      {successMessage && <p className="order-message order-message--success" role="status">{successMessage}</p>}
      {order && (
        <>
          <div className="order-card">
            <h2>{order.orderNumber}</h2>
            <dl className="order-status-list">
              <div><dt>Pelanggan</dt><dd>{order.customerName}</dd></div>
              <div><dt>Telepon</dt><dd>{order.customerPhone}</dd></div>
              <div><dt>Email</dt><dd>{order.customerEmail || "-"}</dd></div>
              <div><dt>Alamat</dt><dd>{order.deliveryAddress || "-"}</dd></div>
              <div><dt>Status pesanan</dt><dd>{order.status}</dd></div>
              <div><dt>Status pengiriman</dt><dd>{order.shippingStatus}</dd></div>
              <div><dt>Status pembayaran</dt><dd>{order.payment?.status || "-"}</dd></div>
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
          </div>

          <form className="order-form admin-order-status-form" onSubmit={handleStatusSubmit}>
            <h2>Perbarui status</h2>
            <div className="order-form__grid">
              <label>
                Status pesanan
                <select
                  onChange={(event) => {
                    setOrderStatus(event.target.value);
                    if (event.target.value === "CANCELLED") setShippingStatus("CANCELLED");
                  }}
                  value={orderStatus}
                >
                  {orderStatuses.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label>
                Status pengiriman
                <select onChange={(event) => setShippingStatus(event.target.value)} value={shippingStatus}>
                  {shippingStatuses.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label>
                Catatan riwayat (opsional)
                <textarea maxLength="500" onChange={(event) => setNote(event.target.value)} rows="3" value={note} />
              </label>
            </div>
            <button className="button button--primary" disabled={isSaving} type="submit">
              Simpan status pesanan
            </button>
          </form>

          {order.payment && (
            <form className="order-form admin-order-status-form" onSubmit={handlePaymentSubmit}>
              <h2>Status pembayaran simulasi</h2>
              <p>Perubahan di sini hanya mencatat simulasi, bukan memproses uang.</p>
              <label>
                Status pembayaran
                <select onChange={(event) => setPaymentStatus(event.target.value)} value={paymentStatus}>
                  {paymentStatuses.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <button className="button button--primary" disabled={isSaving} type="submit">
                Simpan status pembayaran
              </button>
            </form>
          )}
        </>
      )}
    </section>
  );
}

export default AdminOrderDetailPage;
