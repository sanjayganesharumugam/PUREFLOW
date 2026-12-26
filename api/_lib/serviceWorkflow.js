import { ApiError } from "./firebaseAdmin.js";

const serviceTypes = new Set(["installation", "repair", "maintenance"]);
const serviceTransitions = {
  Requested: ["Scheduled", "Cancelled"],
  Scheduled: ["Completed", "Cancelled"],
  Completed: [],
  Cancelled: [],
};

export function validateServiceBooking(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ApiError(400, "A service booking is required.");
  }

  const {
    serviceType,
    phone,
    address,
    location = null,
    preferredDate,
    notes = "",
  } = input;
  const phoneDigits = typeof phone === "string" ? phone.replace(/\D/g, "") : "";

  if (!serviceTypes.has(serviceType)) {
    throw new ApiError(400, "Choose a valid service type.");
  }
  if (
    typeof phone !== "string" ||
    !/^\+?[0-9\s()-]{8,20}$/.test(phone.trim()) ||
    phoneDigits.length < 8 ||
    phoneDigits.length > 15
  ) {
    throw new ApiError(400, "Enter a valid contact phone number.");
  }
  if (
    typeof address !== "string" ||
    address.trim().length < 5 ||
    address.trim().length > 500
  ) {
    throw new ApiError(400, "Enter a service address of up to 500 characters.");
  }
  if (
    typeof preferredDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) ||
    Number.isNaN(Date.parse(`${preferredDate}T00:00:00.000Z`)) ||
    new Date(`${preferredDate}T00:00:00.000Z`).toISOString().slice(0, 10) !==
      preferredDate
  ) {
    throw new ApiError(400, "Choose a valid preferred service date.");
  }
  if (typeof notes !== "string" || notes.trim().length > 1000) {
    throw new ApiError(400, "Notes must be 1,000 characters or fewer.");
  }
  if (
    location !== null &&
    (!location ||
      typeof location !== "object" ||
      !Number.isFinite(location.latitude) ||
      !Number.isFinite(location.longitude) ||
      location.latitude < -90 ||
      location.latitude > 90 ||
      location.longitude < -180 ||
      location.longitude > 180)
  ) {
    throw new ApiError(400, "The selected map location is invalid.");
  }

  return {
    serviceType,
    phone: phone.trim(),
    address: address.trim(),
    location,
    preferredDate,
    notes: notes.trim(),
  };
}

export function getNextServiceStatuses(status) {
  return serviceTransitions[status] || [];
}

export function validateServiceStatusTransition(currentStatus, nextStatus) {
  if (!getNextServiceStatuses(currentStatus).includes(nextStatus)) {
    throw new ApiError(
      409,
      `A service booking cannot move from ${currentStatus} to ${nextStatus}.`,
    );
  }
}
