import {
  ApiError,
  getFirebaseAdmin,
  requireUser,
  sendApiError,
} from "../_lib/firebaseAdmin.js";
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

    const { uid, decision } = req.body || {};
    if (
      typeof uid !== "string" ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(uid) ||
      !["approve", "reject"].includes(decision)
    ) {
      throw new ApiError(400, "A valid dealer ID and decision are required.");
    }

    const { FieldValue } = getFirebaseAdmin();
    const dealerReference = admin.db.collection("users").doc(uid);
    await admin.db.runTransaction(async (transaction) => {
      const dealerSnapshot = await transaction.get(dealerReference);
      if (!dealerSnapshot.exists) {
        throw new ApiError(404, "The dealer account could not be found.");
      }

      const dealer = dealerSnapshot.data();
      if (dealer.role !== "dealer" || dealer.status !== "pending") {
        throw new ApiError(409, "This account is not a pending dealer.");
      }

      transaction.update(dealerReference, {
        status: decision === "approve" ? "approved" : "rejected",
        reviewedBy: admin.uid,
        reviewedAt: FieldValue.serverTimestamp(),
      });
    });

    return res.status(200).json({
      uid,
      status: decision === "approve" ? "approved" : "rejected",
    });
  } catch (error) {
    return sendApiError(res, error);
  }
}
