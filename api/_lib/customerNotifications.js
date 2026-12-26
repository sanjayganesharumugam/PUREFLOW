import { sendPushToUser } from "./pushNotifications.js";

export function normalizePhoneForSms(phone) {
  if (typeof phone !== "string" || !phone.trim()) {
    return null;
  }

  const cleaned = phone.trim().replace(/[\s()-]/g, "");
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^91\d{10}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^\d{10}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  return null;
}

export async function sendCustomerNotifications({
  db,
  messaging,
  userId,
  email,
  phone,
  displayName,
  title,
  body,
  data,
  templateParams = {},
}) {
  const warnings = [];
  let pushSent = 0;
  let emailSent = false;
  let smsSent = false;

  try {
    const result = await sendPushToUser({
      db,
      messaging,
      userId,
      title,
      body,
      data,
    });
    pushSent = result.sent;
    if (pushSent === 0) {
      warnings.push("No Android device is registered for push notifications.");
    }
  } catch (error) {
    console.error("Could not send a customer push notification.", error);
    warnings.push("Push notification could not be sent.");
  }

  const emailConfig = {
    serviceId: process.env.EMAILJS_SERVICE_ID,
    templateId: process.env.EMAILJS_TEMPLATE_ID,
    publicKey: process.env.EMAILJS_PUBLIC_KEY,
    privateKey: process.env.EMAILJS_PRIVATE_KEY,
  };
  if (!email || Object.values(emailConfig).some((value) => !value)) {
    warnings.push("Email notification needs a customer email and EmailJS settings.");
  } else {
    try {
      const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: emailConfig.serviceId,
          template_id: emailConfig.templateId,
          user_id: emailConfig.publicKey,
          accessToken: emailConfig.privateKey,
          template_params: {
            to_email: email,
            to_name: displayName || "",
            message: body,
            ...templateParams,
          },
        }),
      });
      if (!response.ok) {
        throw new Error(`EmailJS returned HTTP ${response.status}.`);
      }
      emailSent = true;
    } catch (error) {
      console.error("Could not send the customer email notification.", error);
      warnings.push("Email notification could not be sent.");
    }
  }

  const textBeeKey = process.env.TEXTBEE_API_KEY;
  const textBeeDeviceId = process.env.TEXTBEE_DEVICE_ID;
  const internationalPhone = normalizePhoneForSms(phone);
  if (!internationalPhone) {
    warnings.push("SMS notification needs a valid international customer phone.");
  } else if (!textBeeKey || !textBeeDeviceId) {
    warnings.push("SMS notification needs TextBee API and device settings.");
  } else {
    try {
      const response = await fetch(
        "https://api.textbee.dev/api/v1/gateway/send-sms",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": textBeeKey,
          },
          body: JSON.stringify({
            recipients: [internationalPhone],
            message: body,
            deviceId: textBeeDeviceId,
          }),
        },
      );
      if (!response.ok) {
        throw new Error(`TextBee returned HTTP ${response.status}.`);
      }
      smsSent = true;
    } catch (error) {
      console.error("Could not send the customer SMS notification.", error);
      warnings.push("SMS notification could not be sent.");
    }
  }

  return { pushSent, emailSent, smsSent, warnings };
}
