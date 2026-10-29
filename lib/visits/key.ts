import crypto from "node:crypto";

/**
 * The admin key: /admin opens for whoever has ADMIN_KEY (set on the server). Unlocking sets a
 * short-lived, httpOnly cookie holding a signature of the key, never the key itself, so changing
 * the key locks everyone out. With no ADMIN_KEY set, /admin stays locked.
 */
export const KEY_COOKIE = "afc_admin";
export const KEY_MAX_AGE_S = 12 * 60 * 60;

export const adminKey = () => process.env.ADMIN_KEY?.trim() || null;

export const keyToken = (key: string) => crypto.createHmac("sha256", key).update("ai-fit-check:admin").digest("base64url");

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** Is this the right key? Constant-time, and false when no key is set. */
export function keyMatches(given: string) {
  const key = adminKey();
  return !!key && same(keyToken(given), keyToken(key));
}

/** The admin cookie's value from a request's Cookie header. */
export function cookieOf(req: Request): string | undefined {
  const m = req.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${KEY_COOKIE}=([^;]+)`));
  return m?.[1];
}

/** Does this request carry a valid admin cookie? */
export function isAdmin(req: Request) {
  const key = adminKey();
  const value = cookieOf(req);
  return !!key && !!value && same(value, keyToken(key));
}

/** The Set-Cookie header that unlocks (with the key's signature) or locks (expired) this browser. */
export function adminCookie(value: string | null) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return value === null
    ? `${KEY_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`
    : `${KEY_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${KEY_MAX_AGE_S}${secure}`;
}
