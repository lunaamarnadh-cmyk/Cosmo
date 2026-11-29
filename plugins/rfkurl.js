const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

async function getMediaBuffer(message) {
  const candidates = [
    message.quoted?.message || message.quoted?.msg?.message,
    message.msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage,
    message.msg?.message,
    message.message
  ].filter(Boolean);

  const types = [
    { key: 'imageMessage', mediaType: 'image', ext: 'jpg', mime: 'image/jpeg' },
    { key: 'videoMessage', mediaType: 'video', ext: 'mp4', mime: 'video/mp4' },
    { key: 'audioMessage', mediaType: 'audio', ext: 'mp3', mime: 'audio/mpeg' },
    { key: 'documentMessage', mediaType: 'document', ext: 'bin', mime: 'application/octet-stream' },
    { key: 'stickerMessage', mediaType: 'sticker', ext: 'webp', mime: 'image/webp' }
  ];

  for (const container of candidates) {
    for (const t of types) {
      const node = container[t.key];
      if (node) {
        const stream = await downloadContentFromMessage(node, t.mediaType);
        const chunks = [];
        for await (const chunk of stream) {
          chunks.push(chunk);
        }
        const buffer = Buffer.concat(chunks);
        let ext = t.ext;
        if (t.key === 'documentMessage' && node.fileName && path.extname(node.fileName)) {
          ext = path.extname(node.fileName).slice(1);
        } else if (node.mimetype) {
          const sub = node.mimetype.split('/')[1]?.split(';')[0];
          if (sub) ext = sub;
        }
        return { buffer, ext, mime: node.mimetype || t.mime };
      }
    }
  }
  return null;
}

async function uploadToCatbox(buffer, ext, mime) {
  const form = new FormData();
  form.append('reqtype', 'fileupload');
  const fileName = `rfk_${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const blob = new Blob([buffer], { type: mime });
  form.append('fileToUpload', blob, fileName);

  const res = await fetch('https://catbox.moe/user/api.php', {
    method: 'POST',
    body: form
  });
  const text = (await res.text()).trim();
  if (!res.ok || !text.startsWith('http')) {
    throw new Error(text || `Catbox HTTP ${res.status}`);
  }
  return text;
}

async function sendText(message, text) {
  if (typeof message.reply === 'function') {
    return await message.reply(text);
  }
  const jid = message.jid || message.chat || message.key?.remoteJid;
  if (message.sock && typeof message.sock.sendMessage === 'function' && jid) {
    return await message.sock.sendMessage(jid, { text }, { quoted: message.msg || message });
  }
}

Cosmo(
  {
    pattern: 'uploadurl',
    fromMe: false,
    desc: 'Upload replied or attached media to direct URL',
    type: 'tools'
  },
  async (message) => {
    try {
      const media = await getMediaBuffer(message);
      if (!media || !media.buffer?.length) {
        await sendText(
          message,
          'ഒരു ഇമേജ്, വീഡിയോ, ഓഡിയോ അല്ലെങ്കിൽ ഫയലിന് **reply** ആയി *.rurl* എന്ന് അയക്കുക.'
        );
        return;
      }

      await sendText(message, '⏳ URL ജനറേറ്റ് ചെയ്യുന്നു...');
      const url = await uploadToCatbox(media.buffer, media.ext, media.mime);

      await sendText(
        message,
        `*RFKBOT Direct URL*\n\n🔗 *Link:* ${url}`
      );
    } catch (err) {
      await sendText(message, `❌ URL Upload Error: ${err.message || err}`);
    }
  }
);
