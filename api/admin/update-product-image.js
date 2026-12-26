import {
  ApiError,
  getFirebaseAdmin,
  requireUser,
  sendApiError,
} from "../_lib/firebaseAdmin.js";
import { normalizeCloudinaryImageUrl } from "../_lib/productImage.js";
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

    const { productId, imageUrl } = req.body || {};
    if (
      typeof productId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(productId)
    ) {
      throw new ApiError(400, "A valid product ID is required.");
    }

    const normalizedImageUrl = normalizeCloudinaryImageUrl(imageUrl);
    const { FieldValue } = getFirebaseAdmin();
    const productReference = admin.db.collection("products").doc(productId);
    const productSnapshot = await productReference.get();
    if (!productSnapshot.exists) {
      throw new ApiError(404, "The product could not be found.");
    }

    await productReference.update({
      imageUrl: normalizedImageUrl,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return res.status(200).json({ productId, imageUrl: normalizedImageUrl });
  } catch (error) {
    return sendApiError(res, error);
  }
}
