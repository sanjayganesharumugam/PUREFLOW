import { getFirebaseAdmin } from "../api/_lib/firebaseAdmin.js";
import { products } from "../src/data/products.js";

async function seedMissingProducts() {
  const { app, db, FieldValue } = getFirebaseAdmin();

  try {
    const references = products.map((product) =>
      db.collection("products").doc(product.id),
    );
    const existingProducts = await db.getAll(...references);
    const batch = db.batch();
    let addedCount = 0;

    products.forEach((product, index) => {
      if (existingProducts[index].exists) {
        return;
      }

      batch.create(references[index], {
        ...product,
        imageUrl: product.imageUrl || null,
        active: true,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      addedCount += 1;
    });

    if (addedCount > 0) {
      await batch.commit();
    }

    console.log(
      `Added ${addedCount} demo products; left ${products.length - addedCount} existing products unchanged.`,
    );
  } finally {
    await app.delete();
  }
}

seedMissingProducts().catch((error) => {
  console.error("Could not seed Firestore demo products.", error);
  process.exitCode = 1;
});
