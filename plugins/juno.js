
'use strict';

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
    throw new Error(
      data?.message ||
      data?.['hydra:description'] ||
      `HTTP ${res.status}`
    );
  }

  return data;
}

// CREATE JUNO MAIL
async function createJunoMail() {
  const domainsData = await reqJson(`${API_BASE}/domains`);

  const members = Array.isArray(domainsData)
    ? domainsData
    : (domainsData['hydra:member'] || []);

  const domainObj = members.find(
    d => d.isActive !== false && d.domain
  ) || members[0];

  if (!domainObj?.domain) {
    throw new Error('No active mail domain available');
  }

  const rand = crypto.randomBytes(5).toString('hex');

  const address = `juno${rand}@${domainObj.domain}`;
  const password = crypto.randomBytes(10).toString('hex');

  await reqJson(`${API_BASE}/accounts`, {
    method: 'POST',
    body: JSON.stringify({
      address,
      password
    })
  });

  const tokenData = await reqJson(`${API_BASE}/token`, {
    method: 'POST',
    body: JSON.stringify({
      address,
      password
    })
  });

  return {
    address,
    password,
    token: tokenData.token,
    id: tokenData.id
  };
}

// FETCH EMAILS
async function fetchMessages(token) {
  const data = await reqJson(`${API_BASE}/messages`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  return Array.isArray(data)
    ? data
    : (data['hydra:member'] || []);
}

// FETCH EMAIL DETAILS
async function fetchMessageDetail(token, msgId) {
  return await reqJson(`${API_BASE}/messages/${msgId}`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
}

// SEND MESSAGE
async function sendText(message, text) {
  if (typeof message.reply === 'function') {
    return await message.reply(text);
  }

  const jid =
    message.jid ||
    message.chat ||
    message.key?.remoteJid;

  if (
    message.sock &&
    typeof message.sock.sendMessage === 'function' &&
    jid
  ) {
    return await message.sock.sendMessage(
      jid,
      { text },
      { quoted: message.msg || message }
    );
  }
}

// GET CHAT ID
function getChatId(message) {
  return (
    message.jid ||
    message.chat ||
    message.key?.remoteJid
  );
}

// FIND LATEST JUNO SESSION
function findJunoSession(chatId, targetEmail = null) {
  if (targetEmail) {
    return sessions.get(targetEmail.toLowerCase()) || null;
  }

  const entries = Array.from(sessions.entries()).reverse();

  for (const [, session] of entries) {
    if (session.chatId === chatId) {
      return session;
    }
  }

  return null;
}

// CLEAN HTML EMAIL CONTENT
function cleanEmailBody(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

// CREATE JUNO EMAIL
Cosmo(
  {
    pattern: 'juno',
    fromMe: false,
    desc: 'Generate JUNO temporary email address',
    type: 'tools'
  },
  async (message) => {
    const chatId = getChatId(message);

    try {
      await sendText(message, 'Creating JUNO Mail...');

      const created = await createJunoMail();

      sessions.set(created.address.toLowerCase(), {
        ...created,
        chatId
      });

      await sendText(
        message,
        `🖐🏻JUNO TEMPMAIL CREATED!!\n\n` +
        `✉️Email: ${created.address}\n` +
        `🔐Password: ${created.password}\n\n` +
        `Inbox: .junoinbox\n` +
        `OTP: .junootp\n\n` +
        `Powered by JUNO GAMER 🤍`
      );

    } catch (err) {
      await sendText(
        message,
        `JUNO Mail Error: ${err.message || err}`
      );
    }
  }
);

// CHECK JUNO INBOX
Cosmo(
  {
    pattern: 'junoinbox',
    fromMe: false,
    desc: 'Check JUNO email inbox',
    type: 'tools'
  },
  async (message) => {
    const chatId = getChatId(message);

    const rawBody = String(
      message.body || message.text || ''
    ).trim();

    const arg1 = rawBody.split(/\s+/)[1]?.trim();

    try {
      const targetEmail =
        arg1 && arg1.includes('@')
          ? arg1.toLowerCase()
          : null;

      const session = findJunoSession(
        chatId,
        targetEmail
      );

      if (!session?.token) {
        await sendText(
          message,
          `No active JUNO Mail found.\n` +
          `Create a new email using .juno`
        );
        return;
      }

      const msgs = await fetchMessages(session.token);

      if (!msgs.length) {
        await sendText(
          message,
          `JUNO INBOX\n\n` +
          `Email: ${session.address}\n\n` +
          `No new emails received yet.`
        );
        return;
      }

      const latest = msgs[0];

      let detail = latest;

      try {
        detail = await fetchMessageDetail(
          session.token,
          latest.id
        );
      } catch (_) {}

      const fromAddr =
        detail.from?.address ||
        latest.from?.address ||
        'Unknown';

      const subject =
        detail.subject ||
        latest.subject ||
        '(No Subject)';

      const rawContent =
        detail.text ||
        latest.text ||
        cleanEmailBody(
          Array.isArray(detail.html)
            ? detail.html.join('\n')
            : detail.html
        ) ||
        detail.intro ||
        latest.intro ||
        '';

      const bodyPreview = String(rawContent)
        .trim()
        .slice(0, 3000) || '(Empty email content)';

      await sendText(
        message,
        `JUNO INBOX - LATEST MESSAGE\n\n` +
        `To: ${session.address}\n` +
        `From: ${fromAddr}\n` +
        `Subject: ${subject}\n` +
        `Total Messages: ${msgs.length}\n\n` +
        `Message:\n${bodyPreview}\n\n` +
        `Powered by JUNO GAMER 🤍`
      );

    } catch (err) {
      await sendText(
        message,
        `JUNO Inbox Error: ${err.message || err}`
      );
    }
  }
);

// CHECK JUNO OTP
Cosmo(
  {
    pattern: 'junootp',
    fromMe: false,
    desc: 'Check OTP from JUNO inbox',
    type: 'tools'
  },
  async (message) => {
    const chatId = getChatId(message);

    const rawBody = String(
      message.body || message.text || ''
    ).trim();

    const arg1 = rawBody.split(/\s+/)[1]?.trim();

    try {
      const targetEmail =
        arg1 && arg1.includes('@')
          ? arg1.toLowerCase()
          : null;

      const session = findJunoSession(
        chatId,
        targetEmail
      );

      if (!session?.token) {
        await sendText(
          message,
          `No active JUNO Mail found.\n` +
          `Create a new email using .juno`
        );
        return;
      }

      const msgs = await fetchMessages(session.token);

      if (!msgs.length) {
        await sendText(
          message,
          `JUNO OTP INBOX\n\n` +
          `Email: ${session.address}\n\n` +
          `No OTP emails received yet.`
        );
        return;
      }

      const latest = msgs[0];

      let detail = latest;

      try {
        detail = await fetchMessageDetail(
          session.token,
          latest.id
        );
      } catch (_) {}

      const subject =
        detail.subject ||
        latest.subject ||
        '(No Subject)';

      const textContent =
        detail.text ||
        latest.text ||
        '';

      const htmlContent = cleanEmailBody(
        Array.isArray(detail.html)
          ? detail.html.join('\n')
          : detail.html
      );

      const body = [
        textContent,
        htmlContent,
        detail.intro || '',
        latest.intro || ''
      ].join('\n');

      const otpMatches = body.match(/\b\d{4,8}\b/g);

      const otp = otpMatches
        ? [...new Set(otpMatches)].join(', ')
        : 'OTP not found';

      await sendText(
        message,
        `JUNO OTP\n\n` +
        `Email: ${session.address}\n` +
        `Subject: ${subject}\n` +
        `OTP: ${otp}\n\n` +
        `Powered by JUNO GAMER 🤍`
      );

    } catch (err) {
      await sendText(
        message,
        `JUNO OTP Error: ${err.message || err}`
      );
    }
  }
);
