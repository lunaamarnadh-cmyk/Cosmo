Cosmo(
    {
        pattern: "gitrepo",
        fromMe: false,
        desc: "Show Cosmo GitHub repository link",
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
            const text =
                "📦 *COSMO REPOSITORY*\n\n" +
                "• *GitHub:* https://github.com/lunaamarnadh-cmyk/Cosmo\n" +
                "• *Creator:* RFK";
            return await reply(text);
        } catch (err) {
            console.error("[GITREPO]", err);
            return await reply(`*Failed to send repo:* ${err.message}`);
        }
    }
);
