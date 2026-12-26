import { getFirebaseAdmin } from "../api/_lib/firebaseAdmin.js";
import {
  DEFAULT_DEALER_DISCOUNT_PERCENT,
  getDefaultWholesalePrice,
} from "../src/data/pricing.js";
import { products } from "../src/data/products.js";

async function seedMissingProducts() {
  const { app, db, FieldValue } = getFirebaseAdmin();

  try {
    const references = products.map((product) =>
      db.collection("products").doc(product.id),
    );
    const existingProducts = await db.getAll(...references);
    let batch = db.batch();
    let addedCount = 0;
    let wholesaleAddedCount = 0;

    products.forEach((product, index) => {
      if (!existingProducts[index].exists) {
        batch.create(references[index], {
          ...product,
          imageUrl: product.imageUrl || null,
          active: true,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        addedCount += 1;
      }
    });

    if (addedCount > 0) {
      await batch.commit();
    }

    const activeProducts = products
      .map((product, index) => ({
        product,
        retailProduct: existingProducts[index].exists
          ? existingProducts[index].data()
          : product,
      }))
      .filter(({ retailProduct }) => retailProduct.active !== false);
    const wholesaleReferences = activeProducts.map(({ product }) =>
      db.collection("wholesalePrices").doc(product.id),
    );
    const existingWholesalePrices = await db.getAll(...wholesaleReferences);
    batch = db.batch();
    activeProducts.forEach(({ product, retailProduct }, index) => {
      if (existingWholesalePrices[index].exists) {
        return;
      }

      if (
        !Number.isSafeInteger(retailProduct.price) ||
        retailProduct.price < 2
      ) {
        throw new Error(`Product ${product.id} has an invalid retail price.`);
      }

      batch.create(wholesaleReferences[index], {
        productId: product.id,
        price: getDefaultWholesalePrice(retailProduct.price),
        discountPercent: DEFAULT_DEALER_DISCOUNT_PERCENT,
        updatedAt: FieldValue.serverTimestamp(),
      });
      wholesaleAddedCount += 1;
    });

    if (wholesaleAddedCount > 0) {
      await batch.commit();
    }

    console.log(
      `Added ${addedCount} demo products; left ${products.length - addedCount} existing products unchanged.`,
    );
    console.log(
      `Added ${wholesaleAddedCount} initial dealer prices at ${DEFAULT_DEALER_DISCOUNT_PERCENT}% below retail; left ${activeProducts.length - wholesaleAddedCount} existing wholesale prices unchanged.`,
    );
  } finally {
    await app.delete();
  }
}

seedMissingProducts().catch((error) => {
  console.error("Could not seed Firestore catalog and dealer prices.", error);
  process.exitCode = 1;
});
