import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "kuizz-challenges-"));
process.env.KUIZZ_DATA_DIR = dir;
delete process.env.DATABASE_URL;
const { getChallengeStore } = await import("../lib/store/challenges.js");

test("challenge store lists, consumes, and expires challenges", async (t) => {
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const store = await getChallengeStore();
  const expiresAt = Date.now() + 60_000;
  await store.put("alice", "bob", { numQuestions: 6, level: "easy" }, expiresAt);
  const inbox = await store.list("bob");
  assert.equal(inbox.length, 1);
  assert.equal(inbox[0].from, "alice");
  assert.deepEqual(inbox[0].config, { numQuestions: 6, level: "easy" });
  const sent = await store.listSent("alice");
  assert.deepEqual(sent.map((c) => c.to), ["bob"]);
  assert.equal((await store.listSent("bob")).length, 0);
  const taken = await store.take("alice", "bob");
  assert.deepEqual(taken.config, { numQuestions: 6, level: "easy" });
  assert.equal(taken.expiresAt, expiresAt);
  assert.equal(await store.take("alice", "bob"), null);
  assert.equal((await store.list("bob")).length, 0);

  await store.put("carol", "bob", { numQuestions: 4, level: null }, Date.now() - 1);
  assert.equal((await store.list("bob")).length, 0);
  assert.equal(await store.take("carol", "bob"), null);
});
