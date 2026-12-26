import { Capacitor } from "@capacitor/core";

export async function registerPushNotifications(authUser) {
  if (!Capacitor.isNativePlatform()) {
    throw new Error("Push notifications are available in the Android app.");
  }

  const { PushNotifications } = await import("@capacitor/push-notifications");
  const permission = await PushNotifications.requestPermissions();
  if (permission.receive !== "granted") {
    throw new Error("Allow notifications in Android settings to enable alerts.");
  }

  let resolveRegistration;
  let rejectRegistration;
  const registration = new Promise((resolve, reject) => {
    resolveRegistration = resolve;
    rejectRegistration = reject;
  });
  const registrationListener = await PushNotifications.addListener(
    "registration",
    ({ value }) => resolveRegistration(value),
  );
  let timeoutId;
  let errorListener;

  try {
    errorListener = await PushNotifications.addListener(
      "registrationError",
      (error) =>
        rejectRegistration(new Error(error.error || "Push registration failed.")),
    );
    const registrationResult = Promise.race([
      registration,
      new Promise((_, reject) => {
        timeoutId = window.setTimeout(
          () =>
            reject(
              new Error(
                "Push registration timed out. Check Firebase Android setup.",
              ),
            ),
          20000,
        );
      }),
    ]);
    await PushNotifications.register();
    const token = await registrationResult;
    const idToken = await authUser.getIdToken();
    const response = await fetch("/api/notifications/register-device", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ token }),
    });
    let result;
    try {
      result = await response.json();
    } catch (error) {
      console.error("Push registration API returned an unreadable response.", error);
      throw new Error("The push registration service returned an invalid response.");
    }
    if (!response.ok) {
      throw new Error(result.error || "This device could not be registered.");
    }

    return "Push notifications are enabled on this Android device.";
  } finally {
    window.clearTimeout(timeoutId);
    await registrationListener.remove();
    if (errorListener) {
      await errorListener.remove();
    }
  }
}
