const serviceTransitions = {
  Requested: ["Scheduled", "Cancelled"],
  Scheduled: ["Completed", "Cancelled"],
  Completed: [],
  Cancelled: [],
};

export function getNextServiceStatuses(status) {
  return serviceTransitions[status] || [];
}
