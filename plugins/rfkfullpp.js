const { downloadContentFromMessage, jidNormalizedUser } = require('@whiskeysockets/baileys');

async function getImageBuffer(message) {
  const candidates = [
    message.quoted?.message || message.quoted?.msg?.message,
    message.msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage,
    message.msg?.message,
    message.message
  ].filter(Boolean);

  for (const container of candidates) {
    const node = container.imageMessage;
    if (node) {
      const stream = await downloadContentFromMessage(node, 'image');
      const chunks = [];
      for await (const chunk of stream) {
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    }
  }
  return null;
}

async function makeSquareFullDP(buffer) {
  try {
    const sharp = require('sharp');
    const meta = await sharp(buffer).metadata();
    const size = Math.max(meta.width || 640, meta.height || 640);

    const bg = await sharp(buffer)
      .resize(size, size, { fit: 'cover' })
      .blur(25)
      .toBuffer();

    const fg = await sharp(buffer)
      .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .toBuffer();

    return await sharp(bg)
      .composite([{ input: fg }])
      .jpeg({ quality: 92 })
      .toBuffer();
  } catch (_) {}

  try {
    const Jimp = require('jimp');
    const img = await Jimp.read(buffer);
    const w = img.bitmap.width;
    const h = img.bitmap.height;
    const size = Math.max(w, h);

    const bg = img.clone().cover(size, size).blur(20);
    const fg = img.clone().contain(size, size);
    bg.composite(fg, 0, 0);

    return await bg.quality(92).getBufferAsync(Jimp.MIME_JPEG);
  } catch (_) {}

  return buffer;

cat << 'EOF' > plugins/rfkfullpp.js
const { downloadContentFromMessage, jidNormalizedUser } = require('@whiskeysockets/baileys');

async function getImageBuffer(message) {
  const candidates = [
    message.quoted?.message || message.quoted?.msg?.message,
    message.msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage,
    message.msg?.message,
    message.message
  ].filter(Boolean);

  for (const container of candidates) {
    const node = container.imageMessage;
    if (node) {
      const stream = await downloadContentFromMessage(node, 'image');
      const chunks = [];
      for await (const chunk of stream) {
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    }
  }
  return null;
}

async function makeSquareFullDP(buffer) {
  try {
    const sharp = require('sharp');
    const meta = await sharp(buffer).metadata();
    const size = Math.max(meta.width || 640, meta.height || 640);

    const bg = await sharp(buffer)
      .resize(size, size, { fit: 'cover' })
      .blur(25)
      .toBuffer();

    const fg = await sharp(buffer)
      .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .toBuffer();

    return await sharp(bg)
      .composite([{ input: fg }])
      .jpeg({ quality: 92 })
      .toBuffer();
  } catch (_) {}

  try {
    const Jimp = require('jimp');
    const img = await Jimp.read(buffer);
    const w = img.bitmap.width;
    const h = img.bitmap.height;
    const size = Math.max(w, h);

    const bg = img.clone().cover(size, size).blur(20);
    const fg = img.clone().contain(size, size);
    bg.composite(fg, 0, 0);

    return await bg.quality(92).getBufferAsync(Jimp.MIME_JPEG);
  } catch (_) {}

  return buffer;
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
    pattern: 'fullpp',
    fromMe: true,
    desc: 'Set Full Profile Picture without cropping',
    type: 'owner'
  },
  async (message) => {
    try {
      const sock = message.sock || message.client;
      if (!sock || typeof sock.updateProfilePicture !== 'function') {
        await sendText(message, '❌ Bot socket ലഭ്യമല്ല.');
        return;
      }

      const rawBuffer = await getImageBuffer(message);
      if (!rawBuffer || !rawBuffer.length) {
        await sendText(
          message,
          'ഒരു ഫോട്ടോയ്ക്ക് *reply* ആയി *.fullpp* എന്ന് അയക്കുക.'
        );
        return;
      }

      await sendText(message, '⏳ Full DP സെറ്റ് ചെയ്യുന്നു...');
      const finalBuffer = await makeSquareFullDP(rawBuffer);

      const rawId = sock.user?.id || sock.authState?.creds?.me?.id;
      const botJid = jidNormalizedUser(rawId);

      await sock.updateProfilePicture(botJid, finalBuffer);
      await sendText(message, '✅ *Full DP* വിജയകരമായി സെറ്റ് ചെയ്തു!');
    } catch (err) {
      await sendText(message, `❌ Full DP Error: ${err.message || err}`);
    }
  }
);
