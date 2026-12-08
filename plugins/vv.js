const { command, isPrivate } = require("../lib/");

command(
  {
    pattern: "vv ?(.*)",
    fromMe: isPrivate,
    desc: "Download view-once image, video, or audio",
    type: "whatsapp",
  },
  async (message, match, m) => {
    try {
      if (!message.reply_message) {
        return await message.reply("_Reply to a View-Once photo, video, or audio!_");
      }

      const quoted = m.quoted;
      if (!quoted) {
        return await message.reply("_Please reply to a valid View-Once message!_");
      }

      // Check if message is viewOnce or unwrap viewOnce container
      let viewOnceMsg =
        quoted.message?.viewOnceMessageV2?.message ||
        quoted.message?.viewOnceMessage?.message ||
        quoted.message?.viewOnceMessageV2Extension?.message ||
        quoted.message;

      const msgType = Object.keys(viewOnceMsg || {})[0];

      if (!["imageMessage", "videoMessage", "audioMessage"].includes(msgType)) {
        return await message.reply("_This is not a valid View-Once photo, video, or audio!_");
      }

      const buffer = await quoted.download();
      if (!buffer) {
        return await message.reply("_Failed to download View-Once media!_");
      }

      const caption = viewOnceMsg[msgType]?.caption || "";

      if (msgType === "imageMessage") {
        await message.client.sendMessage(
          message.jid,
          { image: buffer, caption },
          { quoted: message.data }
        );
      } else if (msgType === "videoMessage") {
        await message.client.sendMessage(
          message.jid,
          { video: buffer, caption },
          { quoted: message.data }
        );
      } else if (msgType === "audioMessage") {
        await message.client.sendMessage(
          message.jid,
          { audio: buffer, mimetype: "audio/mp4", ptt: viewOnceMsg[msgType]?.ptt || false },
          { quoted: message.data }
        );
      }
    } catch (err) {
      console.error("VV Plugin Error:", err);
      await message.reply("_Error extracting View-Once media!_");
    }
  }
);
