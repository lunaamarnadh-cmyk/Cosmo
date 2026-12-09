const { Cosmo } = require("../lib/");

Cosmo(
  {
    pattern: "vv",
    fromMe: true,
    desc: "Download view-once image, video, or audio",
    type: "whatsapp",
  },
  async (message) => {
    try {
      if (!message.reply_message) {
        return await message.reply("_Reply to a View-Once photo, video, or audio!_");
      }
      const quotedMsg = message.reply_message.msg || message.reply_message.data || message.reply_message;
      const buff = await message.downloadMediaMessage(quotedMsg);
      if (!buff) {
        return await message.reply("_Failed to download View-Once media!_");
      }
      const raw = JSON.stringify(quotedMsg || "");
      const caption = message.reply_message.text || "";
      if (raw.includes("videoMessage") || message.reply_message.video) {
        return await message.send(buff, { caption }, "video");
      } else if (raw.includes("audioMessage") || message.reply_message.audio) {
        return await message.send(buff, { mimetype: "audio/mp4" }, "audio");
      } else {
        return await message.send(buff, { caption }, "image");
      }
    } catch (err) {
      await message.reply("_VV Error: " + err.message + "_");
    }
  }
);
