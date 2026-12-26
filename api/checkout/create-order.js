import {
  ApiError,
  getFirebaseAdmin,
  requireUser,
  sendApiError,
} from "../_lib/firebaseAdmin.js";
import { priceCart, validateCartItems } from "../_lib/orderPricing.js";
import {
  createRazorpayOrder,
  getRazorpayCredentials,
} from "../_lib/razorpay.js";
import { validateDeliveryAddress } from "../_lib/deliveryAddress.js";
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
    const cartItems = validateCartItems(req.body?.items);
    const deliveryAddress = validateDeliveryAddress(req.body?.deliveryAddress);
    const { db } = user;

    const productSnapshots = await Promise.all(
      cartItems.map(({ productId }) =>
        db.collection("products").doc(productId).get(),
      ),
    );
    const productsById = new Map(
      productSnapshots.map((snapshot, index) => [
        cartItems[index].productId,
        snapshot.exists ? snapshot.data() : null,
      ]),
    );

    const wholesalePricesById = new Map();
    if (user.profile.role === "dealer") {
      const priceSnapshots = await Promise.all(
        cartItems.map(({ productId }) =>
          db.collection("wholesalePrices").doc(productId).get(),
        ),
      );
      priceSnapshots.forEach((snapshot, index) => {
        wholesalePricesById.set(
          cartItems[index].productId,
          snapshot.exists ? snapshot.data() : null,
        );
      });
    }

    const pricedCart = priceCart({
      items: cartItems,
      profile: user.profile,
      productsById,
      wholesalePricesById,
    });
    const credentials = getRazorpayCredentials();
    const { FieldValue } = getFirebaseAdmin();
    const pendingReference = db.collection("pendingOrders").doc();
    const orderId = pendingReference.id;

    await pendingReference.create({
      orderId,
      customerUid: user.uid,
      customerEmail: user.profile.email,
      customerName: user.profile.displayName,
      customerPhone: user.profile.phone || null,
      deliveryAddress,
      userRole: user.profile.role,
      dealerUid: user.profile.role === "dealer" ? user.uid : null,
      items: pricedCart.items,
      totalPaise: pricedCart.totalPaise,
      currency: "INR",
      status: "CreatingPayment",
      createdAt: FieldValue.serverTimestamp(),
    });

    try {
      const paymentOrder = await createRazorpayOrder(
        pricedCart.totalPaise,
        orderId,
        credentials,
      );
      if (
        typeof paymentOrder.id !== "string" ||
        paymentOrder.amount !== pricedCart.totalPaise ||
        paymentOrder.currency !== "INR"
      ) {
        throw new ApiError(
          502,
          "The payment provider returned an unexpected order.",
        );
      }

      await pendingReference.update({
        razorpayOrderId: paymentOrder.id,
        status: "PaymentPending",
        updatedAt: FieldValue.serverTimestamp(),
      });

      return res.status(201).json({
        orderId,
        razorpayOrderId: paymentOrder.id,
        amount: pricedCart.totalPaise,
        currency: "INR",
        keyId: credentials.keyId,
      });
    } catch (error) {
      try {
        await pendingReference.update({
          status: "PaymentSetupFailed",
          updatedAt: FieldValue.serverTimestamp(),
        });
      } catch (updateError) {
        console.error("Could not mark the pending order as failed.", updateError);
      }
      throw error;
    }
  } catch (error) {
    return sendApiError(res, error);
  }
}
