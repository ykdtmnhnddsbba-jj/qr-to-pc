// スマホ → PC の中継。中身は端末側で暗号化されていて、ここではURLを読めない。何も保存しない。
import { DurableObject } from "cloudflare:workers";

const MAX_BODY = 8192;
const ACK_TIMEOUT_MS = 5000;

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.waiting = new Map(); // id -> resolve
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(req) {
    if (req.headers.get("Upgrade") === "websocket") {
      // 待ち受けは1つだけ。二重に開かないよう、古いほうを閉じる
      for (const ws of this.ctx.getWebSockets()) {
        try { ws.close(4001, "replaced"); } catch {}
      }
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }
    const data = await req.text();
    const ws = this.ctx.getWebSockets().filter((w) => w.readyState === 1).pop();
    if (!ws) return Response.json({ status: "offline" });

    const id = crypto.randomUUID();
    const result = new Promise((resolve) => {
      const timer = setTimeout(() => resolve("timeout"), ACK_TIMEOUT_MS);
      this.waiting.set(id, (s) => { clearTimeout(timer); resolve(s); });
    });
    try {
      ws.send(JSON.stringify({ id, data }));
      return Response.json({ status: await result });
    } catch {
      return Response.json({ status: "offline" });
    } finally {
      this.waiting.delete(id);
    }
  }

  webSocketMessage(ws, msg) {
    try {
      const { id, status } = JSON.parse(msg);
      if (["ok", "opened", "blocked", "rejected"].includes(status)) this.waiting.get(id)?.(status);
    } catch {}
  }

  webSocketClose(ws) {
    try { ws.close(1000); } catch {}
  }
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    if (!env.ALLOWED_ORIGINS.split(",").includes(origin)) return new Response("forbidden", { status: 403 });

    const cors = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    };
    const reply = (status, body) => Response.json(body, { status, headers: cors });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    const m = new URL(req.url).pathname.match(/^\/(listen|send)\/([0-9a-f]{64})$/);
    if (!m) return reply(404, { error: "not found" });
    const room = env.ROOM.get(env.ROOM.idFromName(m[2]));

    if (m[1] === "listen") {
      if (req.headers.get("Upgrade") !== "websocket") return reply(426, { error: "websocket only" });
      return room.fetch(req);
    }
    if (req.method !== "POST") return reply(405, { error: "POST only" });
    const body = await req.text();
    if (!body || body.length > MAX_BODY) return reply(413, { error: "size" });
    const res = await room.fetch("https://room/send", { method: "POST", body });
    return reply(200, await res.json());
  },
};
