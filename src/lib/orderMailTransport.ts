import { randomBytes } from "node:crypto";
import net from "node:net";
import tls from "node:tls";
import { isValidEmailAddress } from "@/lib/emailAddress";

const commandTimeoutMs = 15000;

export type OutboundMail = {
  toAddress: string;
  subject: string;
  text: string;
  html: string;
};

export type MailSendResult = "sent" | "not_connected" | "failed";

type MailboxSettings = {
  host: string;
  port: number;
  implicitTls: boolean;
  user: string;
  password: string;
  fromAddress: string;
  fromHeader: string;
};

type MailSocket = net.Socket;

/**
 * Server helper in src/lib.
 * Sends one letter through the lodge mailbox. The password stays in the
 * server environment and is never written to a log or sent to the browser.
 * A route calls this. Pages do not.
 */
export async function sendOutboundMail(message: OutboundMail): Promise<MailSendResult> {
  if (typeof window !== "undefined") {
    return "failed";
  }

  const mailbox = readMailboxSettings();
  if (!mailbox) {
    return "not_connected";
  }
  if (!isValidEmailAddress(message.toAddress)) {
    return "failed";
  }

  try {
    await deliverMessage(mailbox, message);
    return "sent";
  } catch {
    return "failed";
  }
}

/**
 * Helper. Reads the mailbox from the server environment.
 * Missing host, sender, user, or password means mail is not connected yet.
 */
function readMailboxSettings(): MailboxSettings | null {
  const host = process.env.ORDER_MAIL_HOST?.trim() ?? "";
  const user = process.env.ORDER_MAIL_USER?.trim() ?? "";
  const configuredFrom = (process.env.ORDER_MAIL_FROM ?? "").replace(/[\r\n]/g, "").trim();
  const fromValue = configuredFrom || user;
  const password = mailboxPassword(process.env.ORDER_MAIL_PASSWORD ?? "");
  const fromAddress = mailboxAddress(fromValue);
  if (!host || !fromAddress || !user || !password) {
    return null;
  }

  const port = Number(process.env.ORDER_MAIL_PORT ?? "587");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }

  const implicitTls = process.env.ORDER_MAIL_SECURE === "true" || port === 465;
  return {
    host,
    port,
    implicitTls,
    user,
    password,
    fromAddress,
    fromHeader: fromValue.includes("<") ? fromValue : `Galaxy Lodge <${fromAddress}>`,
  };
}

/**
 * Helper. The mailbox password.
 * A Gmail app password is often copied with spaces between the four groups.
 * Those spaces are removed so the mailbox receives the 16-letter password.
 */
function mailboxPassword(password: string): string {
  const trimmedPassword = password.trim();
  if (/^[a-z]{4}(?: [a-z]{4}){3}$/i.test(trimmedPassword)) {
    return trimmedPassword.replaceAll(" ", "");
  }
  return trimmedPassword;
}

/** Helper. Pulls the address out of `Galaxy Lodge <orders@lodge.example>`. */
function mailboxAddress(fromValue: string): string | null {
  const wrapped = /<([^<>]+)>$/.exec(fromValue);
  const address = (wrapped ? wrapped[1] : fromValue).trim();
  return isValidEmailAddress(address) ? address : null;
}

/** Command. Opens the mailbox, signs in over TLS, and hands over one letter. */
async function deliverMessage(mailbox: MailboxSettings, message: OutboundMail): Promise<void> {
  let opened: OpenedMailSocket = mailbox.implicitTls
    ? await openTlsSocket(mailbox.host, mailbox.port)
    : await openPlainSocket(mailbox.host, mailbox.port);
  let socket = opened.socket;
  let session = trackReplies(socket, opened.prelude);

  try {
    await expectCode(session, 220);
    await command(session, "EHLO galaxylodge", 250);
    if (!mailbox.implicitTls) {
      await command(session, "STARTTLS", 220);
      session.stop();
      opened = await upgradeToTls(socket, mailbox.host);
      socket = opened.socket;
      session = trackReplies(socket, opened.prelude);
      await command(session, "EHLO galaxylodge", 250);
    }

    await command(session, "AUTH LOGIN", 334);
    await command(session, Buffer.from(mailbox.user, "utf8").toString("base64"), 334);
    await command(session, Buffer.from(mailbox.password, "utf8").toString("base64"), 235);
    await command(session, `MAIL FROM:<${mailbox.fromAddress}>`, 250);
    await command(session, `RCPT TO:<${message.toAddress}>`, 250);
    await command(session, "DATA", 354);
    await writeLetter(session, buildMimeMessage(mailbox.fromHeader, message));
    await command(session, "QUIT", 221);
  } finally {
    socket.destroy();
  }
}

type OpenedMailSocket = {
  socket: MailSocket;
  prelude: string;
};

/**
 * Helper. Remembers server replies that arrive before the next command asks for them.
 * The greeting often arrives the moment the connection opens, so those bytes are passed in.
 */
function trackReplies(socket: MailSocket, prelude = ""): SmtpSession {
  let buffer = prelude;
  let waiting: ((code: number) => void) | null = null;

  function onData(chunk: Buffer | string) {
    buffer += chunk.toString();
    publishReadyReply();
  }

  function onError() {
    socket.destroy();
  }

  socket.on("data", onData);
  socket.on("error", onError);

  function publishReadyReply() {
    if (!waiting) {
      return;
    }
    const code = takeReplyCode();
    if (code === null) {
      return;
    }
    const resolve = waiting;
    waiting = null;
    resolve(code);
  }

  /** Query. Takes the oldest finished reply and leaves any later reply in the buffer. */
  function takeReplyCode(): number | null {
    const lines = buffer.split("\r\n");
    let consumed = 0;
    for (const [index, line] of lines.entries()) {
      const lineIsComplete = index < lines.length - 1 || buffer.endsWith("\r\n");
      if (!lineIsComplete) {
        return null;
      }
      consumed += line.length + 2;
      if (/^\d{3} /.test(line)) {
        buffer = buffer.slice(consumed);
        return Number(line.slice(0, 3));
      }
    }
    return null;
  }

  return {
    readCode() {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          waiting = null;
          reject(new Error("SMTP timed out"));
        }, commandTimeoutMs);
        waiting = (code) => {
          clearTimeout(timer);
          resolve(code);
        };
        publishReadyReply();
      });
    },
    write(line: string) {
      socket.write(line);
    },
    stop() {
      socket.off("data", onData);
      socket.off("error", onError);
    },
  };
}

type SmtpSession = {
  readCode: () => Promise<number>;
  write: (line: string) => void;
  stop: () => void;
};

/** Command. Sends one SMTP line and accepts only the expected reply code. */
async function command(session: SmtpSession, line: string, expectedCode: number): Promise<void> {
  const reply = session.readCode();
  session.write(`${line}\r\n`);
  await expectCodeFrom(reply, expectedCode);
}

/** Query. Waits for a reply that the server has already started, such as the greeting. */
async function expectCode(session: SmtpSession, expectedCode: number): Promise<void> {
  await expectCodeFrom(session.readCode(), expectedCode);
}

/** Helper. Turns a wrong status code into a failure without keeping the server's text. */
async function expectCodeFrom(reply: Promise<number>, expectedCode: number): Promise<void> {
  const code = await reply;
  if (code !== expectedCode) {
    throw new Error("SMTP rejected the message");
  }
}

/** Command. Writes the letter and the ending dot. A line that starts with a dot is escaped. */
async function writeLetter(session: SmtpSession, rawMessage: string): Promise<void> {
  const stuffed = rawMessage
    .split("\r\n")
    .map((line) => (line.startsWith(".") ? `.${line}` : line))
    .join("\r\n");
  const reply = session.readCode();
  session.write(`${stuffed}\r\n.\r\n`);
  await expectCodeFrom(reply, 250);
}

/** Helper. The letter, with UTF-8 subjects and bodies the mailbox can carry. */
function buildMimeMessage(fromHeader: string, message: OutboundMail): string {
  const boundary = `galaxy-${randomBytes(12).toString("hex")}`;
  const subject = encodeHeader(message.subject.replace(/[\r\n]/g, " "));
  const fromDomain = fromHeader.includes("@") ? fromHeader.slice(fromHeader.lastIndexOf("@") + 1).replace(/[>\s]/g, "") : "galaxylodge";
  const lines = [
    `From: ${fromHeader}`,
    `To: ${message.toAddress}`,
    `Date: ${mailDate(new Date())}`,
    `Message-ID: <${randomBytes(16).toString("hex")}@${fromDomain || "galaxylodge"}>`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrapBase64(Buffer.from(message.text, "utf8").toString("base64")),
    "",
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrapBase64(Buffer.from(message.html, "utf8").toString("base64")),
    "",
    `--${boundary}--`,
    "",
  ];
  return lines.join("\r\n");
}

/** Helper. Encodes a subject that contains accents or Arabic. Plain English stays as written. */
function encodeHeader(value: string): string {
  if (/^[\x20-\x7E]*$/.test(value)) {
    return value;
  }
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

/** Helper. The date mail servers expect on a letter. */
function mailDate(now: Date): string {
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const padded = (value: number) => String(value).padStart(2, "0");
  return `${weekdays[now.getUTCDay()]}, ${padded(now.getUTCDate())} ${months[now.getUTCMonth()]} ${now.getUTCFullYear()} ${padded(now.getUTCHours())}:${padded(now.getUTCMinutes())}:${padded(now.getUTCSeconds())} +0000`;
}

/** Helper. Folds a base64 body the way mail servers expect, 76 characters a line. */
function wrapBase64(value: string): string {
  return value.replace(/(.{76})/g, "$1\r\n").replace(/\r\n$/, "");
}

/** Helper. A plain connection used before STARTTLS on port 587. */
function openPlainSocket(host: string, port: number): Promise<OpenedMailSocket> {
  return openSocket(net.connect({ host, port }), "connect");
}

/** Helper. A connection that is already encrypted, used for port 465. */
function openTlsSocket(host: string, port: number): Promise<OpenedMailSocket> {
  return openSocket(tls.connect({ host, port, servername: host }), "secureConnect");
}

/** Helper. Turns the open connection into TLS before the password is sent. */
function upgradeToTls(socket: net.Socket, host: string): Promise<OpenedMailSocket> {
  return openSocket(tls.connect({ socket, servername: host }), "secureConnect");
}

/**
 * Helper. Resolves when the socket is ready.
 * Bytes that arrive with the greeting are kept, so the first reply is not lost
 * before the reader starts.
 */
function openSocket(socket: MailSocket, readyEvent: "connect" | "secureConnect"): Promise<OpenedMailSocket> {
  return new Promise((resolve, reject) => {
    let prelude = "";
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("SMTP timed out"));
    }, commandTimeoutMs);
    function keepEarlyBytes(chunk: Buffer | string) {
      prelude += chunk.toString();
    }
    function fail() {
      clearTimeout(timer);
      socket.off("data", keepEarlyBytes);
      socket.destroy();
      reject(new Error("SMTP connection failed"));
    }
    socket.on("data", keepEarlyBytes);
    socket.once("error", fail);
    socket.once(readyEvent, () => {
      clearTimeout(timer);
      socket.off("error", fail);
      socket.off("data", keepEarlyBytes);
      resolve({ socket, prelude });
    });
  });
}
