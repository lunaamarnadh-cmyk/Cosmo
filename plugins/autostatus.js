const fs = require("fs");
const path = require("path");
const { System } = require("../lib/");

const configFile = path.join(__dirname, "../autostatus.json");
const emojis = ["❤️", "🔥", "😂", "😍", "👏", "💯"];

function getStatusEnabled() {
  try {
    if (!fs.existsSync(configFile)) return true;
    const data = JSON.parse(fs.readFileSync(configFile, "utf8"));
    return data.enabled !== false;
  } catch {
    return true;
  }
}

function setStatusEnabled(enabled) {
  fs.writeFileSync(configFile, JSON.stringify({ enabled }, null, 2));
}

System({
  pattern: "autostatus",
  fromMe: true,
  desc: "Turn auto status view and reaction on or off",
  type: "manage"
}, async (message, match) => {
  const arg = (match || "").trim().toLowerCase();
  if (arg === "on") {
    setStatusEnabled(true);
    return await message.reply("_Auto status view & reaction enabled._");
  }
  if (arg === "off") {
    setStatusEnabled(false);
    return await message.reply("_Auto status view & reaction disabled._");
  }
  const state = getStatusEnabled() ? "ON" : "OFF";
  return await message.reply(`_Auto status is currently: *${state}*_\n_Use *autostatus on* or *autostatus off*_`);
});

System({
  on: "any",
  fromMe: false,
  allowBot: true,
  dontAddCommandList: true
}, async (msg) => {
  try {
    if (!getStatusEnabled()) return;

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
