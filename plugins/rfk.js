'use strict';

const axios = require('axios');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Cosmo } = require('../lib');

const DB_PATH = path.join(__dirname, '..', '.rfk_tempmails.json');
const GM_API = 'https://api.guerrillamail.com/ajax.php';

function loadMailDB() {
  try {
    if (fs.existsSync(DB_PATH)) return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } catch {}
  return {};
}

function saveMailDB(data) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
  } catch {}
}

function randomHex(bytes = 6) {
  return crypto.randomBytes(bytes).toString('hex');
}

function extractOtp(text = '') {
  const m = String(text).match(/\b(\d{4,8})\b/);
  return m ? m[1] : null;
}

async function createMailTmAccount() {
  const headers = {
    Accept: 'application/ld+json, application/json',
    'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0; RFK-MODS)',
  };
  const domRes = await axios.get('https://api.mail.tm/domains', { headers, timeout: 12000 });
  const domains = domRes.data?.['hydra:member'] || [];
  const active = domains.find((d) => d && d.isActive !== false && d.domain);
  if (!active) throw new Error('No mail.tm domain');

  const address = `rfk${randomHex(4)}@${active.domain}`;
  const password = randomHex(10);

  await axios.post('https://api.mail.tm/accounts', { address, password }, { headers, timeout: 12000 });
  const tokRes = await axios.post('https://api.mail.tm/token', { address, password }, { headers, timeout: 12000 });

  return { provider: 'mailtm', address, password, token: tokRes.data.token, createdAt: Date.now() };
}

async function createGuerrillaAccount() {
  const headers = { 'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0)' };
  const res = await axios.get(`${GM_API}?f=get_email_address&lang=en`, { headers, timeout: 12000 });
  const sidToken = res.data?.sid_token;
  if (!sidToken) throw new Error('Guerrilla init failed');

  const user = `rfk${randomHex(3)}`;
  let setData = {};
  try {
    const setRes = await axios.get(
      `${GM_API}?f=set_email_user&email_user=${encodeURIComponent(user)}&sid_token=${encodeURIComponent(sidToken)}`,
      { headers, timeout: 12000 }
    );
    setData = setRes.data || {};
  } catch {}

  return {
    provider: 'guerrilla',
    address: setData.email_addr || `${user}@guerrillamailblock.com`,
    password: randomHex(10),
    sidToken: setData.sid_token || sidToken,
    createdAt: Date.now(),
  };
}

async function fetchInbox(acc) {
  if (acc.provider === 'mailtm' && acc.token) {
    const res = await axios.get('https://api.mail.tm/messages', {
      headers: { Authorization: `Bearer ${acc.token}` },
      timeout: 12000,
    });
    const list = res.data?.['hydra:member'] || [];
    const out = [];
    for (const item of list.slice(0, 5)) {
      try {
        const d = await axios.get(`https://api.mail.tm/messages/${item.id}`, {
          headers: { Authorization: `Bearer ${acc.token}` },
          timeout: 12000,
        });
        out.push({
          from: d.data?.from?.address || 'Unknown',
          subject: d.data?.subject || '(No Subject)',
          body: String(d.data?.text || d.data?.intro || '').trim(),
        });
      } catch {
        out.push({
          from: item.from?.address || 'Unknown',
          subject: item.subject || '(No Subject)',
          body: String(item.intro || '').trim(),
        });
      }
    }
    return out;
  }

  const res = await axios.get(
    `${GM_API}?f=get_email_list&offset=0&sid_token=${encodeURIComponent(acc.sidToken)}`,
    { headers: { 'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0)' }, timeout: 12000 }
  );
  const list = Array.isArray(res.data?.list) ? res.data.list : [];
  return list.slice(0, 5).map((m) => ({
    from: m.mail_from || 'Unknown',
    subject: m.mail_subject || '(No Subject)',
    body: String(m.mail_excerpt || '').replace(/<[^>]+>/g, ' ').trim(),
  }));
}

Cosmo(
  {
    pattern: 'tempmail',
    alias: ['rfkmail', 'tmail', 'checkmail', 'inbox', 'delmail'],
    fromMe: false,
    desc: 'RFKBOT Temp Mail generator & OTP reader',
    type: 'tools',
  },
  async (ctx) => {
    const { sock, msg, jid } = ctx;
    const send = (text) => sock.sendMessage(jid, { text }, { quoted: msg });

    const raw = (
      msg?.message?.conversation ||
      msg?.message?.extendedTextMessage?.text ||
      ctx?.body ||
      ''
    ).trim();
    const parts = raw.split(/\s+/);
    const cmd = (parts[0] || '').replace(/^[.!\/#]/, '').toLowerCase();
    const sub = (parts[1] || '').toLowerCase();

    const senderJid = msg?.key?.participant || ctx?.sender || jid;
    const userKey = String(senderJid).split(':')[0].split('@')[0];
    const db = loadMailDB();

    if (cmd === 'delmail' || sub === 'del') {
      delete db[userKey];
      saveMailDB(db);
      return send('🗑️ Temp Mail session deleted.');
    }

    if (cmd === 'checkmail' || cmd === 'inbox' || sub === 'otp' || sub === 'check') {
      const acc = db[userKey];
      if (!acc) return send('❌ Active Temp Mail ഇല്ല. `tempmail` അല്ലെങ്കിൽ `rfkmail` അയക്കുക.');

      try {
        const msgs = await fetchInbox(acc);
        if (!msgs.length) {
          return send(`📭 *Inbox Empty*\n📧 Email: \`${acc.address}\``);
        }
        const lines = [`📬 *RFKBOT INBOX (${msgs.length})*`, `📧 Email: \`${acc.address}\``, ''];
        msgs.forEach((m, i) => {
          const otp = extractOtp(`${m.subject} ${m.body}`);
          lines.push(`*${i + 1}.* From: ${m.from}`);
          lines.push(`Subject: ${m.subject}`);
          if (otp) lines.push(`OTP: *${otp}*`);
          lines.push(`Message: ${m.body.slice(0, 400) || '[HTML Email]'}`);
          lines.push('');
        });
        return send(lines.join('\n').trim());
      } catch {
        return send('❌ Inbox fetch failed. വീണ്ടും `tempmail` അയക്കുക.');
      }
    }

    await send('⏳ Temp Mail തയ്യാറാക്കുന്നു...');

    let account;
    try {
      account = await createMailTmAccount();
    } catch {
      account = await createGuerrillaAccount();
    }

    db[userKey] = account;
    saveMailDB(db);

    return send(
      `RFKBOT Temp Mail Created\n\n` +
      `📧 Email: \`${account.address}\`\n` +
      `🔑 Password: \`${account.password}\`\n\n` +
      `മെയിലുകൾ/OTP പരിശോധിക്കാൻ .checkmail എന്ന് അയക്കുക.`
    );
  }
);
