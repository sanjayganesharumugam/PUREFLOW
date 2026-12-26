import {
  ApiError,
  getFirebaseAdmin,
  requireUser,
  sendApiError,
} from "../_lib/firebaseAdmin.js";
import { validateOrderStatusTransition } from "../_lib/orderWorkflow.js";
import { sendCustomerNotifications } from "../_lib/customerNotifications.js";
import { applyApiCors } from "../_lib/cors.js";

export default async function handler(req, res) {
  if (!applyApiCors(req, res)) {
    return;
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const user = await requireUser(req);
    if (user.profile.role !== "admin") {
      throw new ApiError(403, "Admin access is required.");
    }

    const { orderId, status } = req.body || {};
    if (
      typeof orderId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(orderId) ||
      typeof status !== "string"
    ) {
      throw new ApiError(400, "A valid order ID and status are required.");
    }

    const { FieldValue, messaging } = getFirebaseAdmin();
    const orderReference = user.db.collection("orders").doc(orderId);
    let orderForNotification;
    await user.db.runTransaction(async (transaction) => {
      const orderSnapshot = await transaction.get(orderReference);
      if (!orderSnapshot.exists) {
        throw new ApiError(404, "The order could not be found.");
      }

      const order = orderSnapshot.data();
      const currentStatus = order.status;
      validateOrderStatusTransition(currentStatus, status);
      if (typeof order.customerUid !== "string") {
        throw new ApiError(409, "The order has no customer to notify.");
      }
      orderForNotification = order;
      transaction.update(orderReference, {
        status,
        statusUpdatedBy: user.uid,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    const notifications = await sendCustomerNotifications({
      db: user.db,
      messaging,
      userId: orderForNotification.customerUid,
      email: orderForNotification.customerEmail,
      phone:
        orderForNotification.customerPhone ||
        orderForNotification.deliveryAddress?.phone,
      displayName: orderForNotification.customerName,
      title: "Order status updated",
      body: `Order ${orderId} is now ${status}.`,
      data: { type: "order_status", orderId, status },
      templateParams: {
        order_id: orderId,
        order_status: status,
        customer_name: orderForNotification.customerName || "",
        order_total: String((orderForNotification.totalPaise || 0) / 100),
      },
    });
    const notificationWarning = notifications.warnings.join(" ");

    return res.status(200).json({
      orderId,
      status,
      notificationWarning: notificationWarning || undefined,
    });
  } catch (error) {
    return sendApiError(res, error);
  }
}
