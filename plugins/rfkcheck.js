const { Cosmo } = require("../lib/");
global.rfkSessions = global.rfkSessions || new Map();

Cosmo({
  pattern: 'rfkcheck',
  fromMe: true,
  type: 'tools',
  desc: 'Check temp mail inbox'
}, async (message, match) => {
  const session = global.rfkSessions.get(message.sender || message.jid);
  if (!session) return await message.reply("⚠️ *Active Temp Mail ഇല്ല!* പുതിയതിനായി *rfk* അയക്കുക.");
  const statusMsg = await message.reply("🔄 *ഇൻബോക്സ് പരിശോധിക്കുന്നു...*");
  try {
    const res = await fetch(`https://api.guerrillamail.com/ajax.php?f=get_email_list&offset=0&sid_token=${encodeURIComponent(session.sid_token)}`, {
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const list = (data.list || []).filter(m => m.mail_from !== "no-reply@guerrillamail.com");
    if (!list.length) {
      const empty = `📭 *ഇൻബോക്സ് ശൂന്യമാണ്!*\n📧 \`${session.address}\``;
      return statusMsg?.edit ? await statusMsg.edit(empty) : await message.reply(empty);
    }
    let out = `📬 *Temp Mail Inbox (${list.length})*\n📧 \`${session.address}\`\n\n`;
    for (const item of list.slice(0, 5)) {
      const fullRes = await fetch(`https://api.guerrillamail.com/ajax.php?f=fetch_email&email_id=${item.mail_id}&sid_token=${encodeURIComponent(session.sid_token)}`, {
        headers: { "User-Agent": "Mozilla/5.0" }
      });
      const full = fullRes.ok ? await fullRes.json() : {};
      const body = (full.mail_body || item.mail_excerpt || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      out += `━━━━━━━━━━━━━━\n👤 *From:* ${item.mail_from || "Unknown"}\n📌 *Subject:* ${item.mail_subject || "(No Subject)"}\n📝 *Message:*\n${body.slice(0, 800)}\n`;
    }
    return statusMsg?.edit ? await statusMsg.edit(out) : await message.reply(out);
  } catch (err) {
    const errMsg = `❌ *Check Mail Error:* ${err.message}`;
    return statusMsg?.edit ? await statusMsg.edit(errMsg) : await message.reply(errMsg);
  }
});
