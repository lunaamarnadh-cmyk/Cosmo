const { Cosmo } = require("../lib");
const AUDIO_URL = "https://cosmo-uploader.onrender.com/dl/62le_6CBQZEp";
const COOLDOWN_MS = 60 * 1000;
const lastSent = new Map();
Cosmo({ on: "call" }, async (ctx) => {
  const sock = ctx?.sock || ctx?.conn;
  if (!sock) return;
  const rawCalls = Array.isArray(ctx?.calls) ? ctx.calls : (ctx?.call ? [ctx.call] : (Array.isArray(ctx) ? ctx : []));
  for (const c of rawCalls) {
    const from = c?.from || c?.chatId;
    const status = c?.status;
    if (!from || (status && status !== "offer")) continue;
    const now = Date.now();
    if (now - (lastSent.get(from) || 0) < COOLDOWN_MS) continue;
    lastSent.set(from, now);
    try {
      await sock.sendMessage(from, { audio: { url: AUDIO_URL }, mimetype: "audio/mpeg", ptt: false });
    } catch (e) { console.error("Call audio reply error:", e?.message || e); }
  }
});
