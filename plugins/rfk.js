'use strict';

const crypto = require('crypto');
const { Cosmo } = require('../lib');

const GM_API = 'https://api.guerrillamail.com/ajax.php';
const mailSessions = new Map();

function genPassword() {
  return 'Rfk@' + crypto.randomBytes(5).toString('hex');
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

async function createGuerrillaRfkMail(prefixInput = '') {
  const res = await fetch(`${GM_API}?f=get_email_address&lang=en`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0)' },
  });
  if (!res.ok) throw new Error(`Guerrilla init failed: ${res.status}`);
  const data = await res.json();

  const clean = String(prefixInput || '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const user = clean.startsWith('rfk')
    ? clean
    : `rfk${clean || crypto.randomBytes(2).toString('hex')}`;

  await fetch(
    `${GM_API}?f=set_email_user&email_user=${encodeURIComponent(user)}&sid_token=${encodeURIComponent(data.sid_token)}`,
    { headers: { 'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0)' } }
  );

  return {
    email: `${user}@guerrillamailblock.com`,
    password: genPassword(),
    sidToken: data.sid_token,
  };
}

Cosmo(
  {
    pattern: 'rfkmail',
    alias: ['rfkgen'],
    fromMe: false,
    desc: 'RFK temp mail with password and OTP reader',
    type: 'tools',
  },
  async (ctx) => {
    const { sock, msg, jid } = ctx;
    const key = ctx?.sender || ctx?.msg?.key?.participant || jid;
    const args = getArgs(ctx);
    const sub = String(args[0] || '').toLowerCase();

    try {
      if (sub === 'otp' || sub === 'check' || sub === 'inbox') {
        const sess = mailSessions.get(key);
        if (!sess) {
          await sock.sendMessage(
            jid,
            { text: '❌ ആദ്യം `rfkmail` അടിച്ച് മെയിൽ ഉണ്ടാക്കുക.' },
            { quoted: msg }
          );
          return;
        }

        const listRes = await fetch(
          `${GM_API}?f=get_email_list&offset=0&sid_token=${encodeURIComponent(sess.sidToken)}`,
          { headers: { 'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0)' } }
        );
        const listData = await listRes.json();
        const list = Array.isArray(listData.list) ? listData.list : [];

        if (!list.length) {
          await sock.sendMessage(
            jid,
            { text: `📭 *${sess.email}* ഇൻബോക്സിൽ ഇതുവരെ മെയിലുകൾ / OTP വന്നിട്ടില്ല.` },
            { quoted: msg }
          );
          return;
        }

        const top = list[0];
        let fullBody = top.mail_excerpt || '';
        if (top.mail_id) {
          try {
            const detRes = await fetch(
              `${GM_API}?f=fetch_email&email_id=${encodeURIComponent(top.mail_id)}&sid_token=${encodeURIComponent(sess.sidToken)}`,
              { headers: { 'User-Agent': 'Mozilla/5.0 (CosmoBot/1.0)' } }
            );
            if (detRes.ok) {
              const det = await detRes.json();
              fullBody = det.mail_body || fullBody;
            }
          } catch {}
        }

        const cleanText = String(fullBody).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        const otp = extractOtp(`${top.mail_subject || ''} ${cleanText}`);

        await sock.sendMessage(
          jid,
          {
            text: [
              '📩 *RFK MAIL INBOX*',
              `• *Email:* ${sess.email}`,
              `• *From:* ${top.mail_from || 'unknown'}`,
              `• *Subject:* ${top.mail_subject || '(no subject)'}`,
              otp ? `• *OTP:* *${otp}*` : '• *OTP:* കണ്ടെത്തിയില്ല',
              `• *Message:* ${cleanText.slice(0, 220)}`,
            ].join('\n'),
          },
          { quoted: msg }
        );
        return;
      }

      const account = await createGuerrillaRfkMail(sub);
      mailSessions.set(key, account);

      await sock.sendMessage(
        jid,
        {
          text: [
            '✅ *RFK Temp Mail തയ്യാറായി!*',
            `📧 *Email:* ${account.email}`,
            `🔑 *Password:* \`${account.password}\``,
            '🌐 *Web Inbox:* https://www.guerrillamail.com',
            '📥 *OTP / മെയിലുകൾ കാണാൻ:* `rfkmail otp`',
          ].join('\n'),
        },
        { quoted: msg }
      );
    } catch (err) {
      await sock.sendMessage(
        jid,
        { text: `⚠️ Temp mail error: ${err.message || err}` },
        { quoted: msg }
      );
    }
  }
);
