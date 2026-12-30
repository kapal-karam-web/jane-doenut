import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import apiClient from "../../services/apiClient";
import {
  labelOrderStatus,
  labelPaymentStatus,
  labelShippingStatus,
} from "../orderStatusLabels";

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

  function getAllowedOrderStatuses() {
    const transitions = {
      PENDING: ["CONFIRMED", "CANCELLED"],
      CONFIRMED: ["PREPARING", "CANCELLED"],
      PREPARING: ["READY", "CANCELLED"],
      READY: ["COMPLETED"],
      COMPLETED: [],
      CANCELLED: [],
    };
    return [order?.status, ...(transitions[order?.status] || [])].filter(Boolean);
  }

  function getAllowedShippingStatuses() {
    const transitions = {
      PENDING: ["PREPARING", "CANCELLED"],
      PREPARING: ["READY", "CANCELLED"],
      READY: ["OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"],
      OUT_FOR_DELIVERY: ["DELIVERED", "CANCELLED"],
      DELIVERED: [],
      CANCELLED: [],
    };
    return [order?.shippingStatus, ...(transitions[order?.shippingStatus] || [])].filter(Boolean);
  }

  async function handleCancel() {
    if (!window.confirm("Batalkan pesanan ini beserta status pengirimannya?")) return;
    setActionState({ id, error: "", success: "" });
    setIsSaving(true);
    try {
      const updated = await apiClient(`orders/${encodeURIComponent(id)}/status`, {
        method: "PATCH",
        body: { status: "CANCELLED", shippingStatus: "CANCELLED" },
      });
      setLoadResult({ id, order: updated, error: "" });
      setOrderStatus(updated.status);
      setShippingStatus(updated.shippingStatus);
      setActionState({ id, error: "", success: "Pesanan berhasil dibatalkan." });
    } catch (error) {
      setActionState({ id, error: error.message || "Pesanan tidak dapat dibatalkan.", success: "" });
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
      {isLoading && <p role="status">Memuat detail pesanan...</p>}
      {errorMessage && <p className="order-message order-message--error" role="alert">{errorMessage}</p>}
      {successMessage && <p className="order-message order-message--success" role="status">{successMessage}</p>}
      {order && (
        <>
          <header className="admin-order-detail__header">
            <div>
              <p className="eyebrow">Pesanan</p>
              <h1 id="admin-order-detail-title">{order.orderNumber}</h1>
              <p>{new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeStyle: "short" }).format(new Date(order.createdAt))}</p>
            </div>
            <Link className="button button--secondary" to="/admin/orders">Kembali ke Daftar Pesanan</Link>
          </header>

          <div className="admin-order-detail__grid">
            <div className="admin-order-detail__left">
              <section className="order-card admin-order-detail__items">
                <h2>Item Pesanan</h2>
                <div className="admin-order-detail__item-head" aria-hidden="true">
                  <span>Menu</span><span>Qty</span><span>Harga</span><span>Subtotal</span>
                </div>
                <ul className="order-items">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      <span>{item.productName}</span>
                      <span>{item.quantity}</span>
                      <span>{currency.format(Number(item.unitPrice))}</span>
                      <strong>{currency.format(Number(item.lineTotal))}</strong>
                    </li>
                  ))}
                </ul>
                <p className="order-total">Total: {currency.format(Number(order.total))}</p>
              </section>

              <section className="order-card admin-order-detail__delivery">
                <h2>Detail Pengiriman</h2>
                <dl className="order-status-list">
                  <div><dt>Penerima</dt><dd>{order.customerName}</dd></div>
                  <div><dt>Nomor telepon</dt><dd>{order.customerPhone}</dd></div>
                  <div><dt>Email</dt><dd>{order.customerEmail || "Belum tersedia"}</dd></div>
                  <div><dt>Alamat</dt><dd>{order.deliveryAddress || "Belum tersedia"}</dd></div>
                  <div><dt>Metode pembayaran</dt><dd>{order.payment?.method || "Belum tersedia"}</dd></div>
                  <div><dt>Catatan pelanggan</dt><dd>{order.notes || "Tidak ada catatan"}</dd></div>
                </dl>
              </section>
            </div>

            <div className="admin-order-detail__right">
              <section className="order-card admin-order-detail__timeline">
                <h2>Status Pengiriman</h2>
                <ol>
                  <li className="is-current">
                    <strong>{labelShippingStatus(order.shippingStatus)}</strong>
                    <span>{order.statusHistory?.at(-1)?.createdAt
                      ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(order.statusHistory.at(-1).createdAt))
                      : "Waktu belum tersedia"}</span>
                  </li>
                </ol>
                <dl className="order-status-list">
                  <div><dt>Status pesanan</dt><dd>{labelOrderStatus(order.status)}</dd></div>
                  <div><dt>Status pembayaran</dt><dd>{labelPaymentStatus(order.payment?.status)}</dd></div>
                </dl>
              </section>

              <form className="order-form admin-order-status-form" onSubmit={handleStatusSubmit}>
                <h2>Ubah Status</h2>
                <div className="order-form__grid">
                  <label>
                    Status pesanan
                    <select onChange={(event) => setOrderStatus(event.target.value)} value={orderStatus}>
                      {getAllowedOrderStatuses().map((value) => (
                        <option key={value} value={value}>{labelOrderStatus(value)}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Status pengiriman
                    <select onChange={(event) => setShippingStatus(event.target.value)} value={shippingStatus}>
                      {getAllowedShippingStatuses().map((value) => (
                        <option key={value} value={value}>{labelShippingStatus(value)}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Catatan riwayat (opsional)
                    <textarea maxLength={500} onChange={(event) => setNote(event.target.value)} rows="3" value={note} />
                  </label>
                </div>
                <div className="admin-order-detail__status-actions">
                  <button className="button button--primary" disabled={isSaving} type="submit">
                    {isSaving ? "Menyimpan..." : "Simpan Status"}
                  </button>
                  {order.status !== "CANCELLED" && order.status !== "COMPLETED" && (
                    <button className="button button--danger" disabled={isSaving} onClick={handleCancel} type="button">
                      Batalkan Pesanan
                    </button>
                  )}
                </div>
              </form>

              {order.payment && (
                <form className="order-form admin-order-status-form" onSubmit={handlePaymentSubmit}>
                  <h2>Status Pembayaran</h2>
                  <p>Status ini hanya simulasi pembayaran.</p>
                  <label>
                    Status pembayaran
                    <select onChange={(event) => setPaymentStatus(event.target.value)} value={paymentStatus}>
                      {paymentStatuses.map((value) => <option key={value} value={value}>{labelPaymentStatus(value)}</option>)}
                    </select>
                  </label>
                  <button className="button button--primary" disabled={isSaving} type="submit">
                    Simpan Status Pembayaran
                  </button>
                </form>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export default AdminOrderDetailPage;
