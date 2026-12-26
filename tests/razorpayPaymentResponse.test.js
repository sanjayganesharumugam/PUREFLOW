import assert from "node:assert/strict";
import test from "node:test";
import {
  getRazorpayErrorMessage,
  getRazorpayPaymentResponse,
} from "../src/data/razorpayPaymentResponse.js";

test("native Razorpay responses can be verified from objects or JSON strings", () => {
  const paymentData = {
    razorpay_order_id: "order_1",
    razorpay_payment_id: "pay_1",
    razorpay_signature: "signature",
  };
  assert.deepEqual(getRazorpayPaymentResponse({ response: paymentData }), paymentData);
  assert.deepEqual(
    getRazorpayPaymentResponse({ response: JSON.stringify(paymentData) }),
    paymentData,
  );
});

test("Razorpay error payloads display their description", () => {
  assert.equal(
    getRazorpayErrorMessage(
      { message: JSON.stringify({ error: { description: "Payment cancelled." } }) },
      "Checkout failed.",
    ),
    "Payment cancelled.",
  );
  assert.throws(
    () => getRazorpayPaymentResponse({ response: "not-json" }),
    /invalid payment response/,
  );
});
