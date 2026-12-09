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
      let buff = null;
      if (typeof message.reply_message.download === "function") {
        buff = await message.reply_message.download();
      } else if (message.client && typeof message.client.downloadMediaMessage === "function") {
        buff = await message.client.downloadMediaMessage(message.reply_message);
      } else if (message.client && typeof message.client.save === "function") {
        const saved = await message.client.save(message.reply_message);
        buff = saved?.buff || saved;
      }
      if (!buff) {
        return await message.reply("_Failed to download View-Once media!_");
      }
      const mtype = JSON.stringify(message.reply_message.data || message.reply_message || "");
      const caption = message.reply_message.text || "";
      if (mtype.includes("videoMessage")) {
        return await message.send(buff, { caption }, "video");
      } else if (mtype.includes("audioMessage")) {
        return await message.send(buff, { mimetype: "audio/mp4" }, "audio");
      } else {
        return await message.send(buff, { caption }, "image");
      }
    } catch (err) {
      await message.reply("_VV Error: " + err.message + "_");
    }
  }
);
