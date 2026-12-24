const test = require("node:test");
const assert = require("node:assert/strict");
const passwords = require("./passwords");

test("normalizes valid usernames to lowercase", () => {
  assert.equal(passwords.username("Mahima_03"), "mahima_03");
  assert.equal(passwords.username("Test-User"), "test-user");
});

test("rejects invalid usernames", () => {
  for (const value of ["ab", "a".repeat(33), "", "user name", "user@123", null, 123]) {
    assert.throws(() => passwords.username(value));
  }
});

test("accepts passwords within the supported length range", async () => {
  const minimum = await passwords.hash("a".repeat(15));
  const maximum = await passwords.hash("b".repeat(256));

  assert.equal(minimum.digest.length, 128);
  assert.equal(maximum.digest.length, 128);
  assert.equal(minimum.salt.length, 32);
});

test("rejects passwords outside the supported length range", async () => {
  await assert.rejects(() => passwords.hash("a".repeat(14)));
  await assert.rejects(() => passwords.hash("a".repeat(257)));
  await assert.rejects(() => passwords.hash(null));
});

test("matches correct passwords and rejects incorrect passwords", async () => {
  const password = "ContractLens-Secure-2026!";
  const record = await passwords.hash(password);

  assert.equal(await passwords.matches(password, record), true);
  assert.equal(await passwords.matches("Wrong-Password-2026!", record), false);
});

test("different hashes use independent random salts", async () => {
  const password = "ContractLens-Secure-2026!";
  const first = await passwords.hash(password);
  const second = await passwords.hash(password);

  assert.notEqual(first.salt, second.salt);
  assert.notEqual(first.digest, second.digest);
});
