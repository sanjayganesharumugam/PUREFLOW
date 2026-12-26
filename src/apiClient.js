export const API_BASE_URL = "https://pureflow-app-rouge.vercel.app";

export function getApiUrl(path) {
  if (typeof path !== "string" || !path.startsWith("/api/")) {
    throw new Error("API requests must use a /api/ endpoint.");
  }

  const url = new URL(path, API_BASE_URL);
  if (url.origin !== API_BASE_URL || !url.pathname.startsWith("/api/")) {
    throw new Error("API requests must use the configured PureFlow server.");
  }
  return url.toString();
}

export async function postApiRequest(path, token, payload) {
  const response = await fetch(getApiUrl(path), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  let result;
  try {
    result = await response.json();
  } catch (error) {
    console.error("API returned an unreadable response.", error);
    throw new Error("The PureFlow server returned an invalid response.");
  }

  if (!response.ok) {
    throw new Error(result.error || "The request could not be completed.");
  }

  return result;
}
