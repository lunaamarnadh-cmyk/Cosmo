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
    if (fs.existsSync(DB_PATH)) {
      return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    }
  } catch {}
  return {};
}

function saveMailDB(data) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
  } catch {}
}

function randomString(len = 8) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function extractOtp(text = '') {
  const m = String(text).match(/\b(\d{4,8})\b/);
  return m ? m[1] : null;
}

async function createMailTmAccount(customPrefix = '') {
  const headers = {
    Accept: 'application/ld+json, application/json',
    'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0; RFK-MODS)',
  };
  const domainRes = await axios.get('https://api.mail.tm/domains', { headers, timeout: 15000 });
  const domains = domainRes.data?.['hydra:member'] || [];
  const active = domains.find((d) => d && d.isActive !== false && d.domain);
  if (!active) throw new Error('No mail domains available right now.');

  const clean = String(customPrefix || '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const user = clean.startsWith('rfk') ? clean : `rfk${clean || randomString(6)}`;
  const address = `${user}@${active.domain}`;
  const password = `Rfk#${crypto.randomBytes(5).toString('hex')}`;

  await axios.post('https://api.mail.tm/accounts', { address, password }, { headers, timeout: 15000 });
  const tokenRes = await axios.post('https://api.mail.tm/token', { address, password }, { headers, timeout: 15000 });

  return {
    provider: 'mailtm',
    address,
    password,
    token: tokenRes.data.token,
    createdAt: Date.now(),
  };
}

async function createGuerrillaFallback(customPrefix = '') {
  const headers = { 'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0)' };
  const res = await axios.get(`${GM_API}?f=get_email_address&lang=en`, { headers, timeout: 15000 });
  const sidToken = res.data?.sid_token;
  if (!sidToken) throw new Error('Guerrilla init failed');

  const clean = String(customPrefix || '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const user = clean.startsWith('rfk') ? clean : `rfk${clean || randomString(5)}`;

  let setData = {};
  try {
    const setRes = await axios.get(
      `${GM_API}?f=set_email_user&email_user=${encodeURIComponent(user)}&sid_token=${encodeURIComponent(sidToken)}`,
      { headers, timeout: 15000 }
    );
    setData = setRes.data || {};
  } catch {}

  return {
    provider: 'guerrilla',
    address: setData.email_addr || `${user}@guerrillamailblock.com`,
    password: null,
    sidToken: setData.sid_token || sidToken,
    createdAt: Date.now(),
  };
}

async function fetchInboxMessages(acc) {
  if (acc.provider === 'mailtm' && acc.token) {
    const res = await axios.get('https://api.mail.tm/messages', {
      headers: { Authorization: `Bearer ${acc.token}` },
      timeout: 15000,
    });
    const list = res.data?.['hydra:member'] || [];
    const detailed = [];
    for (const item of list.slice(0, 5)) {
      try {
        const msgRes = await axios.get(`https://api.mail.tm/messages/${item.id}`, {
          headers: { Authorization: `Bearer ${acc.token}` },
          timeout: 15000,
        });
        detailed.push(msgRes.data);
      } catch {
        detailed.push(item);
      }
    }
    return detailed.map((m) => ({
      from: m.from?.address || m.from?.name || 'Unknown Sender',
      subject: m.subject || '(No Subject)',
      body: (m.text || m.intro || '').trim(),
    }));
  }

  const res = await axios.get(
    `${GM_API}?f=get_email_list&offset=0&sid_token=${encodeURIComponent(acc.sidToken)}`,
    { headers: { 'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0)' }, timeout: 15000 }
  );
  const list = Array.isArray(res.data?.list) ? res.data.list : [];
  return list.slice(0, 5).map((m) => ({
    from: m.mail_from || 'Unknown Sender',
    subject: m.mail_subject || '(No Subject)',
    body: String(m.mail_excerpt || '').replace(/<[^>]+>/g, ' ').trim(),
  }));
}

Cosmo(
  {
    pattern: 'rfkmail',
    alias: ['rfkgen', 'checkmail', 'inbox', 'delmail'],
    fromMe: false,
    desc: 'RFK temporary email with password, inbox & OTP reader',
    type: 'tools',
  },
  async (ctx) => {
    const { sock, msg, jid } = ctx;
    const send = (t) => sock.sendMessage(jid, { text: t }, { quoted: msg });

    const raw = (
      msg?.message?.conversation ||
      msg?.message?.extendedTextMessage?.text ||
      ctx?.body ||
      ''
    ).trim();
    const parts = raw.split(/\s+/);
    const cmdName = (parts[0] || '').replace(/^[.!\/#]/, '').toLowerCase();
    const sub = (parts[1] || '').toLowerCase();

    const senderJid = msg?.key?.participant || ctx?.sender || jid;
    const userKey = String(senderJid).split(':')[0].split('@')[0];
    const db = loadMailDB();

    if (cmdName === 'delmail' || sub === 'del') {
      if (!db[userKey]) return send('ℹ️ *You don\'t have an active temporary email.*');
      delete db[userKey];
      saveMailDB(db);
      return send('🗑️ *Your temporary email session has been deleted!*');
    }

    if (cmdName === 'checkmail' || cmdName === 'inbox' || sub === 'otp' || sub === 'check') {
      const acc = db[userKey];
      if (!acc) return send('❌ *No active Temp Mail found!*\nType `rfkmail` first.');

      try { await sock.sendMessage(jid, { react: { text: '📬', key: msg.key } }); } catch {}

      try {
        const messages = await fetchInboxMessages(acc);
        if (!messages.length) {
          return send(`📭 *INBOX IS EMPTY*\n\n📧 *Email:* \`${acc.address}\``);
        }

        let out = `📬 *RFK MAIL INBOX (${messages.length})*\n📧 *Address:* \`${acc.address}\`\n━━━━━━━━━━━━━━━━━━\n\n`;
        messages.forEach((m, i) => {
          const otp = extractOtp(`${m.subject} ${m.body}`);
          out += `*${i + 1}. From:* ${m.from}\n`;
          out += `*Subject:* ${m.subject}\n`;
          if (otp) out += `*OTP:* *${otp}*\n`;
          out += `*Message:*\n${m.body.slice(0, 500) || '[HTML Email]'}\n━━━━━━━━━━━━━━━━━━\n\n`;
        });
        return send(out.trim());
      } catch {
        return send('❌ *Failed to fetch inbox or session expired. Generate a new one with `rfkmail`!*');
      }
    }

    try { await sock.sendMessage(jid, { react: { text: '📧', key: msg.key } }); } catch {}

    try {
      let account;
      try {
        account = await createMailTmAccount(sub);
      } catch {
        account = await createGuerrillaFallback(sub);
      }

      db[userKey] = account;
      saveMailDB(db);

      const passLine = account.password
        ? `🔑 *Password:* \`${account.password}\`\n`
        : `🔑 *Password:* _Not supported by fallback provider_\n`;

      return send(
        `📧 *RFK TEMPORARY EMAIL GENERATED!*\n\n` +
        `✉️ *Email:* \`${account.address}\`\n` +
        passLine +
        `📌 *Check Inbox / OTP:* \`rfkmail otp\` (or \`checkmail\`)\n` +
        `🗑️ *Delete:* \`delmail\``
      );
    } catch (e) {
      return send(`❌ *Could not generate Temp Mail right now:* ${e.message}`);
    }
  }
);
