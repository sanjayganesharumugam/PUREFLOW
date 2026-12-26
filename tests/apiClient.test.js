import assert from "node:assert/strict";
import test from "node:test";
import { API_BASE_URL, getApiUrl } from "../src/apiClient.js";

test("API URLs always target the deployed PureFlow server", () => {
  assert.equal(
    getApiUrl("/api/checkout/create-order"),
    `${API_BASE_URL}/api/checkout/create-order`,
  );
  assert.throws(() => getApiUrl("https://attacker.example/api/checkout"), /\/api\//);
  assert.throws(() => getApiUrl("/checkout/create-order"), /\/api\//);
});
