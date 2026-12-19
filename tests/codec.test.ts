import { test } from "node:test";
import assert from "node:assert/strict";
import { dec, enc } from "../src/lib/server/firestore.ts";
import { missCount } from "../src/lib/types.ts";

test("firestore values round-trip", () => {
  const v = { a: 1, b: 1.5, s: "x", t: true, arr: [{ en: "e", judge: false }], n: null };
  assert.deepEqual(dec(enc(v)), v);
});

test("human verdict overrides the inspector", () => {
  assert.equal(missCount([{ en: "a", ja: "a", judge: true }, { en: "b", ja: "b", judge: false }]), 1);
  assert.equal(missCount([{ en: "a", ja: "a", judge: true, human: false }, { en: "b", ja: "b", judge: false, human: true }]), 1);
  assert.equal(missCount([{ en: "a", ja: "a", judge: false, human: true }]), 0);
});
