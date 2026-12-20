
const config = require("../config");

async function sendVideoMenu(sock, m) {
  const chatId = m?.jid || m?.chat || m?.key?.remoteJid;
  if (!chatId || !sock || typeof sock.sendMessage !== "function") return;

  const botName = config.BOT_NAME || "RFK BOT";
  const ownerName = config.BOT_OWNER || "RFK MODS";
  const rawPrefix = typeof config.PREFIX === "string" ? config.PREFIX : "";
  const isNonePrefix = !rawPrefix || rawPrefix.trim().toLowerCase() === "none";
  const displayPrefix = isNonePrefix ? "NONE" : rawPrefix.trim();
  const cmdPrefix = isNonePrefix ? "" : rawPrefix.trim();
  const mode = typeof config.MODE === "string" ? config.MODE.toUpperCase() : "PRIVATE";
  const videoUrl = config.MENU_VIDEO || "https://lokixer.onrender.com/file/hrywmlezviqge.mp4";

  const caption = [
  `╭─〔 ☭ RFK BOT ☭ 〕─`,
  `│ ${cmdPrefix}menu · ${cmdPrefix}rfk · ${cmdPrefix}rmenu`,
  `│ ${cmdPrefix}ping · ${cmdPrefix}alive · ${cmdPrefix}owner`,
  `│ ${cmdPrefix}autostatus on/off · ${mode}`,
  `╰─ ${botName} | ${ownerName}`
].join("\n");

  const quoted = m?.msg || m;

  try {
    await sock.sendMessage(
      chatId,
      {
        video: { url: videoUrl },
        caption,
        gifPlayback: false
      },
      { quoted }
    );
  } catch (err) {
    console.error("[RFKRMENU VIDEO FALLBACK]", err);
    await sock.sendMessage(
      chatId,
      { text: caption },
      { quoted }
    );
  }
}

Cosmo(
  {
    pattern: "rmenu",
    fromMe: false,
    type: "main",
    desc: "Send RFK BOT menu with video"
  },
  async (message) => {
    const sock = message.sock || message.client;
    await sendVideoMenu(sock, message);
  }
);

module.exports = {
  command: ["rmenu"],
  pattern: "rmenu",
  desc: "Send RFK BOT menu with video",
  category: "core",
  execute: sendVideoMenu,
  run: sendVideoMenu,
  on: sendVideoMenu
};
EOF
