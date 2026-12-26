import { ApiError } from "./firebaseAdmin.js";

export function validateWholesalePrice(value, retailPrice) {
  if (
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > 100000000 ||
    !Number.isSafeInteger(retailPrice) ||
    retailPrice < 2 ||
    value >= retailPrice
  ) {
    throw new ApiError(
      400,
      "Enter a whole-number wholesale price below the customer retail price.",
    );
  }
  return value;
}

export function calculateWholesaleDiscountPercent(retailPrice, wholesalePrice) {
  return Math.round(((retailPrice - wholesalePrice) / retailPrice) * 100);
}
