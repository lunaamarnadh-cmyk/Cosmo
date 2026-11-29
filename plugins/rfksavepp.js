const https = require('https');
const { jidNormalizedUser } = require('@whiskeysockets/baileys');

function fetchBuffer(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        family: 4,
        timeout: 15000,
        headers: {
          'User-Agent': 'Mozilla/5.0'
        }
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return fetchBuffer(res.headers.location).then(resolve).catch(reject);
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`Image download HTTP ${res.statusCode}`));
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
      }
    );
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Download timeout'));
    });
    req.on('error', (err) => reject(err));
  });
}

function extractTargetJid(message, match) {
  const rawMatch = (match || '').trim();
  const mentioned =
    message.mention ||
    message.mentionedJid ||
    message.msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid ||
    [];

  if (Array.isArray(mentioned) && mentioned.length > 0) {
    return jidNormalizedUser(mentioned[0]);
  }

  const quotedSender =
    message.quoted?.sender ||
    message.quoted?.participant ||
    message.msg?.message?.extendedTextMessage?.contextInfo?.participant;

  if (quotedSender) {
    return jidNormalizedUser(quotedSender);
  }

  if (rawMatch) {
    const digits = rawMatch.replace(/[^0-9]/g, '');
    if (digits.length >= 7) {
      return jidNormalizedUser(`${digits}@s.whatsapp.net`);
    }
  }

  const chatJid = message.jid || message.chat || message.key?.remoteJid;
  if (chatJid && chatJid.endsWith('@s.whatsapp.net')) {
    return jidNormalizedUser(chatJid);
  }

  return null;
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
    pattern: 'savepp',
    fromMe: false,
    desc: 'Download and send a WhatsApp profile picture',
    type: 'tools'
  },
  async (message, match) => {
    try {
      const sock = message.sock || message.client;
      const chatJid = message.jid || message.chat || message.key?.remoteJid;
      if (!sock || typeof sock.profilePictureUrl !== 'function' || !chatJid) {
        await sendText(message, '❌ Bot socket ലഭ്യമല്ല.');
        return;
      }

      const targetJid = extractTargetJid(message, match);
      if (!targetJid) {
        await sendText(
          message,
          'ഒരു മെസ്സേജിന് *reply* ആയി, അല്ലെങ്കിൽ നമ്പർ/mention ഒപ്പം *.savepp* എന്ന് അയക്കുക.\n\n*ഉദാഹരണം:*\n• *.savepp* (ചാറ്റിലോ reply ചെയ്ത മെസ്സേജിലോ)\n• *.savepp 919876543210*'
        );
        return;
      }

      await sendText(message, '⏳ പ്രൊഫൈൽ ഫോട്ടോ എടുക്കുന്നു...');

      let ppUrl = null;
      try {
        ppUrl = await sock.profilePictureUrl(targetJid, 'image');
      } catch (_) {
        ppUrl = await sock.profilePictureUrl(targetJid, 'preview').catch(() => null);
      }

      if (!ppUrl) {
        await sendText(message, '❌ ഈ അക്കൗണ്ടിന്റെ/ഗ്രൂപ്പിന്റെ പ്രൊഫൈൽ ഫോട്ടോ ലഭ്യമല്ല (അല്ലെങ്കിൽ പ്രൈവറ്റ് ആണ്).');
        return;
      }

      const imgBuffer = await fetchBuffer(ppUrl);
      await sock.sendMessage(
        chatJid,
        {
          image: imgBuffer,
          caption: `🖼️ *Profile Picture Saved*\n• *User:* @${targetJid.split('@')[0]}`,
          mentions: [targetJid]
        },
        { quoted: message.msg || message }
      );
    } catch (err) {
      await sendText(message, `❌ Save PP Error: ${err.message || err}`);
    }
  }
);
