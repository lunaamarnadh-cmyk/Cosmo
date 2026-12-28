const { Cosmo } = require("../lib");

const SECRET_RE = /(KEY|TOKEN|SESSION|SECRET|PASSWORD|DATABASE|API|URL|URI)/i;

Cosmo({ pattern: "platform|server", fromMe: true, desc: "Show hosting platform" }, async (m) => {
  const plat = process.env.RENDER ? "Render" : (process.env.RAILWAY_ENVIRONMENT ? "Railway" : "Local/Termux");
  return m.reply(`Platform: *${plat}*`);
});

Cosmo({ pattern: "getsudo", fromMe: true, desc: "Show sudo numbers" }, async (m) => {
  const sudo = process.env.SUDO || process.env.OWNER_NUMBER || "Not set";
  return m.reply(`SUDO: \`\`\`${sudo}\`\`\``);
});

Cosmo({ pattern: "getvar", fromMe: true, desc: "Show safe env variable" }, async (m, match) => {
  const key = (match || "").trim().toUpperCase();
  if (!key) return m.reply("Example: getvar WORK_TYPE");
  if (!Object.prototype.hasOwnProperty.call(process.env, key)) return m.reply(`*${key}* not found.`);
  const val = SECRET_RE.test(key) ? "[HIDDEN]" : process.env[key];
  return m.reply(`*${key}*: ${val}`);
});

Cosmo({ pattern: "botconfig", fromMe: true, desc: "Show safe env keys" }, async (m) => {
  const keys = Object.keys(process.env).sort();
  const safe = keys.filter((k) => !SECRET_RE.test(k)).slice(0, 35);
  return m.reply(`Safe ENV keys (${safe.length}/${keys.length}):\n` + safe.map((k) => `• ${k}`).join("\n"));
});
