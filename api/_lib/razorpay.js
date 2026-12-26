import { createHmac, timingSafeEqual } from "node:crypto";
import { ApiError } from "./firebaseAdmin.js";

export function getRazorpayCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new ApiError(503, "Razorpay test credentials are not configured.");
  }
  if (!keyId.startsWith("rzp_test_")) {
    throw new ApiError(503, "Only a Razorpay test-mode key is accepted.");
  }

  return { keyId, keySecret };
}

async function razorpayRequest(path, { keyId, keySecret }, options = {}) {
  let response;
  try {
    response = await fetch(`https://api.razorpay.com/v1${path}`, {
      ...options,
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  } catch (error) {
    console.error("Could not reach Razorpay.", error);
    throw new ApiError(502, "The payment provider is temporarily unavailable.");
  }

  let payload;
  try {
    payload = await response.json();
  } catch (error) {
    console.error("Razorpay returned an unreadable response.", error);
    throw new ApiError(502, "The payment provider returned an invalid response.");
  }

  if (!response.ok) {
    console.error("Razorpay API request failed.", response.status);
    throw new ApiError(502, "The payment provider could not process the request.");
  }

  return payload;
}

export function createRazorpayOrder(amountPaise, receipt, credentials) {
  return razorpayRequest("/orders", credentials, {
    method: "POST",
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt,
    }),
  });
}

export function fetchRazorpayPayment(paymentId, credentials) {
  return razorpayRequest(`/payments/${encodeURIComponent(paymentId)}`, credentials);
}

export function hasValidRazorpaySignature(
  orderId,
  paymentId,
  receivedSignature,
  keySecret,
) {
  if (
    typeof receivedSignature !== "string" ||
    !/^[a-fA-F0-9]{64}$/.test(receivedSignature)
  ) {
    return false;
  }

  const expectedSignature = createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest();
  const providedSignature = Buffer.from(receivedSignature, "hex");
  return (
    expectedSignature.length === providedSignature.length &&
    timingSafeEqual(expectedSignature, providedSignature)
  );
}
