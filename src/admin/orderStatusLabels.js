export const orderStatusLabels = {
  PENDING: "Menunggu",
  CONFIRMED: "Dikonfirmasi",
  PREPARING: "Diproses",
  READY: "Siap",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export const shippingStatusLabels = {
  PENDING: "Menunggu",
  PREPARING: "Disiapkan",
  READY: "Siap Dikirim",
  OUT_FOR_DELIVERY: "Dalam Pengiriman",
  DELIVERED: "Terkirim",
  CANCELLED: "Dibatalkan",
};

export const paymentStatusLabels = {
  PENDING: "Menunggu",
  PAID: "Lunas",
  FAILED: "Gagal",
  CANCELLED: "Dibatalkan",
  REFUNDED: "Dikembalikan",
};

export function labelOrderStatus(value) {
  return orderStatusLabels[value] || value || "Belum tersedia";
}

export function labelShippingStatus(value) {
  return shippingStatusLabels[value] || value || "Belum tersedia";
}

export function labelPaymentStatus(value) {
  return paymentStatusLabels[value] || value || "Belum tersedia";
}
