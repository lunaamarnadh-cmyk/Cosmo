const { System } = require("../lib/");

const emojis = ["❤️", "🔥", "😂", "😍", "👏", "💯"];

System({
  on: "text",
  fromMe: false,
  allowBot: true,
  dontAddCommandList: true
}, async (msg) => {
  try {
    if (!msg.key || msg.key.remoteJid !== "status@broadcast") return;

    const statusJid = msg.key.participant;
    if (!statusJid) return;

    await msg.client.readMessages([msg.key]);

    const randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];
    await new Promise((resolve) => setTimeout(resolve, 1500));

    await msg.client.sendMessage(
      "status@broadcast",
      {
        react: {
          text: randomEmoji,
          key: msg.key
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
