/** A small IMAP and SMTP server on this computer, so mailbox code can be run end to end without a real mailbox or recipient. */
import net from "node:net";

export interface Stored {
  uid: number;
  source: string;
}

export interface FakeMail {
  folders: Record<string, Stored[]>;
  delivered: { from: string; to: string[]; data: string }[];
  refuse: boolean;
  ports: { imap: number; smtp: number };
  put(folder: string, source: string): number;
  close(): Promise<void>;
}

const quoted = (text: string | undefined) => (text === undefined ? "NIL" : `"${text.replace(/["\\]/g, "\\$&")}"`);
const header = (source: string, name: string) => new RegExp(`^${name}: (.*)$`, "im").exec(source.split("\r\n\r\n")[0])?.[1];
const addressList = (value: string | undefined) =>
  value ? `(${value.split(",").map((a) => { const [user, host] = a.replace(/^.*<|>.*$/g, "").trim().split("@"); return `(NIL NIL ${quoted(user)} ${quoted(host)})`; }).join("")})` : "NIL";

function envelope(source: string): string {
  const from = addressList(header(source, "From"));
  return `(${quoted(header(source, "Date"))} ${quoted(header(source, "Subject"))} ${from} ${from} ${from} ${addressList(header(source, "To"))} ${addressList(header(source, "Cc"))} NIL NIL ${quoted(header(source, "Message-ID"))})`;
}

export async function startFakeMail(): Promise<FakeMail> {
  let next = 1;
  const folders: Record<string, Stored[]> = { INBOX: [], Drafts: [], Sent: [], Trash: [] };
  const sockets = new Set<net.Socket>();
  const put = (folder: string, source: string) => {
    folders[folder].push({ uid: next, source });
    return next++;
  };
  const state = { folders, delivered: [] as FakeMail["delivered"], refuse: false, put };

  /** Gives each complete line to `line`; `want` switches to collecting a block of bytes first. */
  function serve(socket: net.Socket, line: (text: string, want: (bytes: number, then: (block: string) => void) => void) => void) {
    sockets.add(socket);
    socket.on("error", () => {});
    let buffer = "";
    let waiting: { bytes: number; then: (block: string) => void } | null = null;
    socket.on("data", (chunk) => {
      buffer += chunk.toString("latin1");
      for (;;) {
        if (waiting) {
          if (buffer.length < waiting.bytes) return;
          const { bytes, then } = waiting;
          waiting = null;
          const block = buffer.slice(0, bytes);
          buffer = buffer.slice(bytes);
          then(block);
          continue;
        }
        const end = buffer.indexOf("\r\n");
        if (end < 0) return;
        const text = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        line(text, (bytes, then) => { waiting = { bytes, then }; });
      }
    });
  }

  const imap = net.createServer((socket) => {
    const say = (text: string) => socket.write(`${text}\r\n`, "latin1");
    let open = "INBOX";
    let afterLiteral = false;
    say("* OK [CAPABILITY IMAP4rev1 UIDPLUS MOVE SPECIAL-USE] ready");
    serve(socket, (text, want) => {
      if (afterLiteral) { afterLiteral = false; return; }
      const [tag, first, ...rest] = text.split(" ");
      let command = first?.toUpperCase();
      if (command === "UID") command = `UID ${rest.shift()?.toUpperCase()}`;
      const args = rest.join(" ");
      const done = (extra = "") => say(`${tag} OK ${extra}done`);
      const name = (value: string) => value.replace(/^"|"$/g, "");

      if (command === "CAPABILITY") { say("* CAPABILITY IMAP4rev1 UIDPLUS MOVE SPECIAL-USE"); done(); }
      else if (command === "LIST" && args === `"" ""`) { say(`* LIST (\\Noselect) "/" ""`); done(); }
      else if (command === "LIST" || command === "LSUB") {
        for (const folder of Object.keys(folders)) say(`* ${command} (\\HasNoChildren${folder === "INBOX" ? "" : ` \\${folder}`}) "/" "${folder}"`);
        done();
      } else if (command === "SELECT" || command === "EXAMINE") {
        open = name(args.split(" ")[0]);
        say(`* ${folders[open].length} EXISTS`);
        say("* 0 RECENT");
        say("* FLAGS (\\Seen \\Draft \\Deleted)");
        say("* OK [UIDVALIDITY 1] ok");
        say(`* OK [UIDNEXT ${next}] ok`);
        done(command === "SELECT" ? "[READ-WRITE] " : "[READ-ONLY] ");
      } else if (command === "UID SEARCH") {
        const wanted = /HEADER message-id "?([^"]+?)"?$/i.exec(args)?.[1];
        const hits = folders[open].filter((m) => !wanted || header(m.source, "Message-ID") === wanted);
        say(`* SEARCH${hits.map((m) => ` ${m.uid}`).join("")}`);
        done();
      } else if (command === "UID FETCH") {
        const [set, ...items] = args.split(" ");
        const ids = set.split(",").flatMap((part) => { const [a, b] = part.split(":"); return b ? folders[open].map((m) => m.uid).filter((u) => u >= Number(a) && (b === "*" || u <= Number(b))) : [Number(a)]; });
        folders[open].forEach((m, i) => {
          if (!ids.includes(m.uid)) return;
          if (items.join(" ").includes("BODY")) {
            socket.write(`* ${i + 1} FETCH (UID ${m.uid} BODY[] {${m.source.length}}\r\n${m.source})\r\n`, "latin1");
          } else say(`* ${i + 1} FETCH (UID ${m.uid} ENVELOPE ${envelope(m.source)})`);
        });
        done();
      } else if (command === "APPEND") {
        const target = name(args.split(" ")[0]);
        const bytes = Number(/\{(\d+)\+?\}$/.exec(args)?.[1]);
        say("+ go on");
        want(bytes, (block) => { const uid = put(target, block); afterLiteral = true; say(`${tag} OK [APPENDUID 1 ${uid}] done`); });
      } else if (command === "UID MOVE") {
        const [uid, target] = args.split(" ");
        const at = folders[open].findIndex((m) => m.uid === Number(uid));
        if (at >= 0) folders[name(target)].push(...folders[open].splice(at, 1));
        done();
      } else if (command === "LOGOUT") { say("* BYE"); done(); socket.end(); }
      else done();
    });
  });

  const smtp = net.createServer((socket) => {
    const say = (text: string) => socket.write(`${text}\r\n`);
    let from = "";
    let to: string[] = [];
    let data: string[] | null = null;
    say("220 ready");
    serve(socket, (text) => {
      if (data) {
        if (text !== ".") { data.push(text.startsWith("..") ? text.slice(1) : text); return; }
        state.delivered.push({ from, to, data: data.join("\r\n") });
        data = null;
        say("250 taken");
        return;
      }
      const command = text.slice(0, 4).toUpperCase();
      if (command === "EHLO") { say("250-hello"); say("250 AUTH PLAIN"); }
      else if (command === "AUTH") say("235 ok");
      else if (command === "MAIL") { from = /<(.*)>/.exec(text)?.[1] ?? ""; to = []; say("250 ok"); }
      else if (command === "RCPT") { if (state.refuse) say("550 no such person"); else { to.push(/<(.*)>/.exec(text)?.[1] ?? ""); say("250 ok"); } }
      else if (command === "DATA") { data = []; say("354 go on"); }
      else if (command === "QUIT") { say("221 bye"); socket.end(); }
      else say("250 ok");
    });
  });

  const listen = (server: net.Server) => new Promise<number>((resolve) => server.listen(0, "127.0.0.1", () => resolve((server.address() as net.AddressInfo).port)));
  const ports = { imap: await listen(imap), smtp: await listen(smtp) };
  const close = async () => {
    for (const socket of sockets) socket.destroy();
    await Promise.all([imap, smtp].map((server) => new Promise((resolve) => server.close(resolve))));
  };
  return Object.assign(state, { ports, close });
}
