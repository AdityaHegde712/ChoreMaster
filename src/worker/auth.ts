import type { Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Env, SessionUser } from "./types";

export const SESSION_COOKIE_NAME = "cm_session";
export const OAUTH_STATE_COOKIE_NAME = "cm_oauth_state";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

interface SessionPayload extends SessionUser {
  exp: number;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array<ArrayBuffer> {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") +
    "=".repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

/**
 * Signs a SessionUser payload into an HMAC-SHA256 token string.
 */
export async function createSessionCookieValue(
  user: SessionUser,
  secret: string
): Promise<string> {
  const payload: SessionPayload = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const enc = new TextEncoder();
  const data = toBase64Url(enc.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sigBuffer = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  const sig = toBase64Url(new Uint8Array(sigBuffer));
  return `${data}.${sig}`;
}

/**
 * Verifies an HMAC-SHA256 session token and returns the SessionUser if valid and unexpired.
 */
export async function verifySessionCookieValue(
  token: string,
  secret: string
): Promise<SessionUser | null> {
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [data, sig] = parts;
  if (!data || !sig) return null;

  try {
    const key = await importHmacKey(secret);
    const enc = new TextEncoder();
    const sigBytes = fromBase64Url(sig);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes,
      enc.encode(data)
    );
    if (!valid) return null;

    const decoded = new TextDecoder().decode(fromBase64Url(data));
    const payload = JSON.parse(decoded) as SessionPayload;
    if (
      !payload ||
      typeof payload.id !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }

    if (payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    return {
      id: payload.id,
      name: payload.name,
      email: payload.email,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

function isHttpsRequest(c: Context): boolean {
  try {
    return new URL(c.req.url).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Extracts and verifies the authenticated user from the request's session cookie.
 */
export async function getSessionUser(
  c: Context<{ Bindings: Env }>
): Promise<SessionUser | null> {
  const token = getCookie(c, SESSION_COOKIE_NAME);
  if (!token) return null;
  return verifySessionCookieValue(token, c.env.SESSION_SECRET);
}

/**
 * Registers 1-click Google OAuth2 authentication and session routes.
 */
export function registerAuthRoutes(app: Hono<{ Bindings: Env }>): void {
  app.get("/api/auth/login", (c) => {
    const url = new URL(c.req.url);
    const state = crypto.randomUUID();
    const redirectUri = `${url.origin}/api/auth/callback`;

    setCookie(c, OAUTH_STATE_COOKIE_NAME, state, {
      httpOnly: true,
      sameSite: "Lax",
      path: "/",
      maxAge: 600,
      secure: isHttpsRequest(c),
    });

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", c.env.GOOGLE_CLIENT_ID);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("state", state);

    return c.redirect(authUrl.toString(), 302);
  });

  app.get("/api/auth/callback", async (c) => {
    const url = new URL(c.req.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const storedState = getCookie(c, OAUTH_STATE_COOKIE_NAME);

    deleteCookie(c, OAUTH_STATE_COOKIE_NAME, { path: "/" });

    if (!code || !state || !storedState || state !== storedState) {
      return c.json({ error: "Invalid OAuth state or missing code" }, 400);
    }

    const redirectUri = `${url.origin}/api/auth/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: c.env.GOOGLE_CLIENT_ID,
        client_secret: c.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return c.json({ error: "Failed to exchange OAuth token" }, 401);
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return c.json({ error: "Missing access token from OAuth provider" }, 401);
    }

    const userinfoRes = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    );

    if (!userinfoRes.ok) {
      return c.json({ error: "Failed to fetch OAuth userinfo" }, 401);
    }

    const userinfo = (await userinfoRes.json()) as {
      email?: string;
      email_verified?: boolean;
    };

    if (userinfo.email_verified !== true || typeof userinfo.email !== "string") {
      return c.json({ error: "Verified email is required" }, 403);
    }

    const dbUser = await c.env.DB.prepare(
      "SELECT id, name, email, role FROM users WHERE LOWER(email) = LOWER(?)"
    )
      .bind(userinfo.email)
      .first<SessionUser>();

    if (!dbUser) {
      return c.json({ error: "Forbidden: email is not allowlisted" }, 403);
    }

    const sessionToken = await createSessionCookieValue(
      dbUser,
      c.env.SESSION_SECRET
    );
    setCookie(c, SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "Lax",
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
      secure: isHttpsRequest(c),
    });

    return c.redirect("/", 302);
  });

  app.post("/api/auth/logout", (c) => {
    deleteCookie(c, SESSION_COOKIE_NAME, { path: "/" });
    return c.json({ ok: true });
  });

  app.get("/api/auth/me", async (c) => {
    const user = await getSessionUser(c);
    if (!user) {
      return c.json({ error: "Unauthorized" }, 401);
    }
    return c.json({ user });
  });
}
