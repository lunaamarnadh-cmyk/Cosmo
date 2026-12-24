const { Cosmo } = require("../lib");

const MENU_AUDIO = process.env.MENU_AUDIO_URL || process.env.CALL_AUDIO_URL || "https://cosmo-uploader.onrender.com/dl/62le_6CBQZEp";
const PING_AUDIO = process.env.PING_AUDIO_URL || MENU_AUDIO;
const OWNER_NUM = process.env.OWNER_NUMBER || "918086165391";

Cosmo({ pattern: "xmenu|cmenu", fromMe: false, desc: "Christmas style menu with audio" }, async (m) => {
  const text = [
    "🎄 *MERRY CHRISTMAS • ☭ RFK BOT ☭* 🎄",
    "❄️ *Season Greetings, Legend!* ❄️",
    "",
    "👑 *Owner:* +" + OWNER_NUM,
    "🎁 *Status:* Active & Protected",
    "🎶 *Audio:* Menu & Ping Ready",
    "",
    "📜 *Quick Commands*",
    "• menu / list — Full command list",
    "• ping — Speed & ping audio",
    "• alive — Bot uptime",
    "",
    "🎅 _Stay cozy • RFK MODS_"
  ].join("\n");

  await m.reply(text);
  if (MENU_AUDIO) {
    try {
      await m.client.sendMessage(m.jid, {
        audio: { url: MENU_AUDIO },
        mimetype: "audio/mpeg",
        ptt: false
      }, { quoted: m.data });
    } catch {}
  }
});

Cosmo({ pattern: "xping", fromMe: false, desc: "Ping with Christmas audio" }, async (m) => {
  const start = Date.now();
  await m.reply("🎄 *PONG!* `" + (Date.now() - start) + "ms` ❄️");
  if (PING_AUDIO) {
    try {
      await m.client.sendMessage(m.jid, {
        audio: { url: PING_AUDIO },
        mimetype: "audio/mpeg",
        ptt: false
      }, { quoted: m.data });
    } catch {}
  }
});
