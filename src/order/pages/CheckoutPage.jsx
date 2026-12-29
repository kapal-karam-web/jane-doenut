import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import apiClient from "../../services/apiClient";
import {
  clearCartAfterCheckout,
  readCartForCheckout,
  storeOrderAccessToken,
} from "../services/cartAdapter";

const paymentMethods = [
  { value: "QRIS_SIMULATION", label: "QRIS simulasi" },
  { value: "BANK_TRANSFER_SIMULATION", label: "Transfer bank simulasi" },
  { value: "OFFLINE_COD", label: "Bayar offline / COD" },
];

function CheckoutPage() {
  const navigate = useNavigate();
  const [cart] = useState(() => {
    try {
      return { items: readCartForCheckout(), error: "" };
    } catch (error) {
      return { items: [], error: error.message };
    }
  });
  const [form, setForm] = useState({
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    deliveryAddress: "",
    notes: "",
    paymentMethod: paymentMethods[0].value,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  function handleChange(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const order = await apiClient("orders", {
        method: "POST",
        body: {
          ...form,
          customerEmail: form.customerEmail.trim() || undefined,
          deliveryAddress: form.deliveryAddress.trim() || undefined,
          notes: form.notes.trim() || undefined,
          items: cart.items,
        },
      });
      storeOrderAccessToken(order.id, order.accessToken);
      clearCartAfterCheckout();
      navigate(`/orders/${encodeURIComponent(order.id)}`, {
        replace: true,
        state: { accessToken: order.accessToken },
      });
    } catch (error) {
      setErrorMessage(error.message || "Pesanan tidak dapat dibuat. Coba kembali.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="container order-page" aria-labelledby="checkout-title">
      <p className="eyebrow">Area pemesanan · Aqsa</p>
      <h1 id="checkout-title">Checkout</h1>
      <p className="order-page__intro">
        Harga dan total dihitung ulang oleh server. Pembayaran adalah simulasi dan belum dianggap lunas.
      </p>

      {cart.error && <p className="order-message order-message--error" role="alert">{cart.error}</p>}
      {!cart.error && cart.items.length === 0 && (
        <div className="order-empty" role="status">
          <h2>Keranjang belum terhubung atau masih kosong</h2>
          <p>Pilih produk dan isi keranjang terlebih dahulu. Integrasi memakai item product ID dan jumlah.</p>
          <Link className="button button--primary" to="/cart">Kembali ke keranjang</Link>
        </div>
      )}

      {cart.items.length > 0 && (
        <form className="order-form" onSubmit={handleSubmit}>
          <fieldset className="order-form__items">
            <legend>Item yang dikirim untuk validasi</legend>
            <ul>
              {cart.items.map((item) => (
                <li key={item.productId}>
                  Produk {item.productId} <span>× {item.quantity}</span>
                </li>
              ))}
            </ul>
            <p>Nama produk, ketersediaan, dan harga akan diambil dari database.</p>
          </fieldset>

          <div className="order-form__grid">
            <label>
              Nama pembeli
              <input autoComplete="name" maxLength="100" name="customerName" onChange={handleChange} required value={form.customerName} />
            </label>
            <label>
              Nomor telepon
              <input autoComplete="tel" maxLength="30" name="customerPhone" onChange={handleChange} required value={form.customerPhone} />
            </label>
            <label>
              Email (opsional)
              <input autoComplete="email" maxLength="254" name="customerEmail" onChange={handleChange} type="email" value={form.customerEmail} />
            </label>
            <label>
              Alamat pengiriman (opsional)
              <textarea maxLength="500" name="deliveryAddress" onChange={handleChange} rows="3" value={form.deliveryAddress} />
            </label>
            <label>
              Catatan (opsional)
              <textarea maxLength="500" name="notes" onChange={handleChange} rows="3" value={form.notes} />
            </label>
            <label>
              Metode pembayaran simulasi
              <select name="paymentMethod" onChange={handleChange} value={form.paymentMethod}>
                {paymentMethods.map((method) => (
                  <option key={method.value} value={method.value}>{method.label}</option>
                ))}
              </select>
            </label>
          </div>

          {errorMessage && <p className="order-message order-message--error" role="alert">{errorMessage}</p>}
          <button className="button button--primary" disabled={isSubmitting || Boolean(cart.error)} type="submit">
            {isSubmitting ? "Membuat pesanan..." : "Buat pesanan"}
          </button>
        </form>
      )}
    </section>
  );
}

export default CheckoutPage;
