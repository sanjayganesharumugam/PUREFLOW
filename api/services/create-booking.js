import {
  ApiError,
  getFirebaseAdmin,
  requireUser,
  sendApiError,
} from "../_lib/firebaseAdmin.js";
import { validateServiceBooking } from "../_lib/serviceWorkflow.js";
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
    if (user.profile.role !== "customer" || user.profile.status !== "active") {
      throw new ApiError(403, "An active customer account is required.");
    }

    const booking = validateServiceBooking(req.body);
    const { FieldValue, messaging } = getFirebaseAdmin();
    const bookingReference = user.db.collection("serviceBookings").doc();
    await bookingReference.create({
      ...booking,
      customerUid: user.uid,
      customerName: user.profile.displayName,
      customerEmail: user.profile.email,
      status: "Requested",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const notifications = await sendCustomerNotifications({
      db: user.db,
      messaging,
      userId: user.uid,
      email: user.profile.email,
      phone: booking.phone,
      displayName: user.profile.displayName,
      title: "Service request received",
      body: `Your ${booking.serviceType} service request has been received.`,
      data: {
        type: "service_booking",
        bookingId: bookingReference.id,
        status: "Requested",
      },
      templateParams: {
        booking_id: bookingReference.id,
        service_status: "Requested",
        customer_name: user.profile.displayName || "",
      },
    });

    return res.status(201).json({
      bookingId: bookingReference.id,
      notificationWarning: notifications.warnings.join(" ") || undefined,
    });
  } catch (error) {
    return sendApiError(res, error);
  }
}
