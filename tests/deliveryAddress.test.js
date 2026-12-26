import assert from "node:assert/strict";
import test from "node:test";
import { validateDeliveryAddress } from "../api/_lib/deliveryAddress.js";
import { isValidDeliveryAddress } from "../src/data/deliveryAddress.js";

const validAddress = {
  name: "Asha Kumar",
  phone: "9876543210",
  address: "12 Lake View Road",
  city: "Pune",
  state: "Maharashtra",
  pinCode: "411001",
  location: { latitude: 18.5204, longitude: 73.8567 },
};

test("checkout delivery details accept a valid optional map pin", () => {
  assert.equal(isValidDeliveryAddress(validAddress), true);
  assert.deepEqual(validateDeliveryAddress(validAddress), validAddress);
});

test("checkout delivery details require a 10-digit phone and 6-digit PIN", () => {
  assert.throws(
    () => validateDeliveryAddress({ ...validAddress, phone: "+91 9876543210" }),
    /10-digit phone/,
  );
  assert.throws(
    () => validateDeliveryAddress({ ...validAddress, pinCode: "41101" }),
    /6-digit PIN/,
  );
});

test("checkout delivery details accept legacy-free text address without a map pin", () => {
  const { location, ...addressWithoutPin } = validAddress;
  assert.equal(
    isValidDeliveryAddress(addressWithoutPin),
    true,
  );
  assert.equal(isValidDeliveryAddress({ ...addressWithoutPin, location: null }), true);
  assert.equal(validateDeliveryAddress(addressWithoutPin).location, null);
  assert.equal(validateDeliveryAddress({ ...addressWithoutPin, location: null }).location, null);
});

test("checkout delivery details reject invalid map coordinates", () => {
  assert.throws(
    () =>
      validateDeliveryAddress({
        ...validAddress,
        location: { latitude: 91, longitude: 0 },
      }),
    /map pin is invalid/,
  );
});
