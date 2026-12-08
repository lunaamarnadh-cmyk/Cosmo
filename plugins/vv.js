const { System, isPrivate } = require("../lib/");

System(
  {
    pattern: "vv",
    fromMe: isPrivate,
    desc: "Download view-once image, video, or audio",
    type: "whatsapp",
  },
  async (message) => {
    try {
      if (!message.reply_message) {
        return await message.reply("_Reply to a View-Once photo, video, or audio!_");
      }

      const { buff, mime } = await message.client.save(message.reply_message);
      if (!buff) {
        return await message.reply("_Failed to download View-Once media!_");
      }

      const caption = message.reply_message.text || "";

      if (mime && mime.startsWith("image/")) {
        return await message.send(buff, { caption }, "image");
      } else if (mime && mime.startsWith("video/")) {
        return await message.send(buff, { caption }, "video");
      } else if (mime && mime.startsWith("audio/")) {
        return await message.send(buff, { mimetype: "audio/mp4" }, "audio");
      } else {
        return await message.reply("_This is not a valid View-Once photo, video, or audio!_");
      }
    } catch (err) {
      console.error("VV Plugin Error:", err);
      await message.reply("_Failed to extract View-Once media!_");
    }
  }
);
