const { System, isAdmin, isBotAdmin } = require("../lib");

// ഗ്രൂപ്പ് തിരിച്ചുള്ള സെറ്റിംഗ്സ് (മെമ്മറിയിൽ)
const guardSettings = new Map();

function getGuard(jid) {
  if (!guardSettings.has(jid)) {
    guardSettings.set(jid, {
      antilink: false,
      antibot: false,
      antitag: false,
      antifake: false,
      allowedCodes: ["91"], // ഇന്ത്യ (91) അനുവദനീയം; ആവശ്യമെങ്കിൽ മാറ്റാം
      tagLimit: 5,
    });
  }
  return guardSettings.get(jid);
}

System(
  {
    pattern: "guard",
    fromMe: false,
    desc: "Manage anti-link, anti-bot, anti-tag, anti-fake (admin exempt)",
    type: "group",
  },
  async (message, match) => {
    if (!message.isGroup) return await message.reply("_This command works only in groups._");
    const admin = await isAdmin(message);
    if (!admin && !message.fromMe) {
      return await message.reply("_Only group admins can change guard settings._");
    }

    const g = getGuard(message.jid);
    const args = (match || "").trim().split(/\s+/);
    const feature = (args[0] || "").toLowerCase();
    const state = (args[1] || "").toLowerCase();

    if (["antilink", "antibot", "antitag", "antifake"].includes(feature) && (state === "on" || state === "off")) {
      g[feature] = state === "on";
      return await message.reply(`*RFK BOT Guard*\n• *${feature.toUpperCase()}*: *${state.toUpperCase()}*\n• *Admins*: Exempt`);
    }

    if (feature === "codes" && args[1]) {
      g.allowedCodes = args[1].split(",").map((c) => c.replace(/\D/g, "")).filter(Boolean);
      return await message.reply(`*RFK BOT Anti-Fake*\nAllowed country codes: *${g.allowedCodes.join(", ")}*`);
    }

    return await message.reply(
      `*RFK BOT Group Guard (Admins Exempt)*\n\n` +
        `• *Antilink*: ${g.antilink ? "ON" : "OFF"}\n` +
        `• *Antibot*: ${g.antibot ? "ON" : "OFF"}\n` +
        `• *Antitag*: ${g.antitag ? "ON" : "OFF"}\n` +
        `• *Antifake*: ${g.antifake ? "ON" : "OFF"} (Codes: ${g.allowedCodes.join(", ")})\n\n` +
        `Usage:\n` +
        `• *.guard antilink on/off*\n` +
        `• *.guard antibot on/off*\n` +
        `• *.guard antitag on/off*\n` +
        `• *.guard antifake on/off*\n` +
        `• *.guard codes 91,971*`
    );
  }
);

System(
  {
    on: "text",
    fromMe: false,
    dontAddCommandList: true,
  },
  async (message) => {
    if (!message.isGroup || message.fromMe) return;

    // ഗ്രൂപ്പ് അഡ്മിന്മാരെ പൂർണ്ണമായും ഒഴിവാക്കുന്നു
    const senderIsAdmin = await isAdmin(message);
    if (senderIsAdmin) return;

    const g = getGuard(message.jid);
    if (!g.antilink && !g.antibot && !g.antitag && !g.antifake) return;

    const botAdmin = await isBotAdmin(message);
    if (!botAdmin) return;

    const body = message.body || message.text || "";
    const sender = message.sender || message.participant || "";
    const senderNum = sender.replace(/\D/g, "");

    // 1. Anti-Bot
    if (g.antibot) {
      const msgId = message.key?.id || "";
      const isBotMsg =
        Boolean(message.key?.fromMe) ||
        msgId.startsWith("BAE5") ||
        msgId.startsWith("3EB0") ||
        msgId.length > 22;
      if (isBotMsg) {
        try {
          await message.delete(message.key);
        } catch {}
        return;
      }
    }

    // 2. Anti-Fake (അനുവദനീയമല്ലാത്ത കൺട്രി കോഡ്)
    if (g.antifake && senderNum) {
      const allowed = g.allowedCodes.some((code) => senderNum.startsWith(code));
      if (!allowed) {
        try {
          await message.delete(message.key);
          await message.client.groupParticipantsUpdate(message.jid, [sender], "remove");
        } catch {}
        return;
      }
    }

    // 3. Anti-Link
    if (g.antilink) {
      const hasLink = /(https?:\/\/|www\.|chat\.whatsapp\.com\/|t\.me\/|discord\.gg\/)/i.test(body);
      if (hasLink) {
        try {
          await message.delete(message.key);
        } catch {}
        return;
      }
    }

    // 4. Anti-Tag (കൂട്ട ടാഗ് / മെൻഷൻ)
    if (g.antitag) {
      const mentions = message.mention || message.mentionedJid || [];
      if (Array.isArray(mentions) && mentions.length >= g.tagLimit) {
        try {
          await message.delete(message.key);
        } catch {}
      }
    }
  }
);
