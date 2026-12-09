const { System, isPrivate } = require("../lib/");
const mailSessions = new Map();

function randomStr(len = 10) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

System(
  { pattern: "(rfk|tempmail)", fromMe: isPrivate, desc: "Generate temporary email", type: "tools" },
  async (message) => {
    const statusMsg = await message.reply("⏳ *Temp Mail തയ്യാറാക്കുന്നു...*");
    try {
      const domRes = await fetch("https://api.mail.tm/domains");
      if (!domRes.ok) throw new Error("HTTP " + domRes.status);
      const domains = (await domRes.json())["hydra:member"] || [];
      if (!domains.length) throw new Error("No domains");
      const address = `cosmo${randomStr(7)}@${domains[0].domain}`;
      const password = `Pass@${randomStr(10)}`;
      const accRes = await fetch("https://api.mail.tm/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address, password }),
      });
      if (!accRes.ok) throw new Error("Account HTTP " + accRes.status);
      const tokenRes = await fetch("https://api.mail.tm/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address, password }),
      });
      if (!tokenRes.ok) throw new Error("Token HTTP " + tokenRes.status);
      const token = (await tokenRes.json()).token;
      if (!token) throw new Error("No token");
      mailSessions.set(message.sender || message.jid, { address, token });
      const text = `✅ *Temp Mail തയ്യാറായി!*\n\n📧 *Email:* \`${address}\`\n\n📥 മെയിലുകൾ കാണാൻ *.rfkcheck* അയക്കുക.`;
      statusMsg?.edit ? await statusMsg.edit(text) : await message.reply(text);
    } catch (err) {
      const errMsg = `❌ *Temp Mail Error:* ${err.message}`;
      statusMsg?.edit ? await statusMsg.edit(errMsg) : await message.reply(errMsg);
    }
  }
);

System(
  { pattern: "(rfkcheck|checkmail)", fromMe: isPrivate, desc: "Check temp mail inbox", type: "tools" },
  async (message) => {
    const session = mailSessions.get(message.sender || message.jid);
    if (!session) return await message.reply("⚠️ *Active Temp Mail ഇല്ല!* പുതിയതിനായി *.rfk* അയക്കുക.");
    const statusMsg = await message.reply("🔄 *ഇൻബോക്സ് പരിശോധിക്കുന്നു...*");
    try {
      const listRes = await fetch("https://api.mail.tm/messages", {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (!listRes.ok) throw new Error("HTTP " + listRes.status);
      const messages = (await listRes.json())["hydra:member"] || [];
      if (!messages.length) {
        const empty = `📭 *ഇൻബോക്സ് ശൂന്യമാണ്!*\n📧 \`${session.address}\``;
        return statusMsg?.edit ? await statusMsg.edit(empty) : await message.reply(empty);
      }
      let out = `📬 *Temp Mail Inbox (${messages.length})*\n📧 \`${session.address}\`\n\n`;
      for (const item of messages.slice(0, 5)) {
        const fullRes = await fetch(`https://api.mail.tm/messages/${item.id}`, {
          headers: { Authorization: `Bearer ${session.token}` },
        });
        const full = fullRes.ok ? await fullRes.json() : {};
        out += `━━━━━━━━━━━━━━\n👤 *From:* ${item.from?.address || "Unknown"}\n📌 *Subject:* ${item.subject || "(No Subject)"}\n📝 *Message:*\n${(full.text || item.intro || "").trim().slice(0, 800)}\n`;
      }
      statusMsg?.edit ? await statusMsg.edit(out) : await message.reply(out);
    } catch (err) {
      const errMsg = `❌ *Check Mail Error:* ${err.message}`;
      statusMsg?.edit ? await statusMsg.edit(errMsg) : await message.reply(errMsg);
    }
  }
);
