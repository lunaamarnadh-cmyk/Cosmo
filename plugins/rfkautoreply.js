const fs = require('fs');
const path = require('path');

const configPath = path.join(__dirname, '../lib/rfk_autoreply.json');
const lastReplied = new Map();

function loadConfig() {
  try {
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf8'));
    }
  } catch (_) {}
  return {
    enabled: false,
    cooldownMs: 30000,
    replyText: 'ഹലോ! ഞാൻ ഇപ്പോൾ ഓൺലൈനിൽ ഇല്ല. മെസ്സേജ് കണ്ടാലുടൻ മറുപടി നൽകാം. — *RFK BOT MODS*'
  };
}

function saveConfig(cfg) {
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2));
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
    pattern: 'autoreply',
    fromMe: true,
    desc: 'Toggle auto reply or set custom auto reply text',
    type: 'owner'
  },
  async (message, match) => {
    const cfg = loadConfig();
    const arg = (match || '').trim();

    if (!arg) {
      await sendText(
        message,
        `*Auto Reply Status:* ${cfg.enabled ? 'ON ✅' : 'OFF ❌'}\n\n*Message:*\n${cfg.replyText}\n\n*ഉപയോഗിക്കേണ്ട രീതി:*\n• *.autoreply on*\n• *.autoreply off*\n• *.autoreply set നിങ്ങളുടെ മറുപടി*`
      );
      return;
    }

    if (arg.toLowerCase() === 'on') {
      cfg.enabled = true;
      saveConfig(cfg);
      await sendText(message, '✅ *Auto Reply* ഓൺ ചെയ്തു!');
      return;
    }

    if (arg.toLowerCase() === 'off') {
      cfg.enabled = false;
      saveConfig(cfg);
      await sendText(message, '❌ *Auto Reply* ഓഫ് ചെയ്തു!');
      return;
    }

    if (arg.toLowerCase().startsWith('set ')) {
      const newText = arg.slice(4).trim();
      if (!newText) {
        await sendText(message, 'മറുപടി വാചകം കൂടി നൽകുക. ഉദാഹരണം: *.autoreply set ഞാൻ ഇപ്പോൾ തിരക്കിലാണ്*');
        return;
      }
      cfg.replyText = newText;
      saveConfig(cfg);
      await sendText(message, `✅ Auto Reply മെസ്സേജ് മാറ്റി:\n\n${newText}`);
      return;
    }

    await sendText(message, 'ശരിയായ കമാൻഡ് ഉപയോഗിക്കുക: *.autoreply on*, *.autoreply off*, അല്ലെങ്കിൽ *.autoreply set <text>*');
  }
);

Cosmo(
  {
    on: 'text',
    fromMe: false
  },
  async (message) => {
    try {
      const cfg = loadConfig();
      if (!cfg.enabled) return;

      const jid = message.jid || message.chat || message.key?.remoteJid;
      if (!jid || jid === 'status@broadcast' || jid.endsWith('@newsletter')) return;
      if (message.key?.fromMe) return;

      const body = (message.body || message.text || '').trim();
      if (!body || body.startsWith('.')) return;

      const sender = message.sender || message.participant || jid;
      const now = Date.now();
      const prev = lastReplied.get(sender) || 0;
      if (now - prev < (cfg.cooldownMs || 30000)) return;

      lastReplied.set(sender, now);
      await sendText(message, cfg.replyText);
    } catch (_) {}
  }
);
