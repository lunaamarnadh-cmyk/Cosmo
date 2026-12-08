const { command, isPrivate } = require("../lib/");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

function unwrapViewOnce(obj) {
  if (!obj) return null;
  if (obj.viewOnceMessageV2?.message) return obj.viewOnceMessageV2.message;
  if (obj.viewOnceMessage?.message) return obj.viewOnceMessage.message;
  if (obj.viewOnceMessageV2Extension?.message) return obj.viewOnceMessageV2Extension.message;
  return obj;
}

command(
  {
    pattern: "vv ?(.*)",
    fromMe: isPrivate,
    desc: "Download view-once image, video, or audio",
    type: "whatsapp",
  },
  async (message) => {
    try {
      const rawQuoted =
        message.quoted?.message ||
        message.quoted?.msg?.message ||
        message.msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage ||
        message.reply_message?.message;

      if (!rawQuoted) {
        return await message.reply("_Reply to a View-Once photo, video, or audio!_");
      }

      const content = unwrapViewOnce(rawQuoted);
      const mediaType = content.imageMessage
        ? "image"
        : content.videoMessage
        ? "video"
        : content.audioMessage
        ? "audio"
        : null;

      if (!mediaType) {
        return await message.reply("_This is not a valid View-Once photo, video, or audio!_");
      }

      const node = content[`${mediaType}Message`];
      const stream = await downloadContentFromMessage(node, mediaType);
      const chunks = [];
      for await (const chunk of stream) {
        chunks.push(chunk);
      }
      const buffer = Buffer.concat(chunks);
      const caption = node.caption || "";

      if (mediaType === "image") {
        await message.client.sendMessage(
          message.jid,
          { image: buffer, caption },
          { quoted: message.data }
        );
      } else if (mediaType === "video") {
        await message.client.sendMessage(
          message.jid,
          { video: buffer, caption },
          { quoted: message.data }
        );
      } else if (mediaType === "audio") {
        await message.client.sendMessage(
          message.jid,
          { audio: buffer, mimetype: "audio/mp4", ptt: node.ptt || false },
          { quoted: message.data }
        );
      }
    } catch (err) {
      console.error("VV Plugin Error:", err);
      await message.reply("_Failed to extract View-Once media!_");
    }
  }
);
