export async function sendPushToUser({
  db,
  messaging,
  userId,
  title,
  body,
  data,
}) {
  const devices = await db
    .collection("users")
    .doc(userId)
    .collection("devices")
    .get();
  const tokens = devices.docs
    .map((device) => device.data().token)
    .filter((token) => typeof token === "string" && token.length > 0);

  if (tokens.length === 0) {
    return { sent: 0 };
  }

  let sent = 0;
  for (let start = 0; start < tokens.length; start += 500) {
    const tokenBatch = tokens.slice(start, start + 500);
    const response = await messaging.sendEachForMulticast({
      tokens: tokenBatch,
      notification: { title, body },
      data,
    });
    sent += response.successCount;
  }

  return { sent };
}
