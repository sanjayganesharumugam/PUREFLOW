import assert from "node:assert/strict";
import test from "node:test";
import {
  getNextServiceStatuses,
  validateServiceBooking,
  validateServiceStatusTransition,
} from "../api/_lib/serviceWorkflow.js";

test("service bookings require valid customer contact and request details", () => {
  const booking = validateServiceBooking({
    serviceType: "repair",
    phone: "+91 98765 43210",
    address: "22 Lake View Road, Pune",
    location: { latitude: 18.5204, longitude: 73.8567 },
    preferredDate: "2099-12-31",
    notes: "Filter issue",
  });

  assert.equal(booking.serviceType, "repair");
  assert.equal(booking.phone, "+91 98765 43210");
  assert.deepEqual(booking.location, { latitude: 18.5204, longitude: 73.8567 });
  assert.throws(
    () =>
      validateServiceBooking({
        serviceType: "repair",
        phone: "call me",
        address: "22 Lake View Road",
        preferredDate: "2099-12-31",
      }),
    /valid contact phone number/,
  );
});

test("service booking statuses only follow supported transitions", () => {
  assert.deepEqual(getNextServiceStatuses("Requested"), ["Scheduled", "Cancelled"]);
  assert.deepEqual(getNextServiceStatuses("Scheduled"), ["Completed", "Cancelled"]);
  assert.deepEqual(getNextServiceStatuses("Completed"), []);
  assert.throws(
    () => validateServiceStatusTransition("Requested", "Completed"),
    /cannot move/,
  );
});
