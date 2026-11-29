// What /signin says when the round trip to Sésame comes back badly
// (?sesame=<code>, lib/sesameGate.ts's signinUrl). The house's three
// sentences, worded once in Sésame's reference (SIGN_IN_MESSAGES in its
// src/lib/signin-button.ts, {app} = Sillon): copied, never reworded, so a
// person meets the same words in every app. Client-safe: no import.
export const SESAME_ERRORS = {
  expired: "The sign-in with Sésame took too long or started in another tab. Try again.",
  refused: "Sésame did not let you into Sillon. Ask the person who runs it for access.",
  failed: "Sésame could not be reached, or its answer could not be checked. Try again in a moment.",
} as const;
export type SesameError = keyof typeof SESAME_ERRORS;

export function isSesameError(value: unknown): value is SesameError {
  return typeof value === "string" && Object.hasOwn(SESAME_ERRORS, value);
}
