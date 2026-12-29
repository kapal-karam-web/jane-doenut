export const CART_STORAGE_KEY = "jane-doenut:cart";

export function readCartForCheckout() {
  const rawCart = sessionStorage.getItem(CART_STORAGE_KEY);
  if (!rawCart) {
    return [];
  }

  let cart;
  try {
    cart = JSON.parse(rawCart);
  } catch {
    throw new Error("Isi keranjang tidak dapat dibaca. Kosongkan keranjang lalu coba lagi.");
  }

  const items = Array.isArray(cart) ? cart : cart?.items;
  if (!Array.isArray(items)) {
    throw new Error("Format keranjang tidak dikenali. Silakan kembali ke keranjang.");
  }

  return items.map((item) => {
    if (
      typeof item?.productId !== "string" ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1
    ) {
      throw new Error("Ada item keranjang yang belum valid. Periksa kembali keranjang.");
    }

    return { productId: item.productId, quantity: item.quantity };
  });
}

export function clearCartAfterCheckout() {
  sessionStorage.removeItem(CART_STORAGE_KEY);
}

export function storeOrderAccessToken(orderId, accessToken) {
  sessionStorage.setItem(`jane-doenut:order-access:${orderId}`, accessToken);
}

export function readOrderAccessToken(orderId) {
  return sessionStorage.getItem(`jane-doenut:order-access:${orderId}`);
}
