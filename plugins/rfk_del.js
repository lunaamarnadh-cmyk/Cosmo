const { Cosmo } = require("../lib");

const getQuotedKey = (m) => {
  const q = m.quoted;
  if (!q) return null;
  if (q.key) return q.key;
  const id = q.stanzaId || q.id;
  if (!id) return null;
  const participant = q.participant || (m.jid?.endsWith("@g.us") ? q.sender : undefined);
  return {
    remoteJid: m.jid,
    fromMe: Boolean(q.fromMe),
    id,
    ...(participant ? { participant } : {})
  };
};

Cosmo({ pattern: "dlt|del", fromMe: true, desc: "Delete quoted message" }, async (m) => {
  const key = getQuotedKey(m);
  if (!key) return m.reply("ഡിലീറ്റ് ചെയ്യേണ്ട മെസ്സേജിന് റിപ്ലൈ നൽകുക.");
  try {
    await m.client.sendMessage(m.jid, { delete: key });
    try {
      if (m.data?.key) await m.client.sendMessage(m.jid, { delete: m.data.key });
    } catch {}
  } catch (e) {
    return m.reply(`ഡിലീറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല: ${e?.message || e}`);
  }
});
