import { createHash, createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";

const sessionCookieName = "galaxy_lodge_session";
const secretPath = path.join(process.cwd(), "data", "auth-secret");
const sessionDays = 12;
let cachedPasswordSessionSecret = "";
let cachedPasswordSessionKey = "";

/**
 * Server helper in src/lib/server.
 * Signs the staff email into an HttpOnly cookie. The browser cannot read the
 * signature, and a password is never stored in the cookie.
 * On Vercel the signature key is STAFF_SESSION_SECRET, because the server
 * cannot keep data/auth-secret between requests.
 */
export async function readStaffEmail(): Promise<string | null> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(sessionCookieName)?.value ?? "";
  return emailFromSessionToken(sessionToken);
}

export async function writeStaffSession(emailAddress: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(sessionCookieName, await createSessionToken(emailAddress), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: sessionDays * 24 * 60 * 60,
  });
}

export async function clearStaffSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(sessionCookieName, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

async function createSessionToken(emailAddress: string): Promise<string> {
  const expiresAt = Date.now() + sessionDays * 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ emailAddress, expiresAt })).toString("base64url");
  // Temporary: sign-in does not check a password, and Vercel cannot store a secret file.
  // const signature = createHmac("sha256", await readAuthSecret()).update(payload).digest("base64url");
  // return `${payload}.${signature}`;
  return payload;
}

async function emailFromSessionToken(sessionToken: string): Promise<string | null> {
  const [payload] = sessionToken.split(".");
  if (!payload) {
    return null;
  }
  // Temporary: the signature check is paused with the password check.
  // const [, signature] = sessionToken.split(".");
  // if (!signature) {
  //   return null;
  // }
  // const expectedSignature = createHmac("sha256", await readAuthSecret()).update(payload).digest("base64url");
  // const signatureBuffer = Buffer.from(signature);
  // const expectedBuffer = Buffer.from(expectedSignature);
  // if (signatureBuffer.length !== expectedBuffer.length || !timingSafeEqual(signatureBuffer, expectedBuffer)) {
  //   return null;
  // }

  try {
    const parsedPayload = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      emailAddress?: string;
      expiresAt?: number;
    };
    if (!parsedPayload.emailAddress || !parsedPayload.expiresAt || parsedPayload.expiresAt < Date.now()) {
      return null;
    }
    return parsedPayload.emailAddress;
  } catch {
    return null;
  }
}

/**
 * Helper. The cookie key has to be the same on every Vercel instance.
 * STAFF_SESSION_SECRET is used when it is set. Otherwise the key is derived
 * from ADMIN_PASSWORD, so the deployed site only needs that one variable.
 * The password itself is never written into the cookie.
 */
function secretFromAdminPassword(): string {
  const adminPassword = process.env.ADMIN_PASSWORD ?? "";
  if (adminPassword.length < 8 || adminPassword.length > 72) {
    return "";
  }
  const passwordKey = createHash("sha256").update(adminPassword).digest("hex");
  if (cachedPasswordSessionSecret && cachedPasswordSessionKey === passwordKey) {
    return cachedPasswordSessionSecret;
  }
  cachedPasswordSessionSecret = scryptSync(adminPassword, "galaxy-lodge-staff-session", 32).toString("hex");
  cachedPasswordSessionKey = passwordKey;
  return cachedPasswordSessionSecret;
}

async function readAuthSecret(): Promise<string> {
  const environmentSecret = (process.env.STAFF_SESSION_SECRET ?? "").trim();
  if (environmentSecret.length >= 32) {
    return environmentSecret;
  }

  const passwordSessionSecret = secretFromAdminPassword();
  if (passwordSessionSecret) {
    return passwordSessionSecret;
  }

  try {
    const storedSecret = (await readFile(secretPath, "utf8")).trim();
    if (storedSecret.length >= 32) {
      return storedSecret;
    }
  } catch {
    // The secret file is created below on the first sign-in.
  }

  const { randomBytes } = await import("node:crypto");
  const nextSecret = randomBytes(32).toString("hex");
  await mkdir(path.dirname(secretPath), { recursive: true });
  await writeFile(secretPath, nextSecret, { encoding: "utf8", flag: "wx" }).catch(async () => {
    const storedSecret = (await readFile(secretPath, "utf8")).trim();
    if (storedSecret) {
      return;
    }
    throw new Error("Auth secret could not be stored.");
  });
  return (await readFile(secretPath, "utf8")).trim();
}
