import crypto from "node:crypto";

/**
 * The session's Spotify user id, signed. That id keys everything a person
 * keeps on this server (their library copy, lib/libraryStore.ts) and in their
 * browser, so it must be something only the server can have written: an
 * unsigned `sp_uid` cookie let any signed-in visitor type someone else's id
 * (public: it is in their Spotify profile URL) and read or overwrite that
 * person's library through /api/library. Harmless while the instance had one
 * user; the day friends sign in, it is the whole isolation.
 *
 * HMAC-SHA256 with a key derived from the Spotify client secret, which the app
 * already requires — no new secret to set. Rotating that secret invalidates
 * every signature; the app then falls back to asking Spotify who the session
 * is (one GET /v1/me) and signs again, so nobody is signed out.
 */

function mac(userId: string, secret: string): string {
  return crypto
    .createHmac("sha256", `sillon:uid:${secret}`)
    .update(userId)
    .digest("base64url");
}

/** `<userId>.<mac>`: the cookie value. */
export function signUserId(userId: string, secret: string): string {
  return `${userId}.${mac(userId, secret)}`;
}

/**
 * The user id a cookie value vouches for, or "" when it is missing, unsigned
 * (a cookie from before signing), forged or signed with another secret.
 * Spotify ids may contain dots, so the signature is what follows the last one.
 */
export function verifyUserId(raw: string | undefined, secret: string): string {
  if (!raw || !secret) return "";
  const dot = raw.lastIndexOf(".");
  if (dot < 1) return "";
  const userId = raw.slice(0, dot);
  const given = Buffer.from(raw.slice(dot + 1));
  const expected = Buffer.from(mac(userId, secret));
  if (given.length !== expected.length) return "";
  return crypto.timingSafeEqual(given, expected) ? userId : "";
}
