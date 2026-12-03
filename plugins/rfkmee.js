Cosmo(
    {
        pattern: "mee",
        fromMe: true,
        desc: "Show owner and bot info",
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
            const sender =
                message.sender ||
                message.participant ||
                sock?.user?.id ||
                "";
            const number = String(sender).split(":")[0].split("@")[0];
            const name =
                message.pushName ||
                sock?.user?.name ||
                "RFK";

            const text =
                "👤 *ME / OWNER INFO*\n\n" +
                `• *Name:* ${name}\n` +
                (number ? `• *Number:* +${number}\n` : "") +
                "• *Bot:* Cosmo";

            return await reply(text);
        } catch (err) {
            console.error("[MEE]", err);
            return await reply(`*Failed to run mee:* ${err.message}`);
        }
    }
);
