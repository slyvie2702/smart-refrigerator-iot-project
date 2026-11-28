// Server gia lap Telegram Bot API de test flow khi chua co token that.
// Chay: node mock-telegram.js   (cong 8081)
// Node-RED: dat TELEGRAM_API_BASE=http://127.0.0.1:8081, TELEGRAM_BOT_TOKEN=123456:TEST_TOKEN_abcdef
// Gia lap tin nhan tu Telegram:
//   curl -X POST http://127.0.0.1:8081/_push -d "{\"chat_id\":8799530735,\"text\":\"/status\"}"
// Tin bot gui di duoc ghi vao mock-telegram.log va in ra man hinh.
const http = require("http");
const fs = require("fs");
const LOG = __dirname + "/mock-telegram.log";
let updates = [];
let nextId = 1000;
function log(o) { fs.appendFileSync(LOG, JSON.stringify(o) + "\n"); }
http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const U = new URL(req.url, "http://127.0.0.1"); const u = { pathname: U.pathname, query: Object.fromEntries(U.searchParams) };
    const send = (o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (u.pathname === "/_push") {
      const p = JSON.parse(body);
      updates.push({ update_id: nextId++, message: { message_id: nextId, date: Math.floor(Date.now()/1000), chat: { id: p.chat_id, type: "private" }, from: { id: p.chat_id }, text: p.text } });
      return send({ ok: true, queued: updates.length });
    }
    const m = u.pathname.match(/^\/bot([^/]+)\/(\w+)$/);
    if (!m) { res.writeHead(404); return res.end("{}"); }
    const [, token, method] = m;
    if (token !== (process.env.MOCK_TOKEN || "123456:TEST_TOKEN_abcdef")) { res.writeHead(401, {"Content-Type":"application/json"}); return res.end(JSON.stringify({ ok: false, error_code: 401, description: "Unauthorized" })); }
    let parsed = null; try { parsed = body ? JSON.parse(body) : null; } catch (e) { parsed = body; }
    log({ t: Date.now(), method, http: req.method, query: u.query, body: parsed, ct: req.headers["content-type"] });
    if (method === "deleteWebhook") return send({ ok: true, result: true });
    if (method === "getUpdates") {
      const off = parseInt(u.query.offset || "0", 10);
      if (off === -1) return send({ ok: true, result: updates.slice(-1) });
      updates = updates.filter((x) => x.update_id >= off);
      return send({ ok: true, result: updates });
    }
    if (method === "sendMessage") { console.log("\n[BOT -> " + parsed.chat_id + "]\n" + parsed.text); }
    if (method === "sendMessage") return send({ ok: true, result: { message_id: nextId++, chat: { id: parsed.chat_id }, text: parsed.text } });
    send({ ok: false, description: "unknown method" });
  });
}).listen(8081, "127.0.0.1", () => console.log("mock telegram on 8081"));
