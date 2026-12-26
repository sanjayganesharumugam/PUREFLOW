import assert from "node:assert/strict";
import test from "node:test";
import { priceCart, validateCartItems } from "../api/_lib/orderPricing.js";

const activeProduct = {
  id: "aqua-ro-uv",
  name: "Aqua RO + UV",
  category: "Purifiers",
  price: 12000,
  active: true,
};

test("customer totals use the Firestore retail price, not submitted price", () => {
  const items = validateCartItems([
    { productId: "aqua-ro-uv", quantity: 2, price: 1 },
  ]);
  const priced = priceCart({
    items,
    profile: { role: "customer", status: "active" },
    productsById: new Map([["aqua-ro-uv", activeProduct]]),
    wholesalePricesById: new Map(),
  });

  assert.equal(priced.totalPaise, 2400000);
  assert.equal(priced.items[0].unitPricePaise, 1200000);
});

test("dealers must be approved and order at least five of each item", () => {
  const productMap = new Map([["aqua-ro-uv", activeProduct]]);
  const wholesaleMap = new Map([["aqua-ro-uv", { price: 9000 }]]);

  assert.throws(
    () =>
      priceCart({
        items: [{ productId: "aqua-ro-uv", quantity: 4 }],
        profile: { role: "dealer", status: "approved" },
        productsById: productMap,
        wholesalePricesById: wholesaleMap,
      }),
    /at least 5 units/,
  );
  assert.throws(
    () =>
      priceCart({
        items: [{ productId: "aqua-ro-uv", quantity: 5 }],
        profile: { role: "dealer", status: "pending" },
        productsById: productMap,
        wholesalePricesById: wholesaleMap,
      }),
    /not approved/,
  );
});

test("approved dealer totals use wholesale prices", () => {
  const priced = priceCart({
    items: [{ productId: "aqua-ro-uv", quantity: 5 }],
    profile: { role: "dealer", status: "approved" },
    productsById: new Map([["aqua-ro-uv", activeProduct]]),
    wholesalePricesById: new Map([["aqua-ro-uv", { price: 9000 }]]),
  });

  assert.equal(priced.totalPaise, 4500000);
  assert.equal(priced.items[0].unitPricePaise, 900000);
});

test("dealer prices must stay below customer retail at checkout", () => {
  for (const price of [12000, 12500]) {
    assert.throws(
      () =>
        priceCart({
          items: [{ productId: "aqua-ro-uv", quantity: 5 }],
          profile: { role: "dealer", status: "approved" },
          productsById: new Map([["aqua-ro-uv", activeProduct]]),
          wholesalePricesById: new Map([["aqua-ro-uv", { price }]]),
        }),
      /valid price is unavailable/,
    );
  }
});

test("cart validation rejects duplicate products and invalid quantities", () => {
  assert.throws(
    () =>
      validateCartItems([
        { productId: "aqua-ro-uv", quantity: 1 },
        { productId: "aqua-ro-uv", quantity: 2 },
      ]),
    /only once/,
  );
  assert.throws(
    () => validateCartItems([{ productId: "aqua-ro-uv", quantity: 0 }]),
    /invalid product or quantity/,
  );
});
