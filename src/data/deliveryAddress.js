const phonePattern = /^\d{10}$/;
const pinCodePattern = /^\d{6}$/;

export function getDeliveryAddressError(address) {
  if (!address || typeof address !== "object" || Array.isArray(address)) {
    return "Enter your delivery details.";
  }

  if (
    typeof address.name !== "string" ||
    address.name.trim().length < 1 ||
    address.name.trim().length > 100
  ) {
    return "Enter a delivery name (up to 100 characters).";
  }
  if (typeof address.phone !== "string" || !phonePattern.test(address.phone)) {
    return "Enter a 10-digit phone number.";
  }
  if (
    typeof address.address !== "string" ||
    address.address.trim().length < 5 ||
    address.address.trim().length > 500
  ) {
    return "Enter a delivery address between 5 and 500 characters.";
  }
  if (
    typeof address.city !== "string" ||
    address.city.trim().length < 2 ||
    address.city.trim().length > 100
  ) {
    return "Enter a city between 2 and 100 characters.";
  }
  if (
    typeof address.state !== "string" ||
    address.state.trim().length < 2 ||
    address.state.trim().length > 100
  ) {
    return "Enter a state between 2 and 100 characters.";
  }
  if (typeof address.pinCode !== "string" || !pinCodePattern.test(address.pinCode)) {
    return "Enter a 6-digit PIN code.";
  }

  const location = address.location;
  if (
    location !== null &&
    location !== undefined &&
    (!location ||
      typeof location !== "object" ||
      !Number.isFinite(location.latitude) ||
      !Number.isFinite(location.longitude) ||
      location.latitude < -90 ||
      location.latitude > 90 ||
      location.longitude < -180 ||
      location.longitude > 180)
  ) {
    return "The selected map pin is invalid.";
  }

  return null;
}

export function isValidDeliveryAddress(address) {
  return getDeliveryAddressError(address) === null;
}
