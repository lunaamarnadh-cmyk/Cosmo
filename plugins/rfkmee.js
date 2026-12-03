Cosmo(
    {
        pattern: "mee",
        fromMe: true,
        desc: "Show owner mention in _@name_ format",
        type: "info"
    },
    async (message) => {
        const reply = async (txt, mentions = []) => {
            const sock = message.sock || message.client;
            const jid = message.jid || message.chat || message.key?.remoteJid;
            if (typeof message.reply === "function" && !mentions.length) {
                return await message.reply(txt);
            }
            if (sock && jid) {
                return await sock.sendMessage(
                    jid,
                    { text: txt, ...(mentions.length ? { mentions } : {}) },
                    { quoted: message.msg || message }
                );
            }
        };

        try {
            const sock = message.sock || message.client;
            const sender =
                message.sender ||
                message.participant ||
                sock?.user?.id ||
                "";
            const cleanJid = sender.includes("@")
                ? `${String(sender).split(":")[0].split("@")[0]}@s.whatsapp.net`
                : "";
            const rawName = String(
                message.pushName ||
                sock?.user?.name ||
                "RFK"
            ).trim();
            const handle = rawName.replace(/^@+/, "");

            return await reply(`_@${handle}_`, cleanJid ? [cleanJid] : []);
        } catch (err) {
            console.error("[MEE]", err);
            return await reply(`*Failed to run mee:* ${err.message}`);
        }
    }
);
