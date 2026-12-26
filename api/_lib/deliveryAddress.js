import { ApiError } from "./firebaseAdmin.js";
import { getDeliveryAddressError } from "../../src/data/deliveryAddress.js";

export function validateDeliveryAddress(address) {
  const error = getDeliveryAddressError(address);
  if (error) {
    throw new ApiError(400, error);
  }

  return {
    name: address.name.trim(),
    phone: address.phone,
    address: address.address.trim(),
    city: address.city.trim(),
    state: address.state.trim(),
    pinCode: address.pinCode,
    location: address.location
      ? {
          latitude: address.location.latitude,
          longitude: address.location.longitude,
        }
      : null,
  };
}
