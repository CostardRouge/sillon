import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { gateOpen, gatePublic, openFlow, originFrom, safeNext, sealFlow, sealGate, signinUrl } from "../lib/sesameGate.ts";
import { isSesameError, SESAME_ERRORS } from "../lib/sesameErrors.ts";
import { readFileSync } from "node:fs";

// lib/sesameGate.ts: the signed cookies that put Sésame in front of the app.

describe("the Sésame gate", () => {
  it("opens with a cookie sealed by the same secret, and only while alive", async () => {
    const raw = await sealGate("sub-1", "secret", 1_000);
    assert.equal(await gateOpen(raw, "secret", 2_000), true);
    assert.equal(await gateOpen(raw, "another", 2_000), false);
    assert.equal(await gateOpen(raw, "secret", 1_000 + 31 * 24 * 3600 * 1000), false);
    assert.equal(await gateOpen(undefined, "secret"), false);
    assert.equal(await gateOpen("forged.value", "secret"), false);
  });

  it("refuses an edited cookie, and a flow cookie passed as a gate", async () => {
    const raw = await sealGate("sub-1", "secret");
    const [, sig] = raw.split(".");
    const edited = Buffer.from(JSON.stringify({ sub: "sub-2", exp: Date.now() + 1e6 })).toString("base64url");
    assert.equal(await gateOpen(`${edited}.${sig}`, "secret"), false);
    const flow = await sealFlow({ state: "s", verifier: "v", next: "/" }, "secret");
    assert.equal(await gateOpen(flow, "secret"), false);
  });

  it("carries the round trip and keeps next on this site", async () => {
    const raw = await sealFlow({ state: "s", verifier: "v", next: "/week?d=1" }, "secret");
    assert.deepEqual(await openFlow(raw, "secret"), { state: "s", verifier: "v", next: "/week?d=1" });
    assert.equal(await openFlow(raw, "another"), null);
    const evil = await sealFlow({ state: "s", verifier: "v", next: "//evil.example" }, "secret");
    assert.equal((await openFlow(evil, "secret"))?.next, "/");
    for (const bad of ["//x", "/\\x", "https://x", "", null]) assert.equal(safeNext(bad), "/");
  });

  it("leaves open only the round trip and the healthcheck", () => {
    assert.equal(gatePublic("/api/health"), true);
    assert.equal(gatePublic("/api/auth/sesame/callback"), true);
    assert.equal(gatePublic("/api/auth/sesame"), true);
    assert.equal(gatePublic("/api/auth/login"), false, "the Spotify sign-in is behind the gate");
    assert.equal(gatePublic("/month"), false);
    assert.equal(gatePublic("/api/auth/sesamex"), false);
    assert.equal(gatePublic("/signin"), true, "a refusal must be readable without the gate, or it loops");
    assert.equal(gatePublic("/signins"), false);
  });

  it("builds the origin the browser used, behind Traefik", () => {
    const h = new Headers({ host: "calendar.steeve.website", "x-forwarded-proto": "https" });
    assert.equal(originFrom(h, "http://0.0.0.0:3000"), "https://calendar.steeve.website");
  });
});

describe("a failed round trip lands on /signin", () => {
  it("names the failure and keeps where the person was going, as a path", () => {
    assert.equal(signinUrl("refused", "/month?y=2024"), "/signin?sesame=refused&next=%2Fmonth%3Fy%3D2024");
    assert.equal(signinUrl("failed", "https://evil.example"), "/signin?sesame=failed&next=%2F");
  });

  it("says the house's three failures in the reference's words, and no other code", () => {
    assert.deepEqual(SESAME_ERRORS, {
      expired: "The sign-in with Sésame took too long or started in another tab. Try again.",
      refused: "Sésame did not let you into Sillon. Ask the person who runs it for access.",
      failed: "Sésame could not be reached, or its answer could not be checked. Try again in a moment.",
    });
    assert.equal(isSesameError("refused"), true);
    assert.equal(isSesameError("toString"), false);
    assert.equal(isSesameError(undefined), false);
  });

  it("draws the house's button with the reference's CSS, in Sésame's colours", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
    assert.ok(
      css.includes(
        ".sesame-button { display: inline-flex; align-items: center; justify-content: center; gap: 10px; box-sizing: border-box; min-height: 44px; padding: 0 18px 0 14px; border: 1.5px solid #1b1813; border-radius: 10px; background: #1b1813; color: #f4f0e7; font: inherit; font-size: 15px; font-weight: 600; line-height: 1.2; text-decoration: none; white-space: nowrap; cursor: pointer; }",
      ),
    );
    const button = readFileSync(new URL("../components/SesameButton.tsx", import.meta.url), "utf8");
    assert.match(button, /viewBox="14 14 36 36"/);
    assert.match(button, /fill="#d9442a"/);
    assert.match(button, /label = "Sign in with Sésame"/);
  });
});
