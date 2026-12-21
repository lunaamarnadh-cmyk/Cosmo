'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Cosmo } = require('../lib');

const GM_API = 'https://api.guerrillamail.com/ajax.php';
const MAILGW_API = 'https://api.mail.gw';
const STORE_PATH = path.join(__dirname, '..', 'lib', 'rfk_mail_cache', 'sessions_v2.json');

function loadStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) return {};
    return JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function saveStore(obj) {
  fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(obj, null, 2));
}

function extractOtp(text = '') {
  const m = String(text).match(/\b(\d{4,8})\b/);
  return m ? m[1] : null;
}

function getArgs(ctx) {
  const raw =
    ctx?.msg?.message?.conversation ||
    ctx?.msg?.message?.extendedTextMessage?.text ||
    ctx?.body ||
    '';
  return String(raw).trim().split(/\s+/).slice(1);
}

async function createMailGwAccount(prefixInput = '') {
  const domRes = await fetch(`${MAILGW_API}/domains`, {
    headers: { Accept: 'application/json', 'User-Agent': 'CosmoBot/1.0' },
  });
  if (!domRes.ok) throw new Error(`mail.gw domains ${domRes.status}`);
  const domData = await domRes.json();
  const list = Array.isArray(domData['hydra:member']) ? domData['hydra:member'] : domData;
  const active = list.find((d) => d && d.isActive !== false && d.domain);
  if (!active) throw new Error('No active mail.gw domain');

  const clean = String(prefixInput || '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const user = clean.startsWith('rfk')
    ? clean
    : `rfk${clean || crypto.randomBytes(3).toString('hex')}`;
  const password = 'Rfk!' + crypto.randomBytes(6).toString('hex');
  let address = `${user}@${active.domain}`;

  let accRes = await fetch(`${MAILGW_API}/accounts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'CosmoBot/1.0' },
    body: JSON.stringify({ address, password }),
  });

  if (accRes.status === 422 || accRes.status === 409) {
    address = `${user}${crypto.randomBytes(2).toString('hex')}@${active.domain}`;
    accRes = await fetch(`${MAILGW_API}/accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'CosmoBot/1.0' },
      body: JSON.stringify({ address, password }),
    });
  }
  if (!accRes.ok) throw new Error(`mail.gw create ${accRes.status}`);

  const tokRes = await fetch(`${MAILGW_API}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'CosmoBot/1.0' },
    body: JSON.stringify({ address, password }),
  });
  if (!tokRes.ok) throw new Error(`mail.gw token ${tokRes.status}`);
  const tokData = await tokRes.json();

  return { provider: 'mailgw', address, password, token: tokData.token };
}

async function createGuerrillaAccount(prefixInput = '') {
  const res = await fetch(`${GM_API}?f=get_email_address&lang=en`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0)' },
  });
  if (!res.ok) throw new Error(`Guerrilla ${res.status}`);
  const data = await res.json();

  const clean = String(prefixInput || '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const user = clean.startsWith('rfk')
    ? clean
    : `rfk${clean || crypto.randomBytes(2).toString('hex')}`;

  const setRes = await fetch(
    `${GM_API}?f=set_email_user&email_user=${encodeURIComponent(user)}&sid_token=${encodeURIComponent(data.sid_token)}`,
    { headers: { 'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0)' } }
  );
  const setData = setRes.ok ? await setRes.json() : {};

  return {
    provider: 'guerrilla',
    address: setData.email_addr || `${user}@guerrillamail.com`,
    password: null,
    sidToken: setData.sid_token || data.sid_token,
  };
}

Cosmo(
  {
    pattern: 'rfkmail',
    alias: ['rfkgen'],
    fromMe: false,
    desc: 'Create RFK temp mail (mail.gw with password, Guerrilla fallback)',
    type: 'tools',
  },
  async (ctx) => {
    const { sock, msg, jid } = ctx;
    const key = ctx?.sender || ctx?.msg?.key?.participant || jid;
    const args = getArgs(ctx);
    const sub = String(args[0] || '').toLowerCase();
    const store = loadStore();

    try {
      if (sub === 'otp' || sub === 'check' || sub === 'inbox') {
        const sess = store[key];
        if (!sess) {
          await sock.sendMessage(jid, { text: '❌ ആദ്യം `rfkmail` അടിച്ച് മെയിൽ ഉണ്ടാക്കുക.' }, { quoted: msg });
          return;
        }

        if (sess.provider === 'mailgw') {
          const listRes = await fetch(`${MAILGW_API}/messages`, {
            headers: { Authorization: `Bearer ${sess.token}` },
          });
          const listData = await listRes.json();
          const msgs = Array.isArray(listData['hydra:member']) ? listData['hydra:member'] : [];
          if (!msgs.length) {
            await sock.sendMessage(jid, { text: `📭 *${sess.address}* ഇൻബോക്സിൽ മെയിലുകൾ ഇല്ല.` }, { quoted: msg });
            return;
          }
          const latest = msgs[0];
          const detRes = await fetch(`${MAILGW_API}/messages/${latest.id}`, {
            headers: { Authorization: `Bearer ${sess.token}` },
          });
          const det = detRes.ok ? await detRes.json() : {};
          const body = String(det.text || det.intro || latest.intro || '').replace(/\s+/g, ' ').trim();
          const otp = extractOtp(`${latest.subject || ''} ${body}`);
          await sock.sendMessage(
            jid,
            {
              text: [
                '📩 *RFK MAIL INBOX (mail.gw)*',
                `• *Email:* ${sess.address}`,
                `• *From:* ${latest.from?.address || 'unknown'}`,
                `• *Subject:* ${latest.subject || '(no subject)'}`,
                otp ? `• *OTP:* *${otp}*` : '• *OTP:* കണ്ടെത്തിയില്ല',
                `• *Message:* ${body.slice(0, 280)}`,
              ].join('\n'),
            },
            { quoted: msg }
          );
          return;
        }

        const gmRes = await fetch(
          `${GM_API}?f=get_email_list&offset=0&sid_token=${encodeURIComponent(sess.sidToken)}`
        );
        const gmData = await gmRes.json();
        const list = Array.isArray(gmData.list) ? gmData.list : [];
        if (!list.length) {
          await sock.sendMessage(jid, { text: `📭 *${sess.address}* ഇൻബോക്സിൽ മെയിലുകൾ ഇല്ല.` }, { quoted: msg });
          return;
        }
        const top = list[0];
        const body = String(top.mail_excerpt || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        const otp = extractOtp(`${top.mail_subject || ''} ${body}`);
        await sock.sendMessage(
          jid,
          {
            text: [
              '📩 *RFK MAIL INBOX (Guerrilla - No Password Login)*',
              `• *Email:* ${sess.address}`,
              `• *From:* ${top.mail_from || 'unknown'}`,
              `• *Subject:* ${top.mail_subject || '(no subject)'}`,
              otp ? `• *OTP:* *${otp}*` : '• *OTP:* കണ്ടെത്തിയില്ല',
              `• *Message:* ${body.slice(0, 280)}`,
            ].join('\n'),
          },
          { quoted: msg }
        );
        return;
      }

      let account;
      try {
        account = await createMailGwAccount(sub);
      } catch {
        account = await createGuerrillaAccount(sub);
      }

      store[key] = account;
      saveStore(store);

      const lines = [
        '✅ *RFK Temp Mail തയ്യാറായി!*',
        `📧 *Email:* ${account.address}`,
      ];
      if (account.password) {
        lines.push(`🔑 *Password:* \`${account.password}\``);
      } else {
        lines.push('🔑 *Password:* ഇല്ല (ഈ പ്രൊവൈഡർ പാസ്‌വേഡ് ലോഗിൻ പിന്തുണയ്ക്കുന്നില്ല)');
      }
      lines.push('📥 *OTP / Inbox:* `rfkmail otp`');

      await sock.sendMessage(jid, { text: lines.join('\n') }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(jid, { text: `⚠️ Temp mail error: ${err.message || err}` }, { quoted: msg });
    }
  }
);
