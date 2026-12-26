import {
  ApiError,
  getFirebaseAdmin,
  requireUser,
  sendApiError,
} from "../_lib/firebaseAdmin.js";
import { sendCustomerNotifications } from "../_lib/customerNotifications.js";
import {
  fetchRazorpayPayment,
  getRazorpayCredentials,
  hasValidRazorpaySignature,
} from "../_lib/razorpay.js";
import { applyApiCors } from "../_lib/cors.js";

function isValidIdentifier(value) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 128 &&
    /^[a-zA-Z0-9_-]+$/.test(value)
  );
}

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
    const {
      orderId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    } = req.body || {};
    if (
      !isValidIdentifier(orderId) ||
      !isValidIdentifier(razorpayOrderId) ||
      !isValidIdentifier(razorpayPaymentId)
    ) {
      throw new ApiError(400, "The payment response is incomplete.");
    }

    const { db } = user;
    const pendingReference = db.collection("pendingOrders").doc(orderId);
    const savedOrderReference = db.collection("orders").doc(orderId);
    const [pendingSnapshot, savedOrderSnapshot] = await Promise.all([
      pendingReference.get(),
      savedOrderReference.get(),
    ]);
    const record = pendingSnapshot.exists
      ? pendingSnapshot.data()
      : savedOrderSnapshot.exists
        ? savedOrderSnapshot.data()
        : null;

    if (!record) {
      throw new ApiError(404, "The pending order could not be found.");
    }
    if (record.customerUid !== user.uid) {
      throw new ApiError(403, "This order belongs to another account.");
    }
    if (record.razorpayOrderId !== razorpayOrderId) {
      throw new ApiError(400, "The payment does not match this order.");
    }

    const credentials = getRazorpayCredentials();
    if (
      !hasValidRazorpaySignature(
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
        credentials.keySecret,
      )
    ) {
      throw new ApiError(400, "The payment signature is invalid.");
    }

    const payment = await fetchRazorpayPayment(
      razorpayPaymentId,
      credentials,
    );
    if (
      payment.id !== razorpayPaymentId ||
      payment.order_id !== razorpayOrderId ||
      payment.amount !== record.totalPaise ||
      payment.currency !== "INR" ||
      payment.status !== "captured"
    ) {
      throw new ApiError(
        409,
        "The payment is not captured for the expected amount and order.",
      );
    }

    const { FieldValue, messaging } = getFirebaseAdmin();
    let alreadyProcessed = false;
    await db.runTransaction(async (transaction) => {
      const currentPending = await transaction.get(pendingReference);
      const currentOrder = await transaction.get(savedOrderReference);

      if (currentOrder.exists) {
        const existingOrder = currentOrder.data();
        if (
          existingOrder.customerUid !== user.uid ||
          existingOrder.razorpayPaymentId !== razorpayPaymentId
        ) {
          throw new ApiError(409, "This order was already processed.");
        }
        alreadyProcessed = true;
        return;
      }

      if (!currentPending.exists) {
        throw new ApiError(404, "The pending order could not be found.");
      }

      const pendingOrder = currentPending.data();
      if (
        pendingOrder.customerUid !== user.uid ||
        pendingOrder.razorpayOrderId !== razorpayOrderId ||
        pendingOrder.status !== "PaymentPending"
      ) {
        throw new ApiError(409, "The pending order is no longer payable.");
      }

      transaction.create(savedOrderReference, {
        orderId,
        customerUid: pendingOrder.customerUid,
        customerEmail: pendingOrder.customerEmail,
        customerName: pendingOrder.customerName,
        customerPhone: pendingOrder.customerPhone || null,
        ...(pendingOrder.deliveryAddress
          ? { deliveryAddress: pendingOrder.deliveryAddress }
          : {}),
        userRole: pendingOrder.userRole,
        dealerUid: pendingOrder.dealerUid,
        items: pendingOrder.items,
        subtotalPaise: pendingOrder.totalPaise,
        totalPaise: pendingOrder.totalPaise,
        currency: "INR",
        status: "Placed",
        razorpayOrderId,
        razorpayPaymentId,
        createdAt: pendingOrder.createdAt || FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      transaction.delete(pendingReference);
    });

    let notificationWarning;
    if (!alreadyProcessed) {
      const notifications = await sendCustomerNotifications({
        db,
        messaging,
        userId: user.uid,
        email: record.customerEmail,
        phone: record.customerPhone || record.deliveryAddress?.phone,
        displayName: record.customerName,
        title: "Order placed",
        body: `Your order ${orderId} has been placed.`,
        data: { type: "order_status", orderId, status: "Placed" },
        templateParams: {
          order_id: orderId,
          order_status: "Placed",
          customer_name: record.customerName || "",
          order_total: String((record.totalPaise || 0) / 100),
        },
      });
      notificationWarning = notifications.warnings.join(" ");
    }

    return res.status(200).json({
      orderId,
      status: "Placed",
      alreadyProcessed,
      notificationWarning: notificationWarning || undefined,
    });
  } catch (error) {
    return sendApiError(res, error);
  }
}
