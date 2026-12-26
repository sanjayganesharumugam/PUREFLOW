import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateWholesaleDiscountPercent,
  validateWholesalePrice,
} from "../api/_lib/wholesalePrice.js";

test("wholesale prices must be whole rupee amounts in a safe range", () => {
  assert.equal(validateWholesalePrice(7200, 10000), 7200);
  assert.throws(() => validateWholesalePrice(0, 10000), /below the customer/);
  assert.throws(() => validateWholesalePrice(12.5, 10000), /below the customer/);
  assert.throws(
    () => validateWholesalePrice(10000, 10000),
    /below the customer/,
  );
  assert.throws(
    () => validateWholesalePrice(Number.MAX_SAFE_INTEGER, 1000000000),
    /below the customer/,
  );
  assert.equal(calculateWholesaleDiscountPercent(12499, 9999), 20);
});
