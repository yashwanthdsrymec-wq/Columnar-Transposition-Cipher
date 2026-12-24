// Zero-dependency server: serves the web page and relays messages between
// a sender and a receiver that join the same room.
// Run:  node server.js     then open http://localhost:3000
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, "public");
const rooms = new Map(); // roomCode -> { nextId, messages: [], members: Map(clientId -> name) }

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

function getRoom(code) {
  if (!rooms.has(code)) rooms.set(code, { nextId: 1, messages: [], members: new Map() });
  return rooms.get(code);
}

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (c) => {
      data += c;
      if (data.length > 100_000) {
        reject(new Error("Body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (e) {
        reject(new Error("Invalid JSON"));
      }
    });
  });
}

const validRoom = (r) => typeof r === "string" && /^[A-Za-z0-9_-]{3,32}$/.test(r);

async function handleApi(req, res, url) {
  try {
    if (req.method === "POST" && url.pathname === "/api/join") {
      const { room, name, clientId } = await readBody(req);
      if (!validRoom(room)) return json(res, 400, { error: "Room code must be 3-32 letters/numbers." });
      const r = getRoom(room);
      if (!r.members.has(clientId) && r.members.size >= 2)
        return json(res, 403, { error: "Room is full (sender and receiver only)." });
      r.members.set(clientId, String(name || "Guest").slice(0, 30));
      return json(res, 200, { ok: true, members: [...r.members.values()] });
    }

    if (req.method === "POST" && url.pathname === "/api/send") {
      const { room, clientId, type, payload } = await readBody(req);
      if (!validRoom(room) || !rooms.has(room)) return json(res, 400, { error: "Join a room first." });
      const r = rooms.get(room);
      if (!r.members.has(clientId)) return json(res, 403, { error: "Not a member of this room." });
      if (!["pubkey", "key", "cipher"].includes(type)) return json(res, 400, { error: "Bad type." });
      const msg = {
        id: r.nextId++,
        from: clientId,
        name: r.members.get(clientId),
        type,
        payload: String(payload).slice(0, 20000),
        time: Date.now(),
      };
      r.messages.push(msg);
      if (r.messages.length > 500) r.messages.shift();
      return json(res, 200, { ok: true, id: msg.id });
    }

    if (req.method === "GET" && url.pathname === "/api/poll") {
      const room = url.searchParams.get("room");
      const since = Number(url.searchParams.get("since") || 0);
      if (!validRoom(room) || !rooms.has(room)) return json(res, 200, { messages: [], members: [] });
      const r = rooms.get(room);
      return json(res, 200, {
        messages: r.messages.filter((m) => m.id > since),
        members: [...r.members.values()],
      });
    }

    json(res, 404, { error: "Not found" });
  } catch (e) {
    json(res, 400, { error: e.message });
  }
}

function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/") rel = "/index.html";
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end("Not found");
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith("/api/")) return handleApi(req, res, url);
  serveStatic(req, res, url);
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`Columnar Transposition app running at http://localhost:${PORT}`));
}
module.exports = server;
