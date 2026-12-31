// 使い方: 別の画面で `npm run dev` を動かしてから `npm test`
import assert from "node:assert/strict";
const BASE = "http://localhost:8787", Origin = "http://localhost:8788";
const room = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
const send = (body = "x", o = Origin) => fetch(`${BASE}/send/${room}`, { method: "POST", body, headers: { Origin: o } });
const listen = () => new Promise((ok, ng) => {
  const ws = new WebSocket(`${BASE.replace("http", "ws")}/listen/${room}`, { headers: { Origin } });
  ws.onopen = () => ok(ws); ws.onerror = ng;
});
assert.equal((await send("x", "https://evil.example")).status, 403);
assert.equal((await fetch(`${BASE}/send/abc`, { method: "POST", body: "x", headers: { Origin } })).status, 404);
assert.equal((await send("x".repeat(8193))).status, 413);
assert.equal((await (await send()).json()).status, "offline");
const a = await listen();
assert.equal((await (await send()).json()).status, "timeout");
const closed = new Promise((r) => (a.onclose = (e) => r(e.code)));
const b = await listen();
assert.equal(await closed, 4001);
b.onmessage = (e) => { const m = JSON.parse(e.data); assert.equal(m.data, "hello"); b.send(JSON.stringify({ id: m.id, status: "opened" })); };
assert.equal((await (await send("hello")).json()).status, "opened");
const pong = new Promise((r) => (b.onmessage = (e) => r(e.data)));
b.send("ping"); assert.equal(await pong, "pong");
b.close(); await new Promise((r) => setTimeout(r, 300));
assert.equal((await (await send()).json()).status, "offline");
console.log("worker: OK");
