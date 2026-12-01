const { System, setData, getData, sendMention } = require("../lib/");
const { urls, quotedContact, waveform } = require("./rfkmention");

System({
  pattern: "mention",
  fromMe: true,
  desc: "mention",
  type: "manage"
}, async (message, match) => {
  const { mention = { status: "true", message: "" } } = await getData(message.user.id);
  if (match === "get" && message.isOwner) {
    return await message.send(mention.message || "_*Mention not set yet*_");
  }
  if (match && message.isOwner) {
    const status = match === "on" ? "true" : match === "off" ? "false" : mention.status;
    const msg = ["on", "off"].includes(match) ? mention.message : match;
    if (!msg.trim()) return await message.reply("_Invalid mention message! Please provide valid text._");
    const update = await setData(message.user.id, msg, status, "mention");
    return await message.reply(update ? "_Mention Updated_" : "_Error in updating_");
  }
  return await message.reply("_Check mention format at https://github.com/Loki-Xer/Jarvis-md/wiki_");
});

System({
  on: "text",
  fromMe: false,
  allowBot: true,
  dontAddCommandList: true
}, async (msg) => {
  if (msg.mention && msg.mention.isOwner) {
    if (Array.isArray(urls) && urls.length > 0) {
      const pickUrl = urls[Math.floor(Math.random() * urls.length)];
      const jid = msg.key.remoteJid;
      const sender = msg.key.participant || msg.sender || msg.participant;

      try {
        await msg.client.sendMessage(
          jid,
          {
            audio: { url: pickUrl },
            mimetype: "audio/mp4",
            ptt: true,
            waveform: waveform || [0, 99, 0, 99, 99, 0, 99, 0],
            mentions: sender ? [sender] : []
          },
          { quoted: quotedContact || msg }
        );
        return;
      } catch (e) {
        console.error("RFK mention audio error:", e);
      }
    }
    return await sendMention(msg);
  }
});
