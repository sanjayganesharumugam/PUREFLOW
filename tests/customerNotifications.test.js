import assert from "node:assert/strict";
import test from "node:test";
import { normalizePhoneForSms } from "../api/_lib/customerNotifications.js";

test("SMS phone numbers are normalized to international format", () => {
  assert.equal(normalizePhoneForSms("+91 98765 43210"), "+919876543210");
  assert.equal(normalizePhoneForSms("98765-43210"), "+919876543210");
  assert.equal(normalizePhoneForSms("919876543210"), "+919876543210");
  assert.equal(normalizePhoneForSms("not a phone"), null);
});
