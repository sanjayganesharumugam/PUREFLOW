import assert from "node:assert/strict";
import test from "node:test";
import { applyApiCors } from "../api/_lib/cors.js";

function createResponse() {
  return {
    headers: {},
    statusCode: null,
    body: null,
    ended: false,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    end() {
      this.ended = true;
      return this;
    },
  };
}

test("CORS allows only the deployed app and Capacitor origins", () => {
  const response = createResponse();
  assert.equal(
    applyApiCors(
      {
        method: "POST",
        headers: { origin: "https://pureflow-app-rouge.vercel.app" },
      },
      response,
    ),
    true,
  );
  assert.equal(
    response.headers["Access-Control-Allow-Origin"],
    "https://pureflow-app-rouge.vercel.app",
  );

  const blockedResponse = createResponse();
  assert.equal(
    applyApiCors(
      { method: "POST", headers: { origin: "https://unexpected.example" } },
      blockedResponse,
    ),
    false,
  );
  assert.equal(blockedResponse.statusCode, 403);
});

test("CORS handles approved browser preflight requests", () => {
  const response = createResponse();
  assert.equal(
    applyApiCors(
      {
        method: "OPTIONS",
        headers: { origin: "https://localhost" },
      },
      response,
    ),
    false,
  );
  assert.equal(response.statusCode, 204);
  assert.equal(response.ended, true);
});
