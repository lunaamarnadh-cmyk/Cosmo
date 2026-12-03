Cosmo(
    {
        pattern: "mee",
        fromMe: true,
        desc: "Show owner handle in _@name_ format",
        type: "info"
    },
    async (message) => {
        const reply = async (txt) => {
            if (typeof message.reply === "function") return await message.reply(txt);
            const sock = message.sock || message.client;
            const jid = message.jid || message.chat || message.key?.remoteJid;
            if (sock && jid) {
                return await sock.sendMessage(jid, { text: txt }, { quoted: message.msg || message });
            }
        };

        try {
            const sock = message.sock || message.client;
            const rawName = String(
                message.pushName ||
                sock?.user?.name ||
                "RFK"
            ).trim();
            const handle = rawName.replace(/^@+/, "");

            return await reply(`_@${handle}_`);
        } catch (err) {
            console.error("[MEE]", err);
            return await reply(`*Failed to run mee:* ${err.message}`);
        }
    }
);
