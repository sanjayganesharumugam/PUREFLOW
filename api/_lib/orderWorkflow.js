import { ApiError } from "./firebaseAdmin.js";
import { ORDER_STATUS_TRANSITIONS } from "../../src/data/orderStatuses.js";

export function validateOrderStatusTransition(currentStatus, nextStatus) {
  if (!Object.hasOwn(ORDER_STATUS_TRANSITIONS, currentStatus)) {
    throw new ApiError(409, "The order has an unknown current status.");
  }
  if (!ORDER_STATUS_TRANSITIONS[currentStatus].includes(nextStatus)) {
    throw new ApiError(
      409,
      `The order cannot move from ${currentStatus} to ${nextStatus}.`,
    );
  }
}
