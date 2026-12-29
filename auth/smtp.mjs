// Minimal zero-dependency SMTP client over implicit TLS (465) or STARTTLS (587) for OTP emails.
import { connect as tlsConnect } from "node:tls";
import { connect as netConnect } from "node:net";

const sanitizeHeader = (v) => String(v ?? "").replace(/[\r\n]+/g, " ").trim();
const extractAddress = (v) => {
  const m = String(v || "").match(/<([^<>\s]+@[^<>\s]+)>/);
  const addr = (m ? m[1] : String(v || "")).trim();
  if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(addr)) throw Error("Invalid email address");
  return addr;
};
const encodeHeader = (v) => {
  const s = sanitizeHeader(v);
  return /^[\x20-\x7e]*$/.test(s) ? s : "=?UTF-8?B?" + Buffer.from(s, "utf8").toString("base64") + "?=";
};
const dotStuff = (s) =>
  String(s ?? "")
    .replace(/\r?\n/g, "\r\n")
    .replace(/(^|\r\n)\./g, "$1..");

export async function sendSmtpMail(
  { host, port = 465, user, pass, from, to, subject, text, secure, timeoutMs = 10000, rejectUnauthorized = true, allowPlaintext = false },
) {
  const useImplicitTls = secure ?? Number(port) === 465;
  const fromAddr = extractAddress(from);
  const toAddr = extractAddress(to);
  if (!host || !user || !pass) throw Error("Incomplete SMTP configuration");
  return new Promise((resolve, reject) => {
    let sock = useImplicitTls
      ? tlsConnect({ host, port: Number(port), servername: host, rejectUnauthorized })
      : netConnect({ host, port: Number(port) });
    let buffer = "", done = false, waiter = null;
    const timer = setTimeout(() => fail(Error("SMTP timeout")), timeoutMs);
    timer.unref?.();
    const fail = (err) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { sock.destroy(); } catch {}
      reject(err);
    };
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { sock.end(); } catch {}
      resolve({ ok: true });
    };
    const attach = (s) => {
      s.setEncoding("utf8");
      s.on("error", fail);
      s.on("close", () => { if (!done) fail(Error("SMTP connection closed unexpectedly")); });
      s.on("data", (chunk) => {
        buffer += chunk;
        while (waiter) {
          const lines = buffer.split("\r\n");
          if (lines.length < 2) break;
          let collected = [], lastIdx = -1;
          for (let i = 0; i < lines.length - 1; i++) {
            const line = lines[i];
            collected.push(line);
            if (/^\d{3} /.test(line)) { lastIdx = i; break; }
          }
          if (lastIdx < 0) break;
          buffer = lines.slice(lastIdx + 1).join("\r\n");
          const code = Number(collected.at(-1).slice(0, 3));
          const cb = waiter;
          waiter = null;
          cb({ code, text: collected.join("\n") });
        }
      });
    };
    attach(sock);
    const read = () => new Promise((res) => { waiter = res; });
    const cmd = async (line, expected) => {
      if (line !== null) sock.write(line + "\r\n");
      const r = await read();
      if (!expected.includes(r.code)) throw Error("SMTP rejected (" + r.code + "): " + r.text.slice(0, 160));
      return r;
    };
    (async () => {
      await cmd(null, [220]);
      const ehlo = await cmd("EHLO octo.local", [250]);
      if (!useImplicitTls) {
        if (/STARTTLS/i.test(ehlo.text)) {
          await cmd("STARTTLS", [220]);
          const upgraded = tlsConnect({ socket: sock, servername: host, rejectUnauthorized });
          await new Promise((res, rej) => {
            upgraded.once("secureConnect", res);
            upgraded.once("error", rej);
          });
          sock.removeAllListeners("data");
          sock.removeAllListeners("error");
          sock.removeAllListeners("close");
          sock = upgraded;
          attach(sock);
          await cmd("EHLO octo.local", [250]);
        } else if (!allowPlaintext) {
          throw Error("SMTP server does not advertise STARTTLS");
        }
      }
      const authPlain = Buffer.from("\0" + user + "\0" + pass, "utf8").toString("base64");
      try {
        await cmd("AUTH PLAIN " + authPlain, [235]);
      } catch {
        await cmd("AUTH LOGIN", [334]);
        await cmd(Buffer.from(user, "utf8").toString("base64"), [334]);
        await cmd(Buffer.from(pass, "utf8").toString("base64"), [235]);
      }
      await cmd("MAIL FROM:<" + fromAddr + ">", [250]);
      await cmd("RCPT TO:<" + toAddr + ">", [250, 251]);
      await cmd("DATA", [354]);
      const message = [
        "From: " + sanitizeHeader(from),
        "To: <" + toAddr + ">",
        "Subject: " + encodeHeader(subject),
        "Date: " + new Date().toUTCString(),
        "MIME-Version: 1.0",
        "Content-Type: text/plain; charset=UTF-8",
        "Content-Transfer-Encoding: 8bit",
        "",
        dotStuff(text),
        ".",
      ].join("\r\n");
      await cmd(message, [250]);
      try { await cmd("QUIT", [221, 250]); } catch {}
      finish();
    })().catch(fail);
  });
}
