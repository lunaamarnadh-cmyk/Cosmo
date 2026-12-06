const crypto = require('crypto');
const https = require('https');
const path = require('path');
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

function postMultipart({ hostname, path: reqPath, fieldName, fileName, mime, buffer, extraFields = {} }) {
  return new Promise((resolve, reject) => {
    const boundary = '----RFKBoundary' + crypto.randomBytes(12).toString('hex');
    const parts = [];

    for (const [k, v] of Object.entries(extraFields)) {
      parts.push(
        Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`
        )
      );
    }

    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${fileName}"\r\nContent-Type: ${mime}\r\n\r\n`
      )
    );
    parts.push(buffer);
    parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));

    const body = Buffer.concat(parts);

    const req = https.request(
      {
        hostname,
        path: reqPath,
        method: 'POST',
        family: 4,
        timeout: 30000,
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': body.length,
          'User-Agent': 'curl/8.5.0'
        }
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          const trimmed = data.trim();
          if (res.statusCode >= 200 && res.statusCode < 300 && trimmed.startsWith('http')) {
            resolve(trimmed);
          } else {
            reject(new Error(`${hostname} (${res.statusCode}): ${trimmed || 'Empty response'}`));
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`${hostname}: timeout`));
    });
    req.on('error', (err) => reject(new Error(`${hostname}: ${err.message || err.code || err}`)));
    req.write(body);
    req.end();
  });
}

async function uploadMedia(buffer, ext, mime) {
  const fileName = `rfk_${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const targets = [
    () =>
      postMultipart({
        hostname: 'catbox.moe',
        path: '/user/api.php',
        fieldName: 'fileToUpload',
        fileName,
        mime,
        buffer,
        extraFields: { reqtype: 'fileupload' }
      }),
    () =>
      postMultipart({
        hostname: 'litterbox.catbox.moe',
        path: '/resources/internals/api.php',
        fieldName: 'fileToUpload',
        fileName,
        mime,
        buffer,
        extraFields: { reqtype: 'fileupload', time: '72h' }
      }),
    () =>
      postMultipart({
        hostname: '0x0.st',
        path: '/',
        fieldName: 'file',
        fileName,
        mime,
        buffer
      })
  ];

  const errors = [];
  for (const fn of targets) {
    try {
      return await fn();
    } catch (e) {
      errors.push(e.message || String(e));
    }
  }
  throw new Error(errors.join(' | '));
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
          'ഒരു ഇമേജ്, വീഡിയോ, ഓഡിയോ അല്ലെങ്കിൽ ഫയലിന് *reply* ആയി *.uploadurl* എന്ന് അയക്കുക.'
        );
        return;
      }

      await sendText(message, '⏳ URL ജനറേറ്റ് ചെയ്യുന്നു...');
      const url = await uploadMedia(media.buffer, media.ext, media.mime);

      await sendText(
        message,
        `*RFKBOT Direct URL*\n\n🔗 *Link:* ${url}`
      );
    } catch (err) {
      await sendText(message, `❌ URL Upload Error: ${err.message || err}`);
    }
  }
);
