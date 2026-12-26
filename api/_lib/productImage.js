import { ApiError } from "./firebaseAdmin.js";

export function normalizeCloudinaryImageUrl(value) {
  if (value === "" || value === null) {
    return null;
  }
  if (typeof value !== "string" || value.length > 2048) {
    throw new ApiError(400, "The image URL must be a valid Cloudinary URL.");
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new ApiError(400, "The image URL must be a valid Cloudinary URL.");
  }

  if (
    url.protocol !== "https:" ||
    url.hostname !== "res.cloudinary.com" ||
    url.username ||
    url.password
  ) {
    throw new ApiError(400, "Use a secure URL hosted on res.cloudinary.com.");
  }

  return url.toString();
}
