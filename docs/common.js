// 鍵は URL の # 以降にだけ入る（サーバーには送られない）。
// 部屋番号 = 鍵のハッシュ。中身は鍵で暗号化するので、鍵を持つ端末のURLだけがPCで開く。
const enc = new TextEncoder();
const b64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export const newKey = () => b64(crypto.getRandomValues(new Uint8Array(32)));
export const isKey = (k) => /^[\w-]{43}$/.test(k || "");
export const keyFromHash = (hash) => {
  const k = new URLSearchParams(hash.replace(/^#/, "")).get("k");
  return isKey(k) ? k : null;
};

export async function openRoom(key) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode("room:" + key));
  const id = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const aes = await crypto.subtle.importKey("raw", unb64(key), "AES-GCM", false, ["encrypt", "decrypt"]);
  return {
    id,
    async seal(obj) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, enc.encode(JSON.stringify(obj))));
      return b64(iv) + "." + b64(ct);
    },
    async unseal(text) {
      const [iv, ct] = text.split(".").map(unb64);
      return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, aes, ct)));
    },
  };
}

// http / https だけ通す。それ以外は null
export function webUrl(text) {
  try {
    const u = new URL(String(text).trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
  } catch { return null; }
}

// localStorage が使えない環境でも止まらないように
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
