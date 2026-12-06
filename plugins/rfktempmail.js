Cosmo(
  {
    pattern: "^(tempmail|tempinbox)(?:\\s+(.*))?$",
    fromMe: false,
    type: "tools",
    desc: "Generate temporary email and check inbox"
  },
  async (message, match) => {
    try {
      const sock = message.sock || message.client;
      const jid = message.jid || message.chat || message.key?.remoteJid;
      const quoted = message.msg || message;
      const arg = (match && match[2] ? match[2] : "").trim();

      const sendReply = async (text) => {
        if (sock && jid) {
          return await sock.sendMessage(jid, { text }, { quoted });
        }
        if (typeof message.reply === "function") {
          return await message.reply(text);
        }
      };

      const fetchJson = async (url) => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      };

      if (!arg) {
        const domains = await fetchJson("https://www.1secmail.com/api/v1/?action=getDomainList");
        const domain = Array.isArray(domains) && domains.length > 0 ? domains[0] : "1secmail.com";
        const randUser = "rfk" + Math.random().toString(36).substring(2, 8);
        const email = `${randUser}@${domain}`;

        const text = [
          `╭━━━〔 ☭ *RFK TEMPMAIL* ☭ 〕━━━╮`,
          `┃ ☭ *Email* : ${email}`,
          `┃ ☭ *User*  : ${randUser}`,
          `┃ ☭ *Domain*: ${domain}`,
          `╰━━━━━━━━━━━━━━━━━━━━━━━╯`,
          ``,
          `Inbox ചെക്ക് ചെയ്യാൻ:`,
          `tempmail ${email}`
        ].join("\n");

        return await sendReply(text);
      }

      const parts = arg.split("@");
      if (parts.length !== 2 || !parts[0] || !parts[1]) {
        return await sendReply("ശരിയായ ഇമെയിൽ നൽകുക. ഉദാഹരണം: `tempmail rfk123@1secmail.com`");
      }

      const [login, domain] = parts;
      const msgs = await fetchJson(
        `https://www.1secmail.com/api/v1/?action=getMessages&login=${encodeURIComponent(login)}&domain=${encodeURIComponent(domain)}`
      );

      if (!Array.isArray(msgs) || msgs.length === 0) {
        return await sendReply(`📭 *${arg}* ഇൻബോക്സിൽ നിലവിൽ മെയിലുകൾ ഒന്നുമില്ല.`);
      }

      const latest = msgs[0];
      const detail = await fetchJson(
        `https://www.1secmail.com/api/v1/?action=readMessage&login=${encodeURIComponent(login)}&domain=${encodeURIComponent(domain)}&id=${latest.id}`
      );

      const cleanBody = (detail.textBody || detail.body || "")
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 600);

      const inboxText = [
        `╭━━━〔 ☭ *TEMP INBOX* ☭ 〕━━━╮`,
        `┃ ☭ *To*      : ${arg}`,
        `┃ ☭ *From*    : ${detail.from || latest.from || "Unknown"}`,
        `┃ ☭ *Subject* : ${detail.subject || latest.subject || "No Subject"}`,
        `╰━━━━━━━━━━━━━━━━━━━━━╯`,
        ``,
        cleanBody || "(Empty message)"
      ].join("\n");

      return await sendReply(inboxText);
    } catch (err) {
      console.error("[TEMPMAIL ERROR]", err);
      const sock = message.sock || message.client;
      const jid = message.jid || message.chat || message.key?.remoteJid;
      if (sock && jid) {
        await sock.sendMessage(
          jid,
          { text: "⚠️ TempMail സെർവറിൽ നിന്ന് മറുപടി ലഭിച്ചില്ല. അല്പസമയത്തിന് ശേഷം വീണ്ടും ശ്രമിക്കുക." },
          { quoted: message.msg || message }
        );
      }
    }
  }
);
