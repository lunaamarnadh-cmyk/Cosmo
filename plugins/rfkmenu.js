Cosmo(
    {
        pattern: "^(menu|rfk)$",
        fromMe: false,
        type: "main",
        desc: "Custom RFK Menu"
    },
    async (message) => {
        try {
            const senderJid = message.sender || message.participant || message.key?.participant || message.key?.remoteJid || "";
            const senderNum = String(senderJid).split(":")[0].split("@")[0] || "user";

            let menuText = `╭━━━〔 ☭ 𝐑𝐅𝐊 𝐌𝐎𝐃𝐒 ☭ 〕━━━╮\n`;
            menuText += `┃ ☭ *𝐔𝐬𝐞𝐫 :* @${senderNum}\n`;
            menuText += `┃ ☭ *𝐁𝐨𝐭 :* 乂𝐏𝐑𝐅𝐊 𝐁𝐎𝐓乂\n`;
            menuText += `╰━━━━━━━━━━━━━━━━━━╯\n\n`;

            const rawCommands = Array.isArray(global.commands)
                ? global.commands
                : Array.isArray(global.cmdList)
                ? global.cmdList
                : [];

            let cmdList = rawCommands
                .filter((cmd) => cmd && cmd.pattern && !cmd.dontAddCommandList)
                .map((cmd) => String(cmd.pattern).replace(/[^a-zA-Z0-9]/g, ""))
                .filter((name) => name.length > 0 && name !== "menurfk");

            cmdList = [...new Set(cmdList)].sort();

            if (cmdList.length > 0) {
                cmdList.forEach((cmd) => {
                    menuText += `☭ .${cmd}\n`;
                });
            } else {
                menuText += `☭ .menu\n☭ .rfk\n☭ .mention\n☭ .ping\n`;
            }

            menuText += `\n╰━━━〔 ☭ 𝐂𝐘𝐁𝐄𝐑 𝐂𝐇𝐄𝐊𝐔𝐓𝐇𝐀𝐀𝐍 ☭ 〕━━━╯`;

            const sock = message.sock || message.client;
            const jid = message.jid || message.chat || message.key?.remoteJid;
            const mentions = senderJid ? [senderJid] : [];

            if (sock && jid) {
                return await sock.sendMessage(
                    jid,
                    { text: menuText, mentions },
                    { quoted: message.msg || message }
                );
            }
            if (typeof message.send === "function") {
                return await message.send(menuText, { mentions });
            }
            if (typeof message.reply === "function") {
                return await message.reply(menuText);
            }
        } catch (err) {
            console.error("[RFKMENU ERROR]", err);
        }
    }
);
