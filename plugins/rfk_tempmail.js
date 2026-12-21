'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Cosmo } = require('../lib');

const API_BASE = 'https://api.mail.tm';
const CACHE_FILE = path.join(__dirname, '..', 'lib', 'rfk_mail_cache', 'sessions.json');

function loadSessions() {
  try {
    if (!fs.existsSync(CACHE_FILE)) return {};
    return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function saveSessions(data) {
  fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
  fs.writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2));
}

function genPassword() {
  return 'Rfk@' + crypto.randomBytes(5).toString('hex');
}

function extractOtp(text = '') {
  const m = String(text).match(/\b(\d{4,8})\b/);
  return m ? m[1] : null;
}

async function getDomains() {
  const res = await fetch(`${API_BASE}/domains`);
  if (!res.ok) throw new Error(`Domains fetch failed: ${res.status}`);
  const data = await res.json();
  const list = Array.isArray(data['hydra:member']) ? data['hydra:member'] : data;
  const active = list.find((d) => d.isActive !== false && d.domain);
  if (!active) throw new Error('No active mail.tm domain found');
  return active.domain;
}

async function createRfkAccount(customPrefix) {
  const domain = await getDomains();
  const cleanPrefix = (customPrefix || '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
  const baseName = cleanPrefix.startsWith('rfk')
    ? cleanPrefix
    : `rfk${cleanPrefix || crypto.randomBytes(3).toString('hex')}`;

  const password = genPassword();
  let address = `${baseName}@${domain}`;

  let res = await fetch(`${API_BASE}/accounts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address, password }),
  });

  if (res.status === 422 || res.status === 409) {
    address = `${baseName}${crypto.randomBytes(2).toString('hex')}@${domain}`;
    res = await fetch(`${API_BASE}/accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address, password }),
    });
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Account create failed (${res.status}): ${errText.slice(0, 120)}`);
  }

  const tokenRes = await fetch(`${API_BASE}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address, password }),
  });
  if (!tokenRes.ok) throw new Error(`Token fetch failed: ${tokenRes.status}`);
  const tokenData = await tokenRes.json();

  return {
    address,
    password,
    token: tokenData.token,
    createdAt: new Date().toISOString(),
  };
}

async function fetchMessages(session) {
  let token = session.token;
  let res = await fetch(`${API_BASE}/messages`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401 && session.address && session.password) {
    const tRes = await fetch(`${API_BASE}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address: session.address, password: session.password }),
    });
    if (tRes.ok) {
      const tData = await tRes.json();
      token = tData.token;
      session.token = token;
      res = await fetch(`${API_BASE}/messages`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  }

  if (!res.ok) throw new Error(`Inbox fetch failed: ${res.status}`);
  const data = await res.json();
  return Array.isArray(data['hydra:member']) ? data['hydra:member'] : [];
}

async function fetchMessageDetail(token, id) {
  const res = await fetch(`${API_BASE}/messages/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return res.json();
}

function getSenderJid(ctx) {
  return ctx?.sender || ctx?.msg?.key?.participant || ctx?.jid || 'default';
}

function getArgs(ctx) {
  const raw =
    ctx?.msg?.message?.conversation ||
    ctx?.msg?.message?.extendedTextMessage?.text ||
    ctx?.body ||
    '';
  const parts = String(raw).trim().split(/\s+/);
  return parts.slice(1).map((s) => s.toLowerCase());
}

Cosmo(
  {
    pattern: 'rfkmail',
    alias: ['tempmail', 'tmail'],
    fromMe: false,
    desc: 'Create RFK temp mail with password and check OTP in WhatsApp',
    type: 'tools',
  },
  async (ctx) => {
    const { sock, msg, jid } = ctx;
    const args = getArgs(ctx);
    const sub = args[0] || '';
    const key = getSenderJid(ctx);
    const sessions = loadSessions();

    try {
      if (sub === 'otp' || sub === 'inbox' || sub === 'check') {
        const current = sessions[key];
        if (!current) {
          await sock.sendMessage(
            jid,
            { text: '❌ ആദ്യം `rfkmail` (അല്ലെങ്കിൽ `rfkmail rfkname`) അടിച്ച് മെയിൽ ഉണ്ടാക്കുക.' },
            { quoted: msg }
          );
          return;
        }

        const msgs = await fetchMessages(current);
        saveSessions(sessions);

        if (!msgs.length) {
          await sock.sendMessage(
            jid,
            { text: `📭 *${current.address}* ഇൻബോക്സിൽ ഇതുവരെ മെയിലുകൾ / OTP വന്നിട്ടില്ല.` },
            { quoted: msg }
          );
          return;
        }

        const latest = msgs[0];
        const detail = await fetchMessageDetail(current.token, latest.id);
        const bodyText = detail?.text || detail?.intro || latest.intro || '';
        const otp = extractOtp(`${latest.subject || ''} ${bodyText}`);

        const reply = [
          '📩 *RFK MAIL INBOX*',
          `• *Email:* ${current.address}`,
          `• *From:* ${latest.from?.address || 'unknown'}`,
          `• *Subject:* ${latest.subject || '(no subject)'}`,
          otp ? `• *OTP:* *${otp}*` : '• *OTP:* കണ്ടെത്തിയില്ല',
          `• *Preview:* ${String(bodyText).replace(/\s+/g, ' ').trim().slice(0, 220)}`,
        ].join('\n');

        await sock.sendMessage(jid, { text: reply }, { quoted: msg });
        return;
      }

      const customPrefix = sub && !['new', 'create'].includes(sub) ? sub : '';
      const account = await createRfkAccount(customPrefix);
      sessions[key] = account;
      saveSessions(sessions);

      const text = [
        '✉️ *RFK TEMP MAIL CREATED*',
        `• *Email:* ${account.address}`,
        `• *Password:* \`${account.password}\``,
        '• *OTP ചെക്ക് ചെയ്യാൻ:* `rfkmail otp`',
      ].join('\n');

      await sock.sendMessage(jid, { text }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(
        jid,
        { text: `⚠️ Temp mail error: ${err.message || err}` },
        { quoted: msg }
      );
    }
  }
);
