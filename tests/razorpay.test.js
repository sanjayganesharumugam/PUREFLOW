import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { hasValidRazorpaySignature } from "../api/_lib/razorpay.js";

test("Razorpay signature verification accepts only the matching order and payment", () => {
  const orderId = "order_test_123";
  const paymentId = "pay_test_456";
  const secret = "local-test-secret";
  const signature = createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  assert.equal(
    hasValidRazorpaySignature(orderId, paymentId, signature, secret),
    true,
  );
  assert.equal(
    hasValidRazorpaySignature(orderId, "pay_wrong", signature, secret),
    false,
  );
  assert.equal(
    hasValidRazorpaySignature(orderId, paymentId, "not-a-signature", secret),
    false,
  );
});
