
const axios = require("axios");

const sessions = new Map();
const API = "https://api.mail.tm";

async function api(path, method = "GET", data = null, token = null) {
  const res = await axios({
    url: `${API}${path}`,
    method,
    data,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    timeout: 20000
  });
  return res.data;
}

async function createJunoMail(user) {
  const domains = await api("/domains");
  const domain = domains["hydra:member"]
    .find(d => d.isActive && !d.isPrivate)?.domain;

  if (!domain) throw new Error("No available email domain.");

  const username = "juno" +
    Math.random().toString(36).substring(2, 10);

  const address = `${username}@${domain}`;
  const password = "Juno@" +
    Math.random().toString(36).substring(2, 12);

  await api("/accounts", "POST", {
    address,
    password
  });

  const auth = await api("/token", "POST", {
    address,
    password
  });

  sessions.set(user, {
    address,
    password,
    token: auth.token
  });

  return { address, password };
}

async function getJunoInbox(user) {
  const session = sessions.get(user);

  if (!session) {
    throw new Error("First create an email using .juno");
  }

  return await api("/messages", "GET", null, session.token);
}

async function getJunoMessage(user, id) {
  const session = sessions.get(user);

  if (!session) throw new Error("Create email first.");

  return await api(
    `/messages/${id}`,
    "GET",
    null,
    session.token
  );
}

// JUNO MD Plugin Handler
async function junoTempMail(sock, m, command) {
  const user = m.key.remoteJid;

  try {
    if (command === "juno") {
      const mail = await createJunoMail(user);

      return await sock.sendMessage(user, {
        text:
          `💜 *JUNO TEMP MAIL*\n\n` +
          `📧 Email: ${mail.address}\n` +
          `🔐 Password: ${mail.password}\n\n` +
          `📥 Inbox: .junoinbox\n\n` +
          `⚡ Powered by JUNO MD\n` +
          `🌐 API: mail.tm`
      }, { quoted: m });
    }

    if (command === "junoinbox") {
      const inbox = await getJunoInbox(user);
      const messages = inbox["hydra:member"] || [];

      if (!messages.length) {
        return await sock.sendMessage(user, {
          text: "📭 *JUNO INBOX*\n\nNo messages received yet."
        }, { quoted: m });
      }

      let text = "💜 *JUNO TEMP MAIL INBOX*\n\n";

      messages.forEach((mail, i) => {
        text +=
          `📩 *${i + 1}. ${mail.subject || "No Subject"}*\n` +
          `👤 From: ${mail.from?.address || "Unknown"}\n` +
          `🆔 ID: ${mail.id}\n` +
          `📝 ${mail.intro || ""}\n\n`;
      });

      return await sock.sendMessage(user, {
        text
      }, { quoted: m });
    }

    if (command === "junootp") {
      const inbox = await getJunoInbox(user);
      const messages = inbox["hydra:member"] || [];

      if (!messages.length) {
        return await sock.sendMessage(user, {
          text: "📭 No OTP email found."
        }, { quoted: m });
      }

      const latest = messages[0];
      const full = await getJunoMessage(user, latest.id);
      const content = `${full.subject || ""}\n${full.text || ""}`;

      const codes = content.match(/\b\d{4,8}\b/g);

      return await sock.sendMessage(user, {
        text: codes
          ? `🔐 *JUNO OTP*\n\n${codes.join("\n")}`
          : "❌ No OTP code found in latest email."
      }, { quoted: m });
    }

  } catch (error) {
    console.error("JUNO TEMP MAIL:", error.response?.data || error);

    return await sock.sendMessage(user, {
      text: `❌ JUNO TEMP MAIL ERROR\n\n${error.response?.data?.detail || error.message}`
    }, { quoted: m });
  }
}

module.exports = {
  junoTempMail,
  createJunoMail,
  getJunoInbox
};
