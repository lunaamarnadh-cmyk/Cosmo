const { Cosmo } = require("../lib/");
global.rfkSessions = global.rfkSessions || new Map();

Cosmo({
  pattern: 'rfk',
  fromMe: true,
  type: 'tools',
  desc: 'Generate temporary email'
}, async (message, match) => {
  const statusMsg = await message.reply("⏳ *Temp Mail തയ്യാറാക്കുന്നു...*");
  try {
    const res = await fetch("https://api.guerrillamail.com/ajax.php?f=get_email_address&lang=en", {
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (!data.email_addr || !data.sid_token) throw new Error("Failed to get email");
    global.rfkSessions.set(message.sender || message.jid, {
      address: data.email_addr,
      sid_token: data.sid_token
    });
    const text = `✅ *Temp Mail തയ്യാറായി!*\n\n📧 *Email:* \`${data.email_addr}\`\n\n📥 മെയിലുകൾ കാണാൻ *rfkcheck* അയക്കുക.`;
    return statusMsg?.edit ? await statusMsg.edit(text) : await message.reply(text);
  } catch (err) {
    const errMsg = `❌ *Temp Mail Error:* ${err.message}`;
    return statusMsg?.edit ? await statusMsg.edit(errMsg) : await message.reply(errMsg);
  }
});
