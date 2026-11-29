import { test } from "node:test";
import assert from "node:assert/strict";
import { signUserId, verifyUserId } from "../lib/identity.ts";

const SECRET = "client-secret";

test("a signed id verifies to itself", () => {
  assert.equal(verifyUserId(signUserId("111971788", SECRET), SECRET), "111971788");
});

test("ids with dots survive: the signature is after the last dot", () => {
  assert.equal(verifyUserId(signUserId("jane.doe", SECRET), SECRET), "jane.doe");
});

test("an unsigned cookie from before signing is not trusted", () => {
  assert.equal(verifyUserId("111971788", SECRET), "");
});

test("someone else's id with a borrowed signature is refused", () => {
  const mine = signUserId("friend", SECRET);
  const forged = "111971788" + mine.slice(mine.lastIndexOf("."));
  assert.equal(verifyUserId(forged, SECRET), "");
});

test("a signature made with another secret is refused", () => {
  assert.equal(verifyUserId(signUserId("friend", "old-secret"), SECRET), "");
});

test("missing values and a missing secret trust nothing", () => {
  assert.equal(verifyUserId(undefined, SECRET), "");
  assert.equal(verifyUserId("", SECRET), "");
  assert.equal(verifyUserId(".abc", SECRET), "");
  assert.equal(verifyUserId(signUserId("friend", SECRET), ""), "");
});
