import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_DEALER_DISCOUNT_PERCENT,
  getDefaultWholesalePrice,
  getDiscountPercent,
  getProductUnitPrice,
} from "../src/data/pricing.js";

test("approved dealers see wholesale prices and customers see retail prices", () => {
  const product = { id: "purifier", price: 10000 };
  const dealerProfile = { role: "dealer", status: "approved" };

  assert.equal(
    getProductUnitPrice(product, dealerProfile, {
      purifier: { price: 7200 },
    }),
    7200,
  );
  assert.equal(getProductUnitPrice(product, dealerProfile, {}), null);
  assert.equal(
    getProductUnitPrice(product, { role: "customer", status: "active" }, {}),
    10000,
  );
  assert.equal(
    getProductUnitPrice(product, dealerProfile, {
      purifier: { price: 10000 },
    }),
    null,
  );
});

test("initial dealer prices are discounted and the actual discount is reported", () => {
  const wholesalePrice = getDefaultWholesalePrice(12499);
  assert.equal(DEFAULT_DEALER_DISCOUNT_PERCENT, 20);
  assert.equal(wholesalePrice, 9999);
  assert.equal(getDiscountPercent(12499, wholesalePrice), 20);
  assert.throws(() => getDefaultWholesalePrice(1), /retail price/);
});
