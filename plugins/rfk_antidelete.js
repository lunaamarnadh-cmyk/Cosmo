const { Cosmo, setData, getData } = require("../lib");

const normalizeTarget = (input = "") => {
  const v = String(input).trim();
  if (!v) return null;
  if (v === "chat" || v === "pm") return v;
  const digits = v.replace(/\D/g, "");
  if (digits.length >= 7) return `${digits}@s.whatsapp.net`;
  return null;
};

const readState = async (m, key) => {
  const uid = m.user?.id || m.client?.user?.id || "default";
  const raw = await getData(uid).catch(() => null);
  const entry = raw?.[key];
  if (entry && typeof entry === "object") {
    return {
      status: String(entry.status || "false"),
      target: String(entry.message || "chat")
    };
  }
  return { status: "false", target: "chat" };
};

Cosmo({ pattern: "antidelete", fromMe: true, desc: "Manage anti-delete settings" }, async (m, match) => {
  const arg = (match || "").trim();
  if (!arg) {
    return m.reply("*Example:*\n\n_*antidelete on/off*_\n_*antidelete jid/chat/pm*_");
  }
  const uid = m.user?.id || m.client?.user?.id || "default";
  const cur = await readState(m, "antidelete");

  if (arg === "off" || arg === "on") {
    const status = arg === "on" ? "true" : "false";
    await setData(uid, cur.target, status, "antidelete");
    return m.reply(arg === "on" ? "_*antidelete enabled*_" : "_*antidelete disabled*_");
  }

  const target = normalizeTarget(arg);
  if (!target) {
    return m.reply("*Example:*\n\n_*antidelete on/off*_\n_*antidelete jid/chat/pm*_");
  }
  await setData(uid, target, cur.status, "antidelete");
  return m.reply(`_*antidelete set to ${target}*_`);
});

Cosmo({ pattern: "antiviewones", fromMe: true, desc: "Manage anti-view-once settings" }, async (m, match) => {
  const arg = (match || "").trim();
  if (!arg) {
    return m.reply("*Example:*\n\n_*antiviewones on/off*_\n_*antiviewones jid/chat/pm*_");
  }
  const uid = m.user?.id || m.client?.user?.id || "default";
  const cur = await readState(m, "antiviewones");

  if (arg === "off" || arg === "on") {
    const status = arg === "on" ? "true" : "false";
    await setData(uid, cur.target, status, "antiviewones");
    return m.reply(arg === "on" ? "_*antiviewones enabled*_" : "_*antiviewones disabled*_");
  }

  const target = normalizeTarget(arg);
  if (!target) {
    return m.reply("*Example:*\n\n_*antiviewones on/off*_\n_*antiviewones jid/chat/pm*_");
  }
  await setData(uid, target, cur.status, "antiviewones");
  return m.reply(`_*antiviewones set to ${target}*_`);
});
