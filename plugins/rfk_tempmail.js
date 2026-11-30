const { System } = require("../lib");

const tempBoxes = new Map();

function randomUser() {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "rfk";
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

System(
  {
    pattern: "tempmail",
    fromMe: false,
    desc: "Generate a temporary email address (RFK BOT)",
    type: "tools",
  },
  async (message) => {
    try {
      const sender = message.sender || message.participant || message.key?.remoteJid || "default";
      const domainsRes = await fetch("https://www.1secmail.com/api/v1/?action=getDomainList");
      let domains = [];
      if (domainsRes.ok) {
        domains = await domainsRes.json();
      }
      const domain = Array.isArray(domains) && domains.length > 0 ? domains[0] : "1secmail.com";
      const login = randomUser();
      const email = `${login}@${domain}`;

      tempBoxes.set(sender, { login, domain, email });

      return await message.reply(
        `*RFK BOT Temp Mail*\n\n` +
          `• *Email:* \`${email}\`\n\n` +
          `Inbox ചെക്ക് ചെയ്യാൻ:\n` +
          `• *.inbox ${email}*\n` +
          `മെയിൽ വായിക്കാൻ:\n` +
          `• *.mailread ${email} <id>*`
      );
    } catch (err) {
      return await message.reply(`_Temp mail generate ചെയ്യാൻ കഴിഞ്ഞില്ല: ${err.message}_`);
    }
  }
);

System(
  {
    pattern: "inbox",
    fromMe: false,
    desc: "Check messages in a temporary email",
    type: "tools",
  },
  async (message, match) => {
    try {
      const sender = message.sender || message.participant || message.key?.remoteJid || "default";
      let email = (match || "").trim();
      if (!email && tempBoxes.has(sender)) {
        email = tempBoxes.get(sender).email;
      }
      if (!email || !email.includes("@")) {
        return await message.reply("_ഉപയോഗം: *.inbox yourname@1secmail.com*_");
      }

      const [login, domain] = email.split("@");
      const res = await fetch(`https://www.1secmail.com/api/v1/?action=getMessages&login=${encodeURIComponent(login)}&domain=${encodeURIComponent(domain)}`);
      const msgs = await res.json();

      if (!Array.isArray(msgs) || msgs.length === 0) {
        return await message.reply(`*RFK BOT Inbox*\n\n\`${email}\` എന്ന വിലാസത്തിൽ നിലവിൽ മെയിലുകൾ ഒന്നുമില്ല.`);
      }

      let list = `*RFK BOT Inbox — ${email}*\n\n`;
      for (const m of msgs.slice(0, 10)) {
        list += `• *ID:* \`${m.id}\`\n  *From:* ${m.from}\n  *Subject:* ${m.subject || "(No Subject)"}\n  *Date:* ${m.date}\n\n`;
      }
      list += `_മെയിൽ വായിക്കാൻ: *.mailread ${email} <id>*_`;
      return await message.reply(list);
    } catch (err) {
      return await message.reply(`_Inbox ചെക്ക് ചെയ്യാൻ കഴിഞ്ഞില്ല: ${err.message}_`);
    }
  }
);

System(
  {
    pattern: "mailread",
    fromMe: false,
    desc: "Read a specific temporary email message",
    type: "tools",
  },
  async (message, match) => {
    try {
      const parts = (match || "").trim().split(/\s+/);
      const email = parts[0];
      const msgId = parts[1];

      if (!email || !email.includes("@") || !msgId) {
        return await message.reply("_ഉപയോഗം: *.mailread yourname@1secmail.com <id>*_");
      }

      const [login, domain] = email.split("@");
      const res = await fetch(`https://www.1secmail.com/api/v1/?action=readMessage&login=${encodeURIComponent(login)}&domain=${encodeURIComponent(domain)}&id=${encodeURIComponent(msgId)}`);
      const data = await res.json();

      const bodyText = (data.textBody || data.body || "").replace(/<[^>]*>/g, "").trim().slice(0, 3000);
      return await message.reply(
        `*RFK BOT Mail Viewer*\n\n` +
          `*From:* ${data.from}\n` +
          `*Subject:* ${data.subject || "(No Subject)"}\n` +
          `*Date:* ${data.date}\n\n` +
          `${bodyText || "(Empty body)"}`
      );
    } catch (err) {
      return await message.reply(`_മെയിൽ വായിക്കാൻ കഴിഞ്ഞില്ല: ${err.message}_`);
    }
  }
);
