const crypto = require('crypto');

const API_BASE = 'https://api.mail.tm';
const sessions = new Map();

async function reqJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = { raw: text };
  }
  if (!res.ok) {
    throw new Error(data?.message || data?.['hydra:description'] || `HTTP ${res.status}`);
  }
  return data;
}

async function createTempMail() {
  const domainsData = await reqJson(`${API_BASE}/domains`);
  const members = Array.isArray(domainsData) ? domainsData : (domainsData['hydra:member'] || []);
  const domainObj = members.find(d => d.isActive !== false && d.domain) || members[0];
  if (!domainObj?.domain) throw new Error('No active mail domain available');

  const rand = crypto.randomBytes(5).toString('hex');
  const address = `rfk${rand}@${domainObj.domain}`;
  const password = crypto.randomBytes(10).toString('hex');

  await reqJson(`${API_BASE}/accounts`, {
    method: 'POST',
    body: JSON.stringify({ address, password })
  });

  const tokenData = await reqJson(`${API_BASE}/token`, {
    method: 'POST',
    body: JSON.stringify({ address, password })
  });

  return {
    address,
    password,
    token: tokenData.token,
    id: tokenData.id
  };
}

async function fetchMessages(token) {
  const data = await reqJson(`${API_BASE}/messages`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  return Array.isArray(data) ? data : (data['hydra:member'] || []);
}

async function fetchMessageDetail(token, msgId) {
  return await reqJson(`${API_BASE}/messages/${msgId}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
}

async function runTempMail(sock, m, extra = {}) {
  const chatId = m?.chat || m?.key?.remoteJid;
  if (!chatId || !sock || typeof sock.sendMessage !== 'function') return;

  const bodyText = String(
    extra.body ||
    m?.message?.conversation ||
    m?.message?.extendedTextMessage?.text ||
    ''
  ).trim();

  const parts = bodyText.split(/\s+/);
  const cmd = (parts[0] || '').toLowerCase();
  const arg1 = (parts[1] || '').trim();

  const reply = async (text) => {
    if (typeof extra.reply === 'function') {
      await extra.reply(text);
    } else {
      await sock.sendMessage(chatId, { text }, { quoted: m });
    }
  };

  try {
    if (cmd.endsWith('checkmail') || cmd.endsWith('inbox') || arg1.toLowerCase() === 'check') {
      const targetEmail = arg1.includes('@') ? arg1.toLowerCase() : null;
      let session = null;

      if (targetEmail && sessions.has(targetEmail)) {
        session = sessions.get(targetEmail);
      } else {
        for (const [, val] of sessions.entries()) {
          if (val.chatId === chatId) {
            session = val;
            break;
          }
        }
      }

      if (!session?.token) {
        await reply('Active Temp Mail കാണുന്നില്ല.\nപുതിയത് ഉണ്ടാക്കാൻ *.tempmail* എന്ന് അയക്കുക.');
        return;
      }

      const msgs = await fetchMessages(session.token);
      if (!msgs.length) {
        await reply(`*Temp Mail Inbox*\nEmail: \`${session.address}\`\n\nപുതിയ മെയിലുകൾ ഒന്നും വന്നിട്ടില്ല.`);
        return;
      }

      const latest = msgs[0];
      let detail = latest;
      try {
        detail = await fetchMessageDetail(session.token, latest.id);
      } catch (_) {}

      const fromAddr = detail.from?.address || latest.from?.address || 'Unknown';
      const subject = detail.subject || latest.subject || '(No Subject)';
      const bodyPreview = (detail.text || detail.intro || latest.intro || '').trim().slice(0, 800) || '(Empty)';

      await reply(
        `*Temp Mail Latest Message*\n` +
        `To: \`${session.address}\`\n` +
        `From: ${fromAddr}\n` +
        `Subject: ${subject}\n` +
        `Total Messages: ${msgs.length}\n\n` +
        `${bodyPreview}`
      );
      return;
    }

    await reply('⏳ Temp Mail തയ്യാറാക്കുന്നു...');
    const created = await createTempMail();
    sessions.set(created.address.toLowerCase(), { ...created, chatId });

    await reply(
      `*RFKBOT Temp Mail Created*\n\n` +
      `📧 *Email:* \`${created.address}\`\n` +
      `🔑 *Password:* \`${created.password}\`\n\n` +
      `മെയിലുകൾ/OTP പരിശോധിക്കാൻ *.checkmail* എന്ന് അയക്കുക.`
    );
  } catch (err) {
    await reply(`❌ Temp Mail Error: ${err.message || err}`);
  }
}

module.exports = {
  command: ['tempmail', 'tmail', 'checkmail', 'inbox'],
  pattern: 'tempmail',
  desc: 'Generate temporary email and check inbox',
  category: 'tools',
  execute: runTempMail,
  run: runTempMail,
  on: runTempMail
};
