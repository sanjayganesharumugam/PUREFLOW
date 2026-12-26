import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";

const ADMIN_APP_NAME = "pureflow-server";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function getFirebaseAdmin() {
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const missing = [];

  if (!projectId) missing.push("FIREBASE_ADMIN_PROJECT_ID");
  if (!clientEmail) missing.push("FIREBASE_ADMIN_CLIENT_EMAIL");
  if (!privateKey) missing.push("FIREBASE_ADMIN_PRIVATE_KEY");

  if (missing.length > 0) {
    throw new Error(`Missing server environment variables: ${missing.join(", ")}`);
  }

  let app = getApps().find((candidate) => candidate.name === ADMIN_APP_NAME);
  if (!app) {
    app = initializeApp(
      {
        credential: cert({ projectId, clientEmail, privateKey }),
        projectId,
      },
      ADMIN_APP_NAME,
    );
  }

  return {
    app,
    auth: getAuth(app),
    db: getFirestore(app),
    messaging: getMessaging(app),
    FieldValue,
  };
}

export async function requireUser(req) {
  const authorization = req.headers.authorization || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    throw new ApiError(401, "A Firebase sign-in token is required.");
  }

  const { auth, db } = getFirebaseAdmin();
  let decodedToken;
  try {
    decodedToken = await auth.verifyIdToken(token);
  } catch (error) {
    console.error("Firebase token verification failed.", error);
    throw new ApiError(401, "The sign-in token is invalid or expired.");
  }

  const profileSnapshot = await db
    .collection("users")
    .doc(decodedToken.uid)
    .get();
  if (!profileSnapshot.exists) {
    throw new ApiError(403, "The signed-in user has no account profile.");
  }

  return {
    uid: decodedToken.uid,
    profile: profileSnapshot.data(),
    auth,
    db,
  };
}

export function sendApiError(res, error) {
  if (error instanceof ApiError) {
    return res.status(error.status).json({ error: error.message });
  }

  console.error("Unhandled API error.", error);
  return res.status(500).json({ error: "The server could not complete the request." });
}
