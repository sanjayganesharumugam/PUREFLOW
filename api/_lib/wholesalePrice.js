import { ApiError } from "./firebaseAdmin.js";

export function validateWholesalePrice(value) {
  if (!Number.isSafeInteger(value) || value < 1 || value > 100000000) {
    throw new ApiError(400, "Enter a whole-number wholesale price in rupees.");
  }
  return value;
}
