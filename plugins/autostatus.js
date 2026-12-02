const { System } = require("../lib/");

const emojis = ["❤️", "🔥", "😂", "😍", "👏", "💯"];

System({
  on: "any",
  fromMe: false,
  allowBot: true,
  dontAddCommandList: true
}, async (msg) => {
  try {
    const key = msg?.key || msg?.data?.key;
    if (!key || key.remoteJid !== "status@broadcast") return;

    const statusJid = key.participant;
    if (!statusJid) return;

    const sock = msg.client || msg.conn || msg.sock;
    if (!sock) return;

    await sock.readMessages([key]);

    const randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];
    await new Promise((resolve) => setTimeout(resolve, 1500));

    await sock.sendMessage(
      "status@broadcast",
      {
        react: {
          text: randomEmoji,
          key: key
        }
      },
      {
        statusJidList: [statusJid]
      }
    );
  } catch (err) {
    console.error("Auto status error:", err);
  }
});
