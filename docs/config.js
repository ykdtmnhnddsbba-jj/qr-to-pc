// 中継(Cloudflare Worker)のURL
export const RELAY = location.hostname === "localhost"
  ? "http://localhost:8787"
  : "https://qr-to-pc.ykdtm-home.workers.dev";
