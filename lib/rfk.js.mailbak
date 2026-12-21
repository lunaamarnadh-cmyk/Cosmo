const { Cosmo } = require("../lib/");
global.rfkSessions = global.rfkSessions || new Map();

function makePass(len = 10) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#";
  let p = "";
  for (let i = 0; i < len; i++) p += chars[Math.floor(Math.random() * chars.length)];
  return p;
}

Cosmo({
  pattern: 'rfk',
  fromMe: true,
  type: 'tools',
  desc: 'Generate temporary email with password'
}, async (message, match) => {
  const statusMsg = await message.reply("⏳ *Temp Mail തയ്യാറാക്കുന്നു...*");
  try {
    const res = await fetch("https://api.guerrillamail.com/ajax.php?f=get_email_address&lang=en", {
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (!data.email_addr || !data.sid_token) throw new Error("Failed to get email");
    const password = makePass(10);
    global.rfkSessions.set(message.sender || message.jid, {
      address: data.email_addr,
      sid_token: data.sid_token,
      password
    });
    const text =
      `✅ *Temp Mail തയ്യാറായി!*\n\n` +
      `📧 *Email:* \`${data.email_addr}\`\n` +
      `🔑 *Password:* \`${password}\`\n` +
      `🌐 *Web Inbox:* https://www.guerrillamail.com\n\n` +
      `📥 വാട്‌സാപ്പിൽ മെയിലുകൾ കാണാൻ *rfkcheck* അയക്കുക.`;
    return statusMsg?.edit ? await statusMsg.edit(text) : await message.reply(text);
  } catch (err) {
    const errMsg = `❌ *Temp Mail Error:* ${err.message}`;
    return statusMsg?.edit ? await statusMsg.edit(errMsg) : await message.reply(errMsg);
  }
});
