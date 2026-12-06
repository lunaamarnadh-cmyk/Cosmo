const { jidNormalizedUser } = require('@whiskeysockets/baileys');

function getTargetJid(message, match) {
  const raw = (match || '').trim();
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

  if (raw) {
    const digits = raw.replace(/[^0-9]/g, '');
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
    pattern: 'checkblock',
    fromMe: true,
    desc: 'Check if a user is in your WhatsApp blocklist',
    type: 'tools'
  },
  async (message, match) => {
    try {
      const sock = message.sock || message.client;
      if (!sock || typeof sock.fetchBlocklist !== 'function') {
        await sendText(message, '❌ Blocklist API ലഭ്യമല്ല.');
        return;
      }

      const targetJid = getTargetJid(message, match);
      if (!targetJid) {
        await sendText(
          message,
          'നമ്പർ നൽകുകയോ, മെസ്സേജിന് *reply* ചെയ്യുകയോ ചെയ്ത് *.checkblock* അയക്കുക.\nഉദാഹരണം: *.checkblock 919876543210*'
        );
        return;
      }

      const blocklist = await sock.fetchBlocklist();
      const normalizedList = (blocklist || []).map((j) => jidNormalizedUser(j));
      const isBlockedByMe = normalizedList.includes(targetJid);

      await sendText(
        message,
        `🔍 *Block Status Check*\n\n• *User:* @${targetJid.split('@')[0]}\n• *In Your Blocklist:* ${isBlockedByMe ? 'Yes 🚫' : 'No ✅'}\n\nℹ️ *ശ്രദ്ധിക്കുക:* മറ്റൊരാൾ നമ്മളെ ബ്ലോക്ക് ചെയ്തോ എന്ന് വാട്സാപ്പ് നേരിട്ട് പുറത്തുവിടാറില്ല; ബ്ലോക്ക് ചെയ്ത അക്കൗണ്ടിലേക്ക് നേരിട്ട് മെസ്സേജ് അയക്കാനും കഴിയില്ല.`
      );
    } catch (err) {
      await sendText(message, `❌ Block Check Error: ${err.message || err}`);
    }
  }
);
