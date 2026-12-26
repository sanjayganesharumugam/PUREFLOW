import { createHash } from "node:crypto";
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
    const user = await requireUser(req);
    const token = req.body?.token;
    if (
      typeof token !== "string" ||
      token.trim().length < 20 ||
      token.length > 4096
    ) {
      throw new ApiError(400, "A valid push notification token is required.");
    }

    const normalizedToken = token.trim();
    const deviceId = createHash("sha256")
      .update(normalizedToken)
      .digest("hex");
    const { FieldValue } = getFirebaseAdmin();
    await user.db
      .collection("users")
      .doc(user.uid)
      .collection("devices")
      .doc(deviceId)
      .set({
        token: normalizedToken,
        platform: "android",
        updatedAt: FieldValue.serverTimestamp(),
      });

    return res.status(201).json({ registered: true });
  } catch (error) {
    return sendApiError(res, error);
  }
}
