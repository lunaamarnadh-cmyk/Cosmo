const { System } = require("../lib/");
global.rfkSessions = global.rfkSessions || new Map();

function randomStr(len = 10) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

System({
  pattern: 'rfk',
  fromMe: true,
  type: 'tools',
  desc: 'Generate temporary email'
}, async (message, match) => {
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
    global.rfkSessions.set(message.sender || message.jid, { address, token });
    const text = `✅ *Temp Mail തയ്യാറായി!*\n\n📧 *Email:* \`${address}\`\n\n📥 മെയിലുകൾ കാണാൻ *rfkcheck* അയക്കുക.`;
    return statusMsg?.edit ? await statusMsg.edit(text) : await message.reply(text);
  } catch (err) {
    const errMsg = `❌ *Temp Mail Error:* ${err.message}`;
    return statusMsg?.edit ? await statusMsg.edit(errMsg) : await message.reply(errMsg);
  }
});
