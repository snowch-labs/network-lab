// The commands that chapter 26 (docs/chapters/sockets-c.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the network must still be broken (issue #20).
export const tools = true;                  // the guest gets the C compiler and strace, as on the pages
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const but = (state, ...names) => ({...state, ...Object.fromEntries(names.map(n => [n, !state[n]]))});   // the same, with these the other way round
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 4 ${c}'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/, on = (host, command, want) => [`on ${host} '${command}'`, want];
const exactly = text => new RegExp(`^${esc(text)}$`);
const wait = seconds => [`sleep ${seconds}`, NONE];
const tcc = (host, name, want = NONE) => on(host, `tcc -o /srv/${name} /srv/${name}.c`, want);
const sed = (host, from, to, file) => on(host, `sed -i "s/${from}/${to}/" ${file}`, NONE), stop = (host, name) => on(host, `pkill ${name}`, NONE);
const listens = (at, program) => new RegExp(`(?:LISTEN|UNCONN) +0 +\\d+ +${esc(at)} +0\\.0\\.0\\.0:\\* +users:\\(\\("${program}",pid=\\d+,fd=\\d+\\)\\)`);
const REFUSED = (address, port) => exactly(`nc: connect to ${address} port ${port} (tcp) failed: Connection refused`), OPENED = (address, port) => `Connection to ${address} ${port} port [tcp/*] succeeded!`;
// Lines of strace. The number of the socket is open.
const SOCKET = "socket(AF_INET, SOCK_STREAM, IPPROTO_IP) = N", connect = (address, port, back) => `connect(N, {sa_family=AF_INET, sin_port=htons(${port}), sin_addr=inet_addr("${address}")}, 16) = ${back}`;
const REFUSAL = "-1 ECONNREFUSED (Connection refused)", trace = (...lines) => new RegExp("^" + lines.map(l => esc(l).replace(/(\bconnect\\\(|= )N/g, "$1\\d+").replace(/ = /g, " += ")).join("\\n") + "$");
// A file of the learner's, written as the page's field writes it.
const write = (host, file, text) => on(host, `echo ${Buffer.from(text).toString("base64")} | base64 -d > ${file}`, NONE);
const took = (what, pattern) => new RegExp(`^${what} took ${pattern} ms$`);

const R = "/srv/report.c", T = "/srv/tickets.c", B = "/srv/books.c", TILL = "/etc/till/till.conf";
const OLD1 = {"station-hears": false, "log-listens": true, "file-compiles": true, "program-is-from-the-file": true, "file-turns-four-bytes": false, "file-turns-the-port": false};
const OK1 = but(OLD1, "station-hears", "file-turns-the-port");
const OLD2 = {"desk-gets-an-answer": false, "server-has-its-address": true, "file-compiles": true, "program-is-from-the-file": true, "old-program-runs": false, "listens-for-itself-only": false, "listens-elsewhere": false, "listens-at-the-port": false, "file-has-the-old-address": true};
const OK2 = but(OLD2, "desk-gets-an-answer", "listens-at-the-port", "file-has-the-old-address");
const OLD3 = {"till-is-ready": false, "server-is-as-it-was": true, "file-has-three-lines": true, "others-are-right": true, "line-is-unchanged": true};
const OK3 = but(OLD3, "till-is-ready", "line-is-unchanged");
const OLD4 = {"answers-are-right": true, "answers-come-at-once": false, "file-compiles": true, "program-is-from-the-file": true, "old-program-runs": false, "file-sets-the-option": false};
const OK4 = but(OLD4, "answers-come-at-once"), OPT4 = but(OK4, "file-sets-the-option");
const OLD5 = {"server-answers": false, "server-stays": false, "client-connects": false, "client-sends-a-line": false, "client-prints-the-answer": false, "server-is-begun": false, "server-file-compiles": true, "server-program-is-from-the-file": false, "old-program-runs": false,
  "server-listens": false, "server-listens-for-the-pc": false, "server-calls-listen": false, "server-listens-elsewhere": false, "client-is-begun": false, "client-file-compiles": true, "client-program-is-from-the-file": false};
const SERVED = but(OLD5, "server-answers", "server-stays", "server-is-begun", "server-program-is-from-the-file", "server-listens", "server-listens-for-the-pc", "server-calls-listen"), WRITTEN = but(SERVED, "client-is-begun", "client-program-is-from-the-file");
const OK5 = but(WRITTEN, "client-connects", "client-sends-a-line", "client-prints-the-answer");
const option = (value, where) => on("server", `sed -i "/${where}/a int on = ${value}; setsockopt(${where === "accept" ? "c" : "s"}, IPPROTO_TCP, TCP_NODELAY, \\&on, sizeof on);" ${B}`, NONE);
const restart = [tcc("server", "books"), stop("server", "books"), wait(1.5)];
const program = lines => `#include <stdio.h>\n#include <unistd.h>\n#include <arpa/inet.h>\nint main(void)\n{\n  int s = socket(AF_INET, SOCK_STREAM, 0);\n  struct sockaddr_in a = {0};\n  a.sin_family = AF_INET;\n  a.sin_port = htons(6001);\n${lines}\n  return 0;\n}\n`;
const LOOP = 'for (;;) { int c = accept(s, NULL, NULL); char t[100]; read(c, t, sizeof t); write(c, "It is me.\\n", 10); close(c); }';
const server = (address = "0.0.0.0", loop = LOOP) => program(`  a.sin_addr.s_addr = inet_addr("${address}");\n  if (bind(s, (struct sockaddr *)&a, sizeof a) < 0) { perror("bind"); return 1; }\n  listen(s, 5);\n  ${loop}`);
const client = (address, talk) => program(`  a.sin_addr.s_addr = inet_addr("${address}");\n  if (connect(s, (struct sockaddr *)&a, sizeof a) < 0) { perror("connect"); return 1; }\n  char t[100]; int n = 0;\n  ${talk}`);
const TALK = 'write(s, "Who is there?\\n", 14); n = read(s, t, sizeof t); write(1, t, n);';
const answer = text => [write("server", "/srv/answer.c", text), tcc("server", "answer"), ["on server 'pkill answer'; sleep 1.5", NONE]], ask = text => [write("pc", "/srv/ask.c", text), tcc("pc", "ask")];

export const sections = {
  "26.1": [
    up("c-first-sender"), on("pc", "/srv/order", exactly("sendto gave back 5")), sed("pc", 5001, 5002, "/srv/order.c"), tcc("pc", "order"), on("pc", "/srv/order", exactly("sendto gave back 5")), wait(1), on("cafe", "cat /srv/bar.txt", /^[\d:]{8} 10\.0\.1\.10: soup$/),
    // The answer of the cafe comes after sendto has come back.
    sed("pc", 5002, 5001, "/srv/order.c"), tcc("pc", "order"), ["(sleep 1; on pc /srv/order) & on cafe timeout 15 tcpdump -n -c 2 udp or icmp", /10\.0\.1\.80\.5001: UDP, length 5\n[^\n]*ICMP 10\.0\.1\.80 udp port 5001 unreachable/],
  ],
  "26.1-fix": [
    up("c-turned-port", "without-htons"), checks(OLD1), on("station", "tcpdump -n -c 2 udp", /10\.7\.1\.80\.28951: UDP, length 11\n/), on("station", "ss -lunp", listens("0.0.0.0:6001", "log")),
    ...everywhere(["sensor", "station"], ["/srv/order", "sed -i s/5001/5002/ /srv/order.c", "tcc -o /srv/order /srv/order.c", "cat /srv/bar.txt"]), tcc("sensor", "report"), checks(OLD1),
    sed("sensor", "= 6001", "= htons(6001)", R), checks(but(OLD1, "program-is-from-the-file", "file-turns-the-port")), tcc("sensor", "report"), checks(OK1), on("station", "cat /srv/log.txt", /^(?:[\d:]{8} 10\.7\.1\.10: 21 degrees\n?)+$/),
  ],
  "26.1-more": [
    // htonl, a missing semicolon, another port, and the two other right ones.
    up("c-turned-port", "without-htons"), sed("sensor", "= 6001", "= htonl(6001)", R), tcc("sensor", "report"), checks(but(OLD1, "file-turns-four-bytes")), sed("sensor", "htonl(6001);", "htons(6001)", R), tcc("sensor", "report", /report\.c:\d+: error: /),
    checks(but(OLD1, "file-compiles", "program-is-from-the-file", "file-turns-the-port")), sed("sensor", "htons(6001)", "htons(6002);", R), tcc("sensor", "report"), checks(but(OLD1, "file-turns-the-port")),
    sed("sensor", "htons(6002)", "ntohs(6001)", R), tcc("sensor", "report"), checks(OK1), sed("sensor", "ntohs(6001)", "28951", R), tcc("sensor", "report"), checks(but(OLD1, "station-hears")),
  ],
  "26.2": [
    up("c-one-client"), on("till", "cat /srv/answer.txt", exactly("It comes.")), on("pc", "echo soup | nc -v -N 10.0.1.80 5001", REFUSED("10.0.1.80", 5001)), on("pc", "echo tea | nc -N 10.0.1.80 5002", exactly("Tea is ready.")), on("pc", "echo tea | nc -N 10.0.1.80 5002", exactly("Tea is ready.")),
    on("cafe", "ss -ltnp", listens("0.0.0.0:5002", "bar")), on("cafe", "ss -ltnp | grep -c LISTEN", /^1$/), on("cafe", "cat -n /srv/bar.c", /\n +\d+\t  for \(;;\) \{\n/), on("pc", "echo soup | nc -v -N 10.0.1.80 5001", REFUSED("10.0.1.80", 5001)),
  ],
  "26.2-fix": [
    up("c-old-address", "address-of-before"), checks(OLD2), on("server", "/srv/tickets", exactly("bind: Cannot assign requested address")), on("desk", "echo hello | nc -v -N 10.7.1.80 6001", REFUSED("10.7.1.80", 6001)),
    ...everywhere(["server", "desk"], ["sh -c \"echo soup | nc -v -N 10.0.1.80 5001\"", "sh -c \"echo tea | nc -N 10.0.1.80 5002\"", "ss -ltnp", "cat -n /srv/bar.c"]), tcc("server", "tickets"), checks(OLD2),
    sed("server", "10.7.1.8", "10.7.1.80", T), checks(but(OLD2, "program-is-from-the-file", "file-has-the-old-address")), tcc("server", "tickets"), checks(OK2), on("desk", "echo hello | nc -v -N 10.7.1.80 6001", exactly(`${OPENED("10.7.1.80", 6001)}\n12 tickets left.`)), on("server", "/srv/tickets", exactly("bind: Address already in use")),
  ],
  "26.2-more": [
    // 127.0.0.1, then 0.0.0.0 with the old program still there, another port, and the server's address changed in place of the program.
    up("c-old-address", "address-of-before"), sed("server", "10.7.1.8", "127.0.0.1", T), tcc("server", "tickets"), wait(1.5), checks(but(OLD2, "listens-for-itself-only", "listens-at-the-port", "file-has-the-old-address")), sed("server", "127.0.0.1", "0.0.0.0", T), tcc("server", "tickets"),
    checks(but(OLD2, "listens-for-itself-only", "listens-at-the-port", "file-has-the-old-address", "old-program-runs")), stop("server", "tickets"), checks(OK2), sed("server", 6001, 6002, T), tcc("server", "tickets"), stop("server", "tickets"), wait(1.5), checks(but(OLD2, "listens-elsewhere", "file-has-the-old-address")),
    // An address with a slip in it: the program listens at 255.255.255.255. And another answer.
    up("c-old-address", "address-of-before"), sed("server", "10.7.1.8", "10.7.1.800", T), tcc("server", "tickets"), wait(1.5), checks(but(OLD2, "listens-at-the-port", "file-has-the-old-address")),
    sed("server", "10.7.1.800", "0.0.0.0", T), sed("server", "tickets left", "seats free", T), tcc("server", "tickets"), stop("server", "tickets"), wait(1.5), checks(but(OLD2, "listens-at-the-port", "file-has-the-old-address")),
    up("c-old-address", "address-of-before"), on("server", "ip addr add 10.7.1.8/24 dev eth0", NONE), wait(1.5), checks(but(OLD2, "server-has-its-address", "listens-at-the-port")),
  ],
  "26.3": [
    up("c-closed-kitchen"), on("pc", "strace -e trace=network /srv/order", trace(SOCKET, connect("10.0.1.80", 5001, REFUSAL), "No order today.", "+++ exited with 1 +++")),
    on("pc", "strace -e trace=network /srv/tea", trace(SOCKET, connect("10.0.1.80", 5002, 0), 'send(3, "tea\\n", 4, 0) = 4', 'recv(3, "Tea is ready.\\n", 100, 0) = 14', "Tea is ready.", "+++ exited with 0 +++")),
    on("pc", "cat -n /srv/tea.c", /\n +\d+\t {2}if \(connect\(s,\n/),
  ],
  "26.3-fix": [
    up("c-lost-source", "wrong-port"), checks(OLD3), on("till", "/srv/till", exactly("Sorry.")),
    on("till", "strace -e trace=network /srv/till", trace(SOCKET, connect("10.7.1.80", 6001, 0), 'send(4, "hello\\n", 6, 0) = 6', 'recv(4, "prices: ready\\n", 99, 0) = 14', SOCKET, connect("10.7.1.80", 6012, REFUSAL), SOCKET, connect("10.7.1.80", 6003, 0), 'send(4, "hello\\n", 6, 0) = 6', 'recv(4, "cards: ready\\n", 99, 0) = 13', "Sorry.", "+++ exited with 1 +++")),
    ...[["6001", "prices"], ["6002", "stock"], ["6003", "cards"]].map(([port, name]) => on("server", "ss -ltnp", listens(`0.0.0.0:${port}`, name))), on("till", `cat ${TILL}`, exactly("prices=6001\nstock=6012\ncards=6003")),
    ...everywhere(["till", "server"], ["strace -e trace=network /srv/order", "strace -e trace=network /srv/tea", "cat -n /srv/tea.c"]), checks(OLD3),
    sed("till", 6012, 6002, TILL), checks(OK3), on("till", "/srv/till", exactly("The till is ready.")),
  ],
  "26.3-more": [
    // Another wrong port, the port of prices, a line that was right, a line lost, and a program of the server stopped.
    up("c-lost-source", "wrong-port"), sed("till", 6012, 6021, TILL), checks(but(OLD3, "line-is-unchanged")), sed("till", 6021, 6001, TILL), checks(but(OLD3, "line-is-unchanged")), sed("till", 6003, 6002, TILL), checks(but(OLD3, "line-is-unchanged", "others-are-right")),
    on("till", `echo stock=6002 > ${TILL}`, NONE), checks(but(OLD3, "line-is-unchanged", "others-are-right", "file-has-three-lines")), up("c-lost-source", "wrong-port"), stop("server", "cards"), checks(but(OLD3, "server-is-as-it-was")),
  ],
  "26.4": [
    up("c-two-pieces"), on("pc", "/srv/pieces", took("50 orders", "(?:1[5-9]|[2-9]\\d|\\d{3})\\d\\d")), on("pc", "/srv/whole", took("50 orders", "\\d{2,3}")),
    on("cafe", "tcpdump -n -r /srv/orders.pcap", /seq 1:6, ack 1[^]*seq 8:13, ack 4[^\n]*length 5\n[^\n]*\[\.\], ack 13[^\n]*\n[^\n]*seq 13:15, ack 4[^\n]*length 2\n/),
    // The wait before the acknowledgement of the first piece of the second order, in ms.
    ["on cafe tcpdump -n -tt -r /srv/orders.pcap 2>/dev/null | awk '/seq 8:13/ {t = $1} /ack 13,/ && t {d = ($1 - t) * 1000; print (d > 30 && d < 90) ? \"about 40\" : \"other: \" d; exit}'", "about 40"], on("pc", "ping -c 1 10.0.1.80", "1 received"),
  ],
  "26.4-fix": [
    up("c-slow-books", "two-pieces"), checks(OLD4), on("scanner", "/srv/scan", took("30 books", "\\d{4,}")), on("server", "tcpdump -n -c 14 tcp", /10\.7\.1\.80\.6001 > 10\.7\.1\.10\.\d+: Flags \[P\.\][^\n]*length 6\n/),
    ...everywhere(["scanner", "server"], ["/srv/whole", "/srv/pieces", "tcpdump -n -r /srv/orders.pcap"]), ...restart, checks(OLD4),
    option(1, "accept"), checks(but(OLD4, "program-is-from-the-file", "file-sets-the-option")), tcc("server", "books"), checks(but(OLD4, "old-program-runs", "file-sets-the-option")), stop("server", "books"), checks(OPT4), on("scanner", "/srv/scan", took("30 books", "\\d{2,3}")),
  ],
  "26.4-more": [
    // The option with a 0; one write in place of two; the option on the listening socket; an answer that has changed.
    up("c-slow-books", "two-pieces"), option(0, "accept"), ...restart, checks(but(OLD4, "file-sets-the-option")),
    up("c-slow-books", "two-pieces"), on("server", `sed -i -e "/Shelf /d" -e "s/\\"12.n\\", 3/\\"Shelf 12\\\\\\\\n\\", 9/" ${B}`, NONE), on("server", `grep -c "Shelf 12.n., 9" ${B}`, /^1$/), ...restart, checks(OK4),
    up("c-slow-books", "two-pieces"), option(1, "listen"), ...restart, checks(OPT4), sed("server", "Shelf ", "Table ", B), ...restart, checks(but(OPT4, "answers-are-right", "answers-come-at-once")),
    // One write with a byte too few or too many: the scanner waits for a whole line, and gives up.
    ...[8, 10].flatMap(n => [up("c-slow-books", "two-pieces"), on("server", `sed -i -e "/Shelf /d" -e "s/\\"12.n\\", 3/\\"Shelf 12\\\\\\\\n\\", ${n}/" ${B}`, NONE), ...restart, checks(but(OLD4, "answers-are-right")), on("scanner", "/srv/scan", exactly("No whole line came back."))]),
  ],
  "26-task": [
    up("c-one-line", "nothing-written"), checks(OLD5), ...everywhere(["pc", "server"], ["ss -ltnp"]), tcc("server", "answer"), tcc("pc", "ask"), checks(but(OLD5, "server-program-is-from-the-file", "client-program-is-from-the-file")),
    ...answer(server()), checks(but(SERVED, "client-program-is-from-the-file")), on("pc", "echo hello | nc -v -N 10.7.1.80 6001", exactly(`${OPENED("10.7.1.80", 6001)}\nIt is me.`)), ...ask(client("10.7.1.80", TALK)), checks(OK5), on("pc", "/srv/ask", exactly("It is me.")),
  ],
  "26-task-server": [
    // The server listens for itself only; serves one client; answers nothing; and does not listen at all.
    up("c-one-line", "nothing-written"), ...answer(server("127.0.0.1")), checks(but(SERVED, "server-answers", "server-stays", "server-listens-for-the-pc")), ...answer(server("0.0.0.0", LOOP.replace("for (;;) ", ""))), checks(but(SERVED, "server-stays")),
    ...answer(server("0.0.0.0", LOOP.replace(/write\(.*?\); /, ""))), checks(but(SERVED, "server-answers", "server-stays")), ...answer(server().replace("listen(s, 5);", "").replace(LOOP, "accept(s, NULL, NULL);")), checks(but(SERVED, "server-answers", "server-stays", "server-listens", "server-listens-for-the-pc", "server-calls-listen")),
    // It never closes; it listens at another port; and it has a slip in its address.
    ...answer(server("0.0.0.0", LOOP.replace(" close(c);", ""))), checks(but(SERVED, "server-stays")), ...answer(server().replace("htons(6001)", "6001")), checks(but(SERVED, "server-answers", "server-stays", "server-listens", "server-listens-for-the-pc", "server-listens-elsewhere")),
    ...answer(server("10.7.1.800")), checks(but(SERVED, "server-answers", "server-stays", "server-listens-for-the-pc")),
  ],
  "26-task-lines": [
    // Any line will do: the client's own line back, a line that is another one each time, and a zero byte behind the line.
    up("c-one-line", "nothing-written"), ...answer(server("0.0.0.0", LOOP.replace("read(c, t, sizeof t); write(c, \"It is me.\\n\", 10)", "int n = read(c, t, sizeof t); write(c, t, n)"))), ...ask(client("10.7.1.80", TALK)), checks(OK5), on("pc", "/srv/ask", exactly("Who is there?")),
    ...answer(server("0.0.0.0", LOOP.replace("for (;;) {", "int k = 0; for (;;) { k++;").replace('write(c, "It is me.\\n", 10)', 'dprintf(c, "You are number %d.\\n", k)'))), checks(OK5), on("pc", "/srv/ask", /^You are number \d+\.$/),
    ...ask(client("10.7.1.80", 'write(s, "Hello\\n", 6); char c; while (read(s, &c, 1) > 0) write(1, &c, 1);')), checks(OK5),
    ...answer(server().replace("10);", "11);")), ...ask(client("10.7.1.80", TALK.replace("14)", "15)"))), checks(OK5),
  ],
  "26-task-client": [
    // The client goes elsewhere; sends no end of line; does not print; and the server's own address in bind.
    up("c-one-line", "nothing-written"), ...answer(server("10.7.1.80")), ...ask(client("10.7.1.8", TALK)), checks(WRITTEN), ...ask(client("10.7.1.80", TALK.replace('?\\n", 14', '?", 13'))), checks(but(OK5, "client-sends-a-line")),
    ...ask(client("10.7.1.80", TALK.replace("write(1, t, n);", ""))), checks(but(OK5, "client-prints-the-answer")), ...ask(client("10.7.1.80", TALK.replaceAll("write(s, ", "send(s, ").replace("14)", "14, 0)").replace("write(1, t, n);", 'printf("%.*s", n, t);'))), checks(OK5),
  ],
};
