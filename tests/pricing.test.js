import assert from "node:assert/strict";
import test from "node:test";
import { getProductUnitPrice } from "../src/data/pricing.js";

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
});
