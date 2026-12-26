import {
  ApiError,
  getFirebaseAdmin,
  requireUser,
  sendApiError,
} from "../_lib/firebaseAdmin.js";
import { validateServiceStatusTransition } from "../_lib/serviceWorkflow.js";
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
    const admin = await requireUser(req);
    if (admin.profile.role !== "admin") {
      throw new ApiError(403, "Admin access is required.");
    }

    const { bookingId, status } = req.body || {};
    if (
      typeof bookingId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(bookingId) ||
      typeof status !== "string"
    ) {
      throw new ApiError(400, "A valid booking ID and status are required.");
    }

    const { FieldValue, messaging } = getFirebaseAdmin();
    const bookingReference = admin.db.collection("serviceBookings").doc(bookingId);
    let bookingForNotification;
    await admin.db.runTransaction(async (transaction) => {
      const bookingSnapshot = await transaction.get(bookingReference);
      if (!bookingSnapshot.exists) {
        throw new ApiError(404, "The service booking could not be found.");
      }

      const booking = bookingSnapshot.data();
      validateServiceStatusTransition(booking.status, status);
      if (typeof booking.customerUid !== "string") {
        throw new ApiError(409, "The service booking has no customer to notify.");
      }
      bookingForNotification = booking;
      transaction.update(bookingReference, {
        status,
        statusUpdatedBy: admin.uid,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    const notifications = await sendCustomerNotifications({
      db: admin.db,
      messaging,
      userId: bookingForNotification.customerUid,
      email: bookingForNotification.customerEmail,
      phone: bookingForNotification.phone,
      displayName: bookingForNotification.customerName,
      title: "Service request updated",
      body: `Your service booking is now ${status}.`,
      data: { type: "service_booking", bookingId, status },
      templateParams: {
        booking_id: bookingId,
        service_status: status,
        customer_name: bookingForNotification.customerName || "",
      },
    });
    const notificationWarning = notifications.warnings.join(" ");

    return res.status(200).json({
      bookingId,
      status,
      notificationWarning: notificationWarning || undefined,
    });
  } catch (error) {
    return sendApiError(res, error);
  }
}
