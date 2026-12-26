export function getRazorpayPaymentResponse(result) {
  let response = result?.response ?? result;
  if (typeof response === "string") {
    try {
      response = JSON.parse(response);
    } catch {
      throw new Error("Razorpay returned an invalid payment response.");
    }
  }
  if (!response || typeof response !== "object" || Array.isArray(response)) {
    throw new Error("Razorpay returned an invalid payment response.");
  }
  return response;
}

export function getRazorpayErrorMessage(error, fallback) {
  const message = typeof error?.message === "string" ? error.message : "";
  if (message) {
    try {
      const parsed = JSON.parse(message);
      const description = parsed.description || parsed.error?.description;
      if (typeof description === "string" && description.trim()) {
        return description;
      }
    } catch {
      return message;
    }
    return message;
  }
  return fallback;
}
