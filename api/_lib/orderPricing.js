import { ApiError } from "./firebaseAdmin.js";

const MAX_ORDER_LINES = 30;
const MAX_QUANTITY = 99;
const MIN_DEALER_QUANTITY = 5;

export function validateCartItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > MAX_ORDER_LINES) {
    throw new ApiError(400, "The cart must contain between 1 and 30 products.");
  }

  const seenProductIds = new Set();
  return items.map((item) => {
    if (
      !item ||
      typeof item.productId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(item.productId) ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > MAX_QUANTITY
    ) {
      throw new ApiError(400, "The cart contains an invalid product or quantity.");
    }

    if (seenProductIds.has(item.productId)) {
      throw new ApiError(400, "Each product may appear only once in the cart.");
    }
    seenProductIds.add(item.productId);

    return { productId: item.productId, quantity: item.quantity };
  });
}

export function priceCart({
  items,
  profile,
  productsById,
  wholesalePricesById,
}) {
  if (
    (profile.role === "customer" && profile.status !== "active") ||
    (profile.role === "dealer" && profile.status !== "approved")
  ) {
    throw new ApiError(403, "This account is not approved to place orders.");
  }
  if (profile.role !== "customer" && profile.role !== "dealer") {
    throw new ApiError(403, "This account type cannot place orders.");
  }

  const pricedItems = items.map(({ productId, quantity }) => {
    const product = productsById.get(productId);
    if (!product || product.active !== true) {
      throw new ApiError(400, `Product ${productId} is unavailable.`);
    }

    if (profile.role === "dealer" && quantity < MIN_DEALER_QUANTITY) {
      throw new ApiError(
        400,
        "Dealers must order at least 5 units of each product.",
      );
    }

    const wholesalePrice = wholesalePricesById.get(productId);
    const unitPriceRupees =
      profile.role === "dealer" ? wholesalePrice?.price : product.price;
    if (
      !Number.isSafeInteger(unitPriceRupees) ||
      unitPriceRupees < 1 ||
      (profile.role === "dealer" && unitPriceRupees >= product.price)
    ) {
      throw new ApiError(400, `A valid price is unavailable for ${product.name}.`);
    }

    const unitPricePaise = unitPriceRupees * 100;
    const lineTotalPaise = unitPricePaise * quantity;
    if (!Number.isSafeInteger(lineTotalPaise)) {
      throw new ApiError(400, "The order amount is too large.");
    }

    return {
      productId,
      name: product.name,
      category: product.category,
      imageUrl: typeof product.imageUrl === "string" ? product.imageUrl : null,
      quantity,
      unitPricePaise,
      lineTotalPaise,
    };
  });

  const totalPaise = pricedItems.reduce(
    (total, item) => total + item.lineTotalPaise,
    0,
  );
  if (!Number.isSafeInteger(totalPaise) || totalPaise < 100) {
    throw new ApiError(400, "The order total is invalid.");
  }

  return { items: pricedItems, totalPaise };
}
