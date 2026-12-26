import assert from "node:assert/strict";
import test from "node:test";
import { sendPushToUser } from "../api/_lib/pushNotifications.js";

test("push notifications are sent only to the user's registered devices", async () => {
  let sentMessage;
  const db = {
    collection: () => ({
      doc: () => ({
        collection: () => ({
          get: async () => ({
            docs: [
              { data: () => ({ token: "registered-token-1" }) },
              { data: () => ({ token: "registered-token-2" }) },
            ],
          }),
        }),
      }),
    }),
  };
  const messaging = {
    sendEachForMulticast: async (message) => {
      sentMessage = message;
      return { successCount: 2 };
    },
  };

  const result = await sendPushToUser({
    db,
    messaging,
    userId: "customer-1",
    title: "Order status updated",
    body: "Your order has shipped.",
    data: { type: "order_status", status: "Shipped" },
  });

  assert.equal(result.sent, 2);
  assert.deepEqual(sentMessage.tokens, [
    "registered-token-1",
    "registered-token-2",
  ]);
  assert.equal(sentMessage.data.status, "Shipped");
});

test("push notifications skip the provider when the user has no devices", async () => {
  let providerCalled = false;
  const result = await sendPushToUser({
    db: {
      collection: () => ({
        doc: () => ({
          collection: () => ({ get: async () => ({ docs: [] }) }),
        }),
      }),
    },
    messaging: {
      sendEachForMulticast: async () => {
        providerCalled = true;
      },
    },
    userId: "customer-1",
    title: "Order update",
    body: "Status changed.",
    data: {},
  });

  assert.deepEqual(result, { sent: 0 });
  assert.equal(providerCalled, false);
});
