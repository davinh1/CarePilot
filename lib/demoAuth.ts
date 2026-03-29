export type DemoSession = {
  email: string;
  name: string;
};

type DemoSessionPayload = DemoSession & {
  exp: number;
};

type DemoAuthConfig = {
  email: string;
  password: string;
  name: string;
  secret: string;
};

export const DEMO_SESSION_COOKIE = "carepilot_demo_session";
const DEMO_SESSION_DURATION_SECONDS = 60 * 60 * 12;

function getEnvValue(key: string, fallback: string) {
  const value = process.env[key]?.trim();
  return value && value.length > 0 ? value : fallback;
}

export function getDemoAuthConfig(): DemoAuthConfig {
  return {
    email: getEnvValue("DEMO_AUTH_EMAIL", "demo@carepilot.app"),
    password: getEnvValue("DEMO_AUTH_PASSWORD", "CarePilotDemo!"),
    name: getEnvValue("DEMO_AUTH_NAME", "Demo Coordinator"),
    secret: getEnvValue(
      "DEMO_AUTH_SECRET",
      "carepilot-demo-auth-secret-change-me",
    ),
  };
}

function getSessionExpiry() {
  return Date.now() + DEMO_SESSION_DURATION_SECONDS * 1000;
}

function toBase64Url(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string) {
  let base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4 !== 0) {
    base64 += "=";
  }

  const binary = atob(base64);
  return new TextDecoder().decode(
    Uint8Array.from(binary, (character) => character.charCodeAt(0)),
  );
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(value: string) {
  if (value.length % 2 !== 0) {
    throw new Error("Invalid signature length.");
  }

  return new Uint8Array(
    value.match(/.{1,2}/g)?.map((pair) => Number.parseInt(pair, 16)) ?? [],
  );
}

async function importSigningKey(secret: string, usage: "sign" | "verify") {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );
}

async function signValue(value: string, secret: string) {
  const key = await importSigningKey(secret, "sign");
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(value),
  );
  return toHex(new Uint8Array(signature));
}

async function verifySignature(value: string, signature: string, secret: string) {
  const key = await importSigningKey(secret, "verify");
  return crypto.subtle.verify(
    "HMAC",
    key,
    fromHex(signature),
    new TextEncoder().encode(value),
  );
}

export async function createDemoSessionToken(session: DemoSession) {
  const payload: DemoSessionPayload = {
    ...session,
    exp: getSessionExpiry(),
  };
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const signature = await signValue(encodedPayload, getDemoAuthConfig().secret);
  return `${encodedPayload}.${signature}`;
}

export async function readDemoSessionToken(token?: string | null) {
  if (!token) {
    return null;
  }

  const [encodedPayload, signature] = token.split(".");
  if (!encodedPayload || !signature) {
    return null;
  }

  const isValid = await verifySignature(
    encodedPayload,
    signature,
    getDemoAuthConfig().secret,
  ).catch(() => false);

  if (!isValid) {
    return null;
  }

  let payload: DemoSessionPayload;
  try {
    payload = JSON.parse(fromBase64Url(encodedPayload)) as DemoSessionPayload;
  } catch {
    return null;
  }

  if (!payload.email || !payload.name || !payload.exp) {
    return null;
  }

  if (payload.exp <= Date.now()) {
    return null;
  }

  return {
    email: payload.email,
    name: payload.name,
  } satisfies DemoSession;
}

export function getDemoSessionCookieMaxAge() {
  return DEMO_SESSION_DURATION_SECONDS;
}

export function normalizeRedirectTarget(candidate?: string | null) {
  if (!candidate || !candidate.startsWith("/")) {
    return "/";
  }

  if (
    candidate.startsWith("/login") ||
    candidate.startsWith("/api/auth/login") ||
    candidate.startsWith("/api/auth/logout")
  ) {
    return "/";
  }

  return candidate;
}

export function credentialsMatch(email: string, password: string) {
  const config = getDemoAuthConfig();
  return (
    email.trim().toLowerCase() === config.email.toLowerCase() &&
    password === config.password
  );
}
