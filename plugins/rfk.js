'use strict';

const crypto = require('crypto');
const { Cosmo } = require('../lib');

const MAILTM_BASE = 'https://api.mail.tm';
const sessions = new Map();

function genPassword() {
  return 'Rfk@' + crypto.randomBytes(5).toString('hex');
}

function extractOtp(text = '') {
  const m = String(text).match(/\b(\d{4,8})\b/);
  return m ? m[1] : null;
}

async function mailTmJson(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: {
      Accept: 'application/ld+json, application/json',
      'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0; RFK-MODS)',
      ...(opts.headers || {}),
    },
  });
  return res;
}

async function createMailTmAccount(prefixInput = '') {
  const domRes = await mailTmJson(`${MAILTM_BASE}/domains`);
  if (!domRes.ok) {
    throw new Error(`Domains fetch failed: ${domRes.status}`);
  }
  const domData = await domRes.json();
  const domains = Array.isArray(domData['hydra:member']) ? domData['hydra:member'] : domData;
  const active = domains.find((d) => d && d.isActive !== false && d.domain);
  if (!active) throw new Error('No active mail.tm domain');

  const clean = String(prefixInput || '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const base = clean.startsWith('rfk')
    ? clean
    : `rfk${clean || crypto.randomBytes(3).toString('hex')}`;
  const password = genPassword();
  let address = `${base}@${active.domain}`;

  let accRes = await mailTmJson(`${MAILTM_BASE}/accounts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address, password }),
  });

  if (accRes.status === 422 || accRes.status === 409) {
    address = `${base}${crypto.randomBytes(2).toString('hex')}@${active.domain}`;
    accRes = await mailTmJson(`${MAILTM_BASE}/accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address, password }),
    });
  }

  if (!accRes.ok) {
    throw new Error(`Account create failed: ${accRes.status}`);
  }

  const tokRes = await mailTmJson(`${MAILTM_BASE}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address, password }),
  });
  if (!tokRes.ok) throw new Error(`Token failed: ${tokRes.status}`);
  const tokData = await tokRes.json();

  return { provider: 'mailtm', address, password, token: tokData.token };
}

async function createGuerrillaAccount(prefixInput = '') {
  const gmBase = 'https://api.guerrillamail.com/ajax.php';
  const res = await fetch(`${gmBase}?f=get_email_address&lang=en`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0)' },
  });
  if (!res.ok) throw new Error(`Guerrilla failed: ${res.status}`);
  const data = await res.json();

  const clean = String(prefixInput || '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const user = clean.startsWith('rfk') ? clean : `rfk${clean || crypto.randomBytes(2).toString('hex')}`;
  await fetch(`${gmBase}?f=set_email_user&email_user=${encodeURIComponent(user)}&sid_token=${encodeURIComponent(data.sid_token)}`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0)' },
  });

  return {
    provider: 'guerrilla',
    address: `${user}@guerrillamailblock.com`,
    password: genPassword(),
    sidToken: data.sid_token,
  };
}

function getArgs(ctx) {
  const raw =
    ctx?.msg?.message?.conversation ||
    ctx?.msg?.message?.extendedTextMessage?.text ||
    ctx?.body ||
    '';
  return String(raw).trim().split(/\s+/).slice(1);
}

Cosmo(
  {
    pattern: 'rfkmail',
    alias: ['rfkgen'],
    fromMe: false,
    desc: 'RFK temp mail with password and OTP fallback',
    type: 'tools',
  },
  async (ctx) => {
    const { sock, msg, jid } = ctx;
    const key = ctx?.sender || ctx?.msg?.key?.participant || jid;
    const args = getArgs(ctx);
    const sub = String(args[0] || '').toLowerCase();

    try {
      if (sub === 'otp' || sub === 'check' || sub === 'inbox') {
        const sess = sessions.get(key);
        if (!sess) {
          await sock.sendMessage(jid, { text: '❌ ആദ്യം `rfkmail` അടിച്ച് മെയിൽ ഉണ്ടാക്കുക.' }, { quoted: msg });
          return;
        }

        if (sess.provider === 'mailtm') {
          const listRes = await mailTmJson(`${MAILTM_BASE}/messages`, {
            headers: { Authorization: `Bearer ${sess.token}` },
          });
          const listData = await listRes.json();
          const msgs = Array.isArray(listData['hydra:member']) ? listData['hydra:member'] : [];
          if (!msgs.length) {
            await sock.sendMessage(jid, { text: `📭 *${sess.address}* ഇൻബോക്സിൽ മെയിലുകൾ ഇല്ല.` }, { quoted: msg });
            return;
          }
          const latest = msgs[0];
          const detRes = await mailTmJson(`${MAILTM_BASE}/messages/${latest.id}`, {
            headers: { Authorization: `Bearer ${sess.token}` },
          });
          const det = detRes.ok ? await detRes.json() : {};
          const body = det.text || det.intro || latest.intro || '';
          const otp = extractOtp(`${latest.subject || ''} ${body}`);
          await sock.sendMessage(
            jid,
            {
              text: [
                '📩 *RFK MAIL INBOX*',
                `• *Email:* ${sess.address}`,
                `• *From:* ${latest.from?.address || 'unknown'}`,
                `• *Subject:* ${latest.subject || '(no subject)'}`,
                otp ? `• *OTP:* *${otp}*` : '• *OTP:* കണ്ടെത്തിയില്ല',
              ].join('\n'),
            },
            { quoted: msg }
          );
          return;
        }

        const gmRes = await fetch(
          `https://api.guerrillamail.com/ajax.php?f=get_email_list&offset=0&sid_token=${encodeURIComponent(sess.sidToken)}`
        );
        const gmData = await gmRes.json();
        const list = Array.isArray(gmData.list) ? gmData.list : [];
        if (!list.length) {
          await sock.sendMessage(jid, { text: `📭 *${sess.address}* ഇൻബോക്സിൽ മെയിലുകൾ ഇല്ല.` }, { quoted: msg });
          return;
        }
        const top = list[0];
        const otp = extractOtp(`${top.mail_subject || ''} ${top.mail_excerpt || ''}`);
        await sock.sendMessage(
          jid,
          {
            text: [
              '📩 *RFK MAIL INBOX*',
              `• *Email:* ${sess.address}`,
              `• *From:* ${top.mail_from || 'unknown'}`,
              `• *Subject:* ${top.mail_subject || '(no subject)'}`,
              otp ? `• *OTP:* *${otp}*` : '• *OTP:* കണ്ടെത്തിയില്ല',
            ].join('\n'),
          },
          { quoted: msg }
        );
        return;
      }

      let account;
      try {
        account = await createMailTmAccount(sub);
      } catch {
        account = await createGuerrillaAccount(sub);
      }

      sessions.set(key, account);
      await sock.sendMessage(
        jid,
        {
          text: [
            '✉️ *RFK TEMP MAIL CREATED*',
            `• *Email:* ${account.address}`,
            `• *Password:* \`${account.password}\``,
            '• *OTP / Inbox:* `rfkmail otp`',
          ].join('\n'),
        },
        { quoted: msg }
      );
    } catch (err) {
      await sock.sendMessage(jid, { text: `⚠️ Temp mail error: ${err.message || err}` }, { quoted: msg });
    }
  }
);
