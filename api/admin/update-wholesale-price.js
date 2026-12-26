import {
  ApiError,
  getFirebaseAdmin,
  requireUser,
  sendApiError,
} from "../_lib/firebaseAdmin.js";
import {
  calculateWholesaleDiscountPercent,
  validateWholesalePrice,
} from "../_lib/wholesalePrice.js";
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

    const { productId, price } = req.body || {};
    if (
      typeof productId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(productId)
    ) {
      throw new ApiError(400, "A valid product ID is required.");
    }
    const { FieldValue } = getFirebaseAdmin();
    const productSnapshot = await admin.db
      .collection("products")
      .doc(productId)
      .get();
    if (!productSnapshot.exists || productSnapshot.data().active !== true) {
      throw new ApiError(404, "The active product could not be found.");
    }
    const validatedPrice = validateWholesalePrice(
      price,
      productSnapshot.data().price,
    );

    await admin.db.collection("wholesalePrices").doc(productId).set({
      productId,
      price: validatedPrice,
      discountPercent: calculateWholesaleDiscountPercent(
        productSnapshot.data().price,
        validatedPrice,
      ),
      updatedBy: admin.uid,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return res.status(200).json({ productId, price: validatedPrice });
  } catch (error) {
    return sendApiError(res, error);
  }
}
