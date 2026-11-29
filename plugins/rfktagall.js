const lib = require('../lib/');
const isPrivate = typeof lib.isPrivate !== 'undefined' ? lib.isPrivate : false;

async function sendText(message, text, extra = {}) {
  if (typeof message.reply === 'function' && !extra.mentions) {
    return await message.reply(text);
  }
  const jid = message.jid || message.chat || message.key?.remoteJid;
  const sock = message.sock || message.client;
  if (sock && typeof sock.sendMessage === 'function' && jid) {
    return await sock.sendMessage(
      jid,
      { text, ...extra },
      { quoted: message.msg || message }
    );
  }
}

async function getGroupParticipants(message, jid) {
  if (Array.isArray(message.participants) && message.participants.length) {
    return message.participants.map((p) => (typeof p === 'string' ? p : p.id || p.jid)).filter(Boolean);
  }
  if (message.metadata?.participants && Array.isArray(message.metadata.participants)) {
    return message.metadata.participants.map((p) => p.id || p.jid).filter(Boolean);
  }
  const sock = message.sock || message.client;
  if (sock && typeof sock.groupMetadata === 'function' && jid.endsWith('@g.us')) {
    const meta = await sock.groupMetadata(jid);
    if (Array.isArray(meta?.participants)) {
      return meta.participants.map((p) => p.id || p.jid).filter(Boolean);
    }
  }
  return [];
}

async function handleTagAll(message, matchText) {
  const jid = message.jid || message.chat || message.key?.remoteJid || '';
  if (!jid.endsWith('@g.us')) {
    await sendText(message, '❌ ഈ കമാൻഡ് ഗ്രൂപ്പുകളിൽ മാത്രമേ പ്രവർത്തിക്കൂ.');
    return;
  }

  const participants = await getGroupParticipants(message, jid);
  if (!participants.length) {
    await sendText(message, '❌ ഗ്രൂപ്പിലെ മെമ്പർമാരെ കണ്ടെത്താൻ കഴിഞ്ഞില്ല.');
    return;
  }

  const customMsg = (matchText || message.reply_message?.text || '').trim();
  const header = customMsg ? `📢 *${customMsg}*\n\n` : `📢 *EVERYONE*\n\n`;
  const lines = participants.map((jidItem, idx) => {
    const num = jidItem.split('@')[0].split(':')[0];
    return `${idx + 1}. @${num}`;
  });

  const fullText = `${header}${lines.join('\n')}`;
  await sendText(message, fullText, { mentions: participants });
}

Cosmo(
  {
    pattern: 'tagall',
    fromMe: isPrivate,
    type: 'group',
    desc: 'Tag all members in a group'
  },
  async (message, match) => {
    try {
      await handleTagAll(message, match);
    } catch (err) {
      await sendText(message, `❌ TagAll Error: ${err.message || err}`);
    }
  }
);

Cosmo(
  {
    on: 'text',
    fromMe: isPrivate,
    dontAddCommandList: true
  },
  async (message) => {
    try {
      if (message.isBot) return false;
      const body = (
        message.body ||
        message.msg?.message?.conversation ||
        message.msg?.message?.extendedTextMessage?.text ||
        ''
      ).trim();

      const m = body.match(/^\.?tagall(?:\s+([\s\S]+))?$/i);
      if (!m) return false;

      await handleTagAll(message, m[1] || '');
      return true;
    } catch (_) {
      return false;
    }
  }
);
