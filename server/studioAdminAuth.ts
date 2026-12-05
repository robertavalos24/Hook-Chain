import fs from "fs";
import path from "path";
import { applicationDefault, cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

/**
 * Stable Firebase Auth uid for the studio PIN session.
 * Authorization is the custom claim `{ admin: true }`, which firestore.rules checks.
 * The uid is not a person's login and is never accepted without a valid PIN session.
 */
export const STUDIO_ADMIN_AUTH_UID = "hook-chain-studio-admin";

export const NAMED_FIRESTORE_DATABASE_ID =
  "ai-studio-hookandchain-6365ff2c-ba3b-4dcb-9bea-7a2afcd350e4";

export interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  apiKey?: string;
  authDomain?: string;
  appId?: string;
}

export function readFirebaseAppletConfig(): FirebaseAppletConfig {
  const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
  if (!fs.existsSync(cfgPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(cfgPath, "utf8"));
  } catch (err: any) {
    console.warn("[Firebase Admin] Could not read firebase-applet-config.json:", err?.message || err);
    return {};
  }
}

function readServiceAccountFromEnv(): { projectId?: string; credential: ReturnType<typeof cert> } | null {
  const inline = (
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
    process.env.FIREBASE_SERVICE_ACCOUNT ||
    ""
  ).trim();

  const tryParse = (raw: string) => {
    const parsed = JSON.parse(raw);
    if (!parsed?.private_key || !parsed?.client_email) return null;
    return {
      projectId: typeof parsed.project_id === "string" ? parsed.project_id : undefined,
      credential: cert(parsed)
    };
  };

  if (inline.startsWith("{")) {
    try {
      const fromInline = tryParse(inline);
      if (fromInline) return fromInline;
    } catch (err: any) {
      console.warn("[Firebase Admin] FIREBASE_SERVICE_ACCOUNT_JSON could not be parsed:", err?.message || err);
    }
  }

  const keyPath = (process.env.GOOGLE_APPLICATION_CREDENTIALS || "").trim();
  if (keyPath && fs.existsSync(keyPath)) {
    try {
      const fromFile = tryParse(fs.readFileSync(keyPath, "utf8"));
      if (fromFile) return fromFile;
    } catch (_) {
      // Application default credentials remain the Cloud Run path.
    }
  }

  return null;
}

/**
 * One Admin app for Firestore and custom-token minting.
 * A service-account JSON key signs tokens locally. On Cloud Run, application
 * default credentials sign through IAM (`iam.serviceAccounts.signBlob`), which
 * requires roles/iam.serviceAccountTokenCreator on the runtime service account.
 */
export function getAdminApp(): App {
  const existing = getApps();
  if (existing.length > 0) return existing[0];

  const cfg = readFirebaseAppletConfig();
  const fromKey = readServiceAccountFromEnv();
  const projectId =
    cfg.projectId ||
    fromKey?.projectId ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    process.env.GCLOUD_PROJECT;

  if (!projectId) {
    throw new Error("Firebase project id is not configured.");
  }

  return initializeApp({
    credential: fromKey?.credential || applicationDefault(),
    projectId,
    storageBucket: cfg.storageBucket
  });
}

export function describeCustomTokenError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err || "unknown error");
  if (/signBlob|iam\.serviceAccounts|iam\.serviceAccountTokenCreator|Permission ['"]?iam/i.test(message)) {
    return (
      message +
      " The Cloud Run service account must have roles/iam.serviceAccountTokenCreator on itself before createCustomToken can sign."
    );
  }
  return message;
}

/**
 * Mints a Firebase custom token with `{ admin: true }`.
 * Callers must already have checked the studio PIN session. This function does not.
 */
export async function mintStudioAdminCustomToken(): Promise<string> {
  const adminAuth = getAuth(getAdminApp());
  return adminAuth.createCustomToken(STUDIO_ADMIN_AUTH_UID, { admin: true });
}
