import assert from "node:assert/strict";
import test from "node:test";
import { normalizeCloudinaryImageUrl } from "../api/_lib/productImage.js";

test("product image URLs must use HTTPS on Cloudinary", () => {
  assert.equal(
    normalizeCloudinaryImageUrl(
      "https://res.cloudinary.com/pureflow/image/upload/purifier.jpg",
    ),
    "https://res.cloudinary.com/pureflow/image/upload/purifier.jpg",
  );
  assert.equal(normalizeCloudinaryImageUrl(""), null);
  assert.equal(normalizeCloudinaryImageUrl(null), null);
  assert.throws(
    () => normalizeCloudinaryImageUrl("http://res.cloudinary.com/image.jpg"),
    /secure URL/,
  );
  assert.throws(
    () => normalizeCloudinaryImageUrl("https://example.com/image.jpg"),
    /res.cloudinary.com/,
  );
});
