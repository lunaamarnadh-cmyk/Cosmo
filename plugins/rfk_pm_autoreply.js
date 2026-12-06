const { System } = require("../lib");

let pmConfig = {
  enabled: true,
  replyText:
    "🤖 *RFK BOT Auto-Reply*\n\n" +
    "ഹായ്! ഞാൻ ഇപ്പോൾ ഓഫ്‌ലൈൻ / തിരക്കിലാണ്. നിങ്ങളുടെ മെസ്സേജ് ലഭിച്ചിട്ടുണ്ട്, ഉടൻ തന്നെ മറുപടി നൽകാം.\n" +
    "✨ *Powered by RFK BOT*",
  cooldownMs: 10 * 60 * 1000, // 10 മിനിറ്റ് (ഒരേ ആൾക്ക് വീണ്ടും റിപ്ലൈ അയക്കുന്നത് തടയാൻ)
};

const lastReplied = new Map();

System(
  {
    pattern: "pmreply",
    fromMe: true,
    desc: "Configure personal message (PM) auto-reply for RFK BOT",
    type: "owner",
  },
  async (message, match) => {
    const input = (match || "").trim();
    if (!input) {
      return await message.reply(
        `*RFK BOT PM Auto-Reply*\n\n` +
          `• *Status:* ${pmConfig.enabled ? "ON" : "OFF"}\n` +
          `• *Message:*\n${pmConfig.replyText}\n\n` +
          `Commands:\n` +
          `• *.pmreply on* / *.pmreply off*\n` +
          `• *.pmreply msg <new message>*`
      );
    }

    const lower = input.toLowerCase();
    if (lower === "on" || lower === "off") {
      pmConfig.enabled = lower === "on";
      return await message.reply(`*RFK BOT PM Auto-Reply* set to *${pmConfig.enabled ? "ON" : "OFF"}*.`);
    }

    if (lower.startsWith("msg ")) {
      const customMsg = input.slice(4).trim();
      if (!customMsg) return await message.reply("_ദയവായി ഒരു മെസ്സേജ് നൽകുക._");
      pmConfig.replyText = customMsg;
      return await message.reply(`*RFK BOT PM Auto-Reply message updated:*\n\n${pmConfig.replyText}`);
    }

    return await message.reply("_ഉപയോഗം: *.pmreply on/off* അല്ലെങ്കിൽ *.pmreply msg <മെസ്സേജ്>*_");
  }
);

System(
  {
    on: "text",
    fromMe: false,
    dontAddCommandList: true,
  },
  async (message) => {
    if (!pmConfig.enabled) return;
    if (message.isGroup || message.key?.fromMe) return;

    const jid = message.key?.remoteJid || message.sender || "";
    if (!jid || jid.endsWith("@g.us") || jid.endsWith("@broadcast") || jid === "status@broadcast") return;

    const now = Date.now();
    const prev = lastReplied.get(jid) || 0;
    if (now - prev < pmConfig.cooldownMs) return;

    lastReplied.set(jid, now);
    try {
      await message.reply(pmConfig.replyText);
    } catch {}
  }
);
