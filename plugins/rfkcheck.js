const { System } = require("../lib/");
global.rfkSessions = global.rfkSessions || new Map();

System({
  pattern: 'rfkcheck',
  fromMe: true,
  type: 'tools',
  desc: 'Check temp mail inbox'
}, async (message, match) => {
  const session = global.rfkSessions.get(message.sender || message.jid);
  if (!session) return await message.reply("⚠️ *Active Temp Mail ഇല്ല!* പുതിയതിനായി *rfk* അയക്കുക.");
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
    return statusMsg?.edit ? await statusMsg.edit(out) : await message.reply(out);
  } catch (err) {
    const errMsg = `❌ *Check Mail Error:* ${err.message}`;
    return statusMsg?.edit ? await statusMsg.edit(errMsg) : await message.reply(errMsg);
  }
});
