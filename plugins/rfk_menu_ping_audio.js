const BOT_NAME = "RFK BOT ☭";
const MENU_AUDIO_URL = "https://files.catbox.moe/27iybt.mpeg";
const PING_AUDIO_URL = "https://files.catbox.moe/cbgnyi.mpeg";

module.exports = [
  {
    command: "xmenu",
    category: "menu",
    async execute(sock, msg, args, { reply }) {
      const from = msg.key.remoteJid;
      await reply(`*${BOT_NAME} MENU* ☭`);
      await sock.sendMessage(
        from,
        { audio: { url: MENU_AUDIO_URL }, mimetype: "audio/mpeg", ptt: true },
        { quoted: msg }
      );
    }
  },
  {
    command: "xping",
    category: "utility",
    async execute(sock, msg) {
      const from = msg.key.remoteJid;
      const start = msg.messageTimestamp ? Number(msg.messageTimestamp) * 1000 : Date.now();
      const ms = Math.max(1, Date.now() - start);
      await sock.sendMessage(from, { text: `*${BOT_NAME}* | Pong: *${ms} ms*` }, { quoted: msg });
      await sock.sendMessage(
        from,
        { audio: { url: PING_AUDIO_URL }, mimetype: "audio/mpeg", ptt: true },
        { quoted: msg }
      );
    }
  }
];
