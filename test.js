// Run with: node test.js
const assert = require("assert");
const http = require("http");
const Cipher = require("./public/cipher.js");

// Known textbook example
// Worked by hand: columns read in order A,B,E,R,S,Z
assert.strictEqual(Cipher.encrypt("WEAREDISCOVEREDFLEEATONCE", "ZEBRAS", { pad: false }), "EVLNACDTESEAROFODEECWIREE");

// Round trips (with and without padding, many lengths and keys)
const keys = ["AB", "ZEBRAS", "KEYWORD", "BANANA", "SECRETKEY"];
for (const k of keys) {
  for (let len = 1; len <= 60; len++) {
    const plain = "HELLOWORLDTHISISATEST".repeat(4).slice(0, len);
    for (const pad of [false, true]) {
      const c = Cipher.encrypt(plain, k, { pad });
      const d = Cipher.decrypt(c, k);
      const expected = pad ? plain + "X".repeat((k.length - (plain.length % k.length)) % k.length) : plain;
      assert.strictEqual(d, expected, `round trip failed: key=${k} len=${len} pad=${pad}`);
    }
  }
}

// Spaces are preserved through encrypt -> decrypt
for (const k of keys) {
  for (const msg of ["HELLO MAVA", "MEET ME AT NOON", "A B C D E F", "ONE  TWO"]) {
    for (const pad of [false, true]) {
      const c = Cipher.encrypt(msg, k, { pad });
      const d = Cipher.decrypt(c, k);
      const expected = pad ? msg + "X".repeat((k.length - (msg.length % k.length)) % k.length) : msg;
      assert.strictEqual(d, expected, `space round trip failed: key=${k} msg=${msg} pad=${pad}`);
    }
  }
}
assert.strictEqual(Cipher.decrypt(Cipher.encrypt("hello mava", "ZEBRAS", { pad: false }), "ZEBRAS"), "HELLO MAVA");
assert.strictEqual(Cipher.decrypt(Cipher.encrypt("  hello mava ", "ZEBRAS", { pad: false }), "ZEBRAS"), "HELLO MAVA");

// Validation
assert.throws(() => Cipher.encrypt("HI", "A"));
assert.throws(() => Cipher.encrypt("HI", "K3Y"));
assert.throws(() => Cipher.decrypt("", "KEY"));
console.log("cipher tests passed");

// Server smoke test: two clients exchange a message through a room
const server = require("./server.js");
function call(port, method, path, body) {
  return new Promise((resolve, reject) => {
    const req = http.request({ port, method, path, headers: { "Content-Type": "application/json" } }, (res) => {
      let d = "";
      res.on("data", (c) => (d += c));
      res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(d) }));
    });
    req.on("error", reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}
server.listen(0, async () => {
  const port = server.address().port;
  try {
    assert.strictEqual((await call(port, "POST", "/api/join", { room: "demo", name: "A", clientId: "a" })).status, 200);
    assert.strictEqual((await call(port, "POST", "/api/join", { room: "demo", name: "B", clientId: "b" })).status, 200);
    assert.strictEqual((await call(port, "POST", "/api/join", { room: "demo", name: "C", clientId: "c" })).status, 403);
    const key = "ZEBRAS";
    const cipher = Cipher.encrypt("MEETMEATNOON", key);
    await call(port, "POST", "/api/send", { room: "demo", clientId: "a", type: "key", payload: key });
    await call(port, "POST", "/api/send", { room: "demo", clientId: "a", type: "cipher", payload: cipher });
    const polled = await call(port, "GET", "/api/poll?room=demo&since=0");
    assert.strictEqual(polled.body.messages.length, 2);
    const got = polled.body.messages.find((m) => m.type === "cipher");
    assert.strictEqual(Cipher.decrypt(got.payload, polled.body.messages[0].payload), "MEETMEATNOON");
    assert.strictEqual((await call(port, "POST", "/api/send", { room: "demo", clientId: "zzz", type: "key", payload: "X" })).status, 403);
    console.log("server tests passed");
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});
