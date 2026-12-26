import assert from "node:assert/strict";
import test from "node:test";
import { validateOrderStatusTransition } from "../api/_lib/orderWorkflow.js";
import { getNextOrderStatuses } from "../src/data/orderStatuses.js";

test("order statuses only advance through supported transitions", () => {
  assert.deepEqual(getNextOrderStatuses("Placed"), ["Confirmed", "Cancelled"]);
  assert.deepEqual(getNextOrderStatuses("Confirmed"), ["Shipped", "Cancelled"]);
  assert.deepEqual(getNextOrderStatuses("Shipped"), ["Delivered"]);
  assert.deepEqual(getNextOrderStatuses("Delivered"), []);
  assert.throws(
    () => validateOrderStatusTransition("Placed", "Delivered"),
    /cannot move/,
  );
});
