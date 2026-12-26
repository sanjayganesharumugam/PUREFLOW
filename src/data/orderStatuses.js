export const ORDER_STATUS_TRANSITIONS = {
  Placed: ["Confirmed", "Cancelled"],
  Confirmed: ["Shipped", "Cancelled"],
  Shipped: ["Delivered"],
  Delivered: [],
  Cancelled: [],
};

export function getNextOrderStatuses(currentStatus) {
  return ORDER_STATUS_TRANSITIONS[currentStatus] || [];
}
