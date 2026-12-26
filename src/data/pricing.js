export const DEFAULT_DEALER_DISCOUNT_PERCENT = 20;

export function getDefaultWholesalePrice(retailPrice) {
  if (!Number.isSafeInteger(retailPrice) || retailPrice < 2) {
    throw new Error("A retail price must be a whole rupee amount greater than one.");
  }

  return Math.round(
    (retailPrice * (100 - DEFAULT_DEALER_DISCOUNT_PERCENT)) / 100,
  );
}

export function getDiscountPercent(retailPrice, wholesalePrice) {
  if (
    !Number.isSafeInteger(retailPrice) ||
    !Number.isSafeInteger(wholesalePrice) ||
    retailPrice <= wholesalePrice ||
    wholesalePrice < 1
  ) {
    return 0;
  }

  return Math.round(((retailPrice - wholesalePrice) / retailPrice) * 100);
}

export function getProductUnitPrice(product, userProfile, wholesalePrices) {
  if (userProfile?.role === "dealer" && userProfile.status === "approved") {
    const wholesalePrice = wholesalePrices[product.id]?.price;
    return Number.isSafeInteger(wholesalePrice) &&
      wholesalePrice > 0 &&
      wholesalePrice < product.price
      ? wholesalePrice
      : null;
  }
  return product.price;
}
