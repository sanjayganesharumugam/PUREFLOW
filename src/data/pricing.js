export function getProductUnitPrice(product, userProfile, wholesalePrices) {
  if (userProfile?.role === "dealer" && userProfile.status === "approved") {
    const wholesalePrice = wholesalePrices[product.id]?.price;
    return Number.isSafeInteger(wholesalePrice) && wholesalePrice > 0
      ? wholesalePrice
      : null;
  }
  return product.price;
}
