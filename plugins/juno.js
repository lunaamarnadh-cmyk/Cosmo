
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
  const address = `juno${rand}@${domainObj.domain}`;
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
    pattern: 'Tempmail',
    fromMe: false,
    desc: 'Generate temporary email address',
    type: 'tools'
  },
  async (message) => {
    const chatId = message.jid || message.chat || message.key?.remoteJid;
    try {
      await sendText(message, '⏳ Preparing Temp Mail...');
      const created = await createTempMail();
      sessions.set(created.address.toLowerCase(), { ...created, chatId });
      await sendText(
        message,
        `🖐🏻 *JUNO TEMP MAIL CREATED!!*\n\n` +
        `✉️ *Email:* ${created.address}\n` +
        `🔐 *Password:* ${created.password}\n\n` +
        `📥 *INBOX*         .junoinbox\n` +
        `🔑 *OTP*            .junootp\n` +
        `🔒 *PASSWORD* .junopass`
      );
    } catch (err) {
      await sendText(message, `❌ Temp Mail Error: ${err.message || err}`);
    }
  }
);

Cosmo(
  {
    pattern: 'Checkmail',
    fromMe: false,
    desc: 'Check latest temporary email messages',
    type: 'tools'
  },
  async (message) => {
    const chatId = message.jid || message.chat || message.key?.remoteJid;
    const rawBody = String(message.body || message.text || '').trim();
    const arg1 = rawBody.split(/\s+/)[1]?.trim();
    try {
      const targetEmail = arg1 && arg1.includes('@') ? arg1.toLowerCase() : null;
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
        await sendText(message, 'Active Temp Mail not found.\nSend *.tempmail* to create a new one.');
        return;
      }
      const msgs = await fetchMessages(session.token);
      if (!msgs.length) {
        await sendText(message, `*Temp Mail Inbox*\nEmail: \`${session.address}\`\n\nNo new emails have arrived yet.`);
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
      await sendText(
        message,
        `*Temp Mail Latest Message*\n` +
        `To: \`${session.address}\`\n` +
        `From: ${fromAddr}\n` +
        `Subject: ${subject}\n` +
        `Total Messages: ${msgs.length}\n\n` +
        `${bodyPreview}`
      );
    } catch (err) {
      await sendText(message, `❌ Check Mail Error: ${err.message || err}`);
    }
  }
);
