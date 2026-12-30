// The commands that chapter 14 (docs/chapters/tcp-loss.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the network must still be broken (issue #20).
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const but = (state, ...names) => ({...state, ...Object.fromEntries(names.map(n => [n, !state[n]]))});   // the same, with these the other way round
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 6 ${c}'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/, on = (host, command, want) => [`on ${host} ${command}`, want], wait = seconds => [`sleep ${seconds}`, NONE];
const exactly = text => new RegExp(`^${esc(text)}$`);
const write = (host, word, file) => on(host, `'echo ${word} > ${file}'`, NONE);
// ping with 200 requests. Its loss is between the two numbers: chance leaves them less than once in a thousand runs.
const PING = "ping -q -c 200 -i 0.02";
const loses = (host, address, low, high) => [`on ${host} ${PING} ${address} | awk '/packet loss/ {for (i = 1; i <= NF; i++) if ($i ~ /%/) l = $i + 0; print $1 " sent, " (l >= ${low} && l <= ${high} ? "as said: " : "too far off: ") l}'`, "200 sent, as said"];
// Lines of tcpdump one after the other, with the time, a sender's own port (PORT) and long numbers (N) left open.
const lines = (...l) => new RegExp(l.map(x => esc(x).replace(/PORT|N(?=[, ]|$)/g, "\\d+")).join("\\n *[\\d:.]+ "));
const talk = (a, b) => ({there: rest => `IP ${a}.PORT > ${b}: Flags ${rest}`, back: rest => `IP ${b} > ${a}.PORT: Flags ${rest}`});
const report = talk("10.0.1.10", "10.0.2.80.5001"), hello = talk("10.0.1.10", "10.0.1.80.5001"), hut = talk("10.7.1.10", "10.7.1.80.6001");
const open = (c, win = 64240, mss = 1460) => [c.there("[S], seq N, win 64240, options [mss 1460], length 0"), c.back(`[S.], seq N, ack N, win ${win}, options [mss ${mss}], length 0`), c.there("[.], ack 1, win 64240, length 0")];
const piece = n => report.there(`[P.], seq ${100 * n - 99}:${100 * n + 1}, ack 1, win 64240, length 100`), still = report.back("[.], ack 101, win 65400, length 0"), all = report.back("[.], ack 601, win 64900, length 0");
// Which waits, in seconds, stand between the packets with text in a recording: [least, most] for each.
const waits = (host, file, want, first = "") => [`on ${host} tcpdump -n -ttttt ${first} -r ${file} 2>/dev/null | awk '/P\\./ {split($1, t, ":"); s = t[2] * 60 + t[3]; if (n++) {w = s - last; print "wait", w; if (w >= low[n - 1] && w <= high[n - 1]) ok++}; last = s} BEGIN {split("${want.map(w => w[0]).join(" ")}", low, " "); split("${want.map(w => w[1]).join(" ")}", high, " ")} END {print ok " as said"}'`, `${want.length} as said`];
const WAITS = [[0.2, 0.25], [0.4, 0.46], [0.8, 0.9], [1.6, 1.8]];
const again = (shop, count) => [`on server tcpdump -n -r /srv/prices.pcap host 10.7.1.${shop} 2>/dev/null | grep '80\\.[0-9]* > .*seq [0-9]*:' | sed 's/.*\\(seq [0-9:]*\\).*/\\1/' | sort | uniq -c | awk '{n++; a += $1 - 1} END {print n " prices, " a " sent again"}'`, exactly(`5 prices, ${count} sent again`)];
const NEW = "/etc/prices/new-cable", RADIO = "/etc/hut/radio-on";

const OLD1 = {"nothing-gets-lost": false, "r2-is-clean": false, "test-line-still-loses": true, "r1-is-clean": true}, OK1 = but(OLD1, "nothing-gets-lost", "r2-is-clean");
const OLD2 = {"bad-cable-is-new": false, "file-says-south": false, "file-says-east": false, "file-says-north": false}, OK2 = but(OLD2, "bad-cable-is-new", "file-says-south");
const OLD3 = {"message-arrives": false, "file-has-a-number": false, "too-early": false, "too-late": false}, OK3 = but(OLD3, "message-arrives", "file-has-a-number");
const EARLY = but(OLD3, "file-has-a-number", "too-early"), LATE = but(OLD3, "file-has-a-number", "too-late");
const OLD4 = {"office-uses-line-c": false, "office-has-the-server": true, "office-uses-line-a": true, "office-uses-line-b": false}, OK4 = but(OLD4, "office-uses-line-c", "office-uses-line-a");
const DEL = "tc qdisc del dev eth0 root", TEN = "tc qdisc replace dev eth0 root netem loss 10%", NOTHING = "Error: Cannot delete qdisc with handle of zero.";
const netem = (dev, loss) => new RegExp(`qdisc netem \\d+: ${dev ? `dev ${dev} ` : ""}root refcnt 2 limit 1000 loss ${loss}%`);

export const sections = {
  "14.1": [
    ["stty cols 80", NONE], up("loss-both-ends", "both-lose-half"), loses("pc", "10.0.1.80", 63, 87), loses("pc", "10.0.1.80", 63, 87), on("pc", `${PING} 10.0.1.80`, /200 packets transmitted, \d+ received, [\d.]+% packet loss, time \d+ms\nrtt/),
    on("pc", "tc qdisc show dev eth0", netem("", 50)), on("pc", "tc qdisc show", /qdisc noqueue 0: dev lo root refcnt 2/), on("pc", "ip neigh", / PERMANENT$/),
    on("server", DEL, NONE), on("server", DEL, NOTHING), loses("pc", "10.0.1.80", 38, 62), on("pc", TEN, NONE), loses("pc", "10.0.1.80", 3, 19), on("pc", "ping -q -c 5 -i 0.02 10.0.1.80", "5 packets transmitted"),
  ],
  "14.1-fix": [
    up("loss-on-the-way", "forgotten-test"), checks(OLD1), loses("pc", "10.7.1.1", 0, 0), loses("pc", "10.7.2.2", 14, 36), loses("pc", "10.7.3.80", 14, 36), on("r1", "tc qdisc show", netem("eth2", 40)), on("r2", "tc qdisc show", netem("eth1", 25)),
    on("r2", "tc qdisc del dev eth1 root", NONE), checks(OK1), loses("pc", "10.7.3.80", 0, 0),
  ],
  "14.1-more": [
    // The commands of the example everywhere; the setting for the test bench taken away; r1 made to lose packets; a loss of 0; a loss that is left on the pc.
    up("loss-on-the-way", "forgotten-test"), ...everywhere(["pc", "server", "r1", "r2"], [DEL, `${PING} 10.0.1.80`]), checks(OLD1), on("r1", "tc qdisc del dev eth2 root", NONE), checks(but(OLD1, "test-line-still-loses")),
    up("loss-on-the-way", "forgotten-test"), on("r1", "tc qdisc replace dev eth1 root netem loss 40%", NONE), checks(but(OLD1, "r1-is-clean")), on("r1", "tc qdisc del dev eth1 root", NONE), on("r2", "tc qdisc replace dev eth1 root netem loss 0%", NONE), checks(OK1),
    on("pc", TEN, NONE), checks(but(OK1, "nothing-gets-lost")),
  ],
  "14.2": [
    ["stty cols 80", NONE], up("loss-one-of-six"), on("pc", "tcpdump -n -r /srv/pc.pcap", lines(...open(report, 65500, 100), ...[1, 2, 3, 4, 5, 6].map(piece), still, still, still, still, piece(2), still, all)),
    on("station", "tcpdump -n -r /srv/station.pcap", lines(...open(report, 65500, 100), piece(1))), on("station", "tcpdump -n -r /srv/station.pcap", /^(?!.*seq 101:201.*seq 101:201).*seq 501:601.*seq 101:201,.*ack 601/s),
    on("station", "cat /srv/log.txt", exactly([1, 2, 3, 4, 5, 6].flatMap(p => [1, 2, 3, 4].map(l => `packet ${p}, line ${l} of 4...`)).join("\n"))), on("pc", "ss -tan", /ESTAB +0 +0 /),
  ],
  "14.2-again": [
    // The network built four times more: the pc always sends the one packet again, after three repeats, and before 0.2 seconds have gone.
    ...[1, 2, 3, 4].flatMap(() => [up("loss-one-of-six"), on("pc", "tcpdump -n -ttttt -r /srv/pc.pcap", lines(...[1, 2, 3, 4, 5, 6].map(piece), still, still, still, still, piece(2))), waits("pc", "/srv/pc.pcap", [[0, 0.1], [0, 0.1], [0, 0.1], [0, 0.1], [0, 0.1], [0, 0.22]])]),
  ],
  "14.2-fix": [
    up("loss-three-cables", "bad-cable"), checks(OLD2), again(20, 0), again(30, 1), again(40, 3), on("server", "tcpdump -n -r /srv/prices.pcap host 10.7.1.40", /(seq 1:12,)[^]*\1[^]*(seq 22:32,)[^]*\2[^]*(seq 32:43,)[^]*\3/), on("server", "ping -c 1 -W 1 10.7.1.40", "0 received"),
    ...everywhere(["server", "south"], ["tcpdump -n -r /srv/pc.pcap", "tcpdump -n -r /srv/station.pcap", "cat /srv/log.txt"]), checks(OLD2), write("server", "south", NEW), checks(OK2), again(40, 0), again(30, 1),
  ],
  "14.2-more": [
    // The two other names, a word that is none, then capitals; the address of the shop.
    up("loss-three-cables", "bad-cable"), write("server", "north", NEW), checks(but(OLD2, "file-says-north")), write("server", "west", NEW), checks(OLD2), write("server", "east", NEW), checks(but(OLD2, "file-says-east")), write("server", "South", NEW), checks(OK2),
  ],
  "14.3": [
    ["stty cols 80", NONE], up("loss-cable-out"), on("pc", "tcpdump -n -ttttt -c 8 -r /srv/pc.pcap", lines(...open(hello), ...Array(5).fill(hello.there("[P.], seq 1:7, ack 1, win 64240, length 6")))), waits("pc", "/srv/pc.pcap", WAITS, "-c 8"),
    on("pc", "ss -tno", /ESTAB +0 +6 +10\.0\.1\.10:\d+ +10\.0\.1\.80:5001 +timer:\(on,[\d.]+(?:ms|sec),[45]\)/), wait(12), waits("pc", "/srv/pc.pcap", [...WAITS, [3.2, 3.6], [6.4, 7.1]]), on("pc", "ss -tno", /timer:\(on,[\d.]+(?:ms|sec),6\)/), on("station", "cat /srv/log.txt", NONE),
    // The two other forms of the clock: less than a second, and ten seconds or more.
    [`on pc 'for i in $(seq 60); do ss -tno; sleep 0.3; done' | grep -o 'timer:(on,[0-9]*[ms][sec]*,' | sed 's/[0-9][0-9]*/N/' | sort -u`, "timer:(on,Nms,\ntimer:(on,Nsec,"],
  ],
  "14.3-fix": [
    up("loss-radio-hour", "radio-off"), checks(OLD3), waits("hut", "/srv/hut.pcap", WAITS), on("hut", "tcpdump -n -ttttt -r /srv/hut.pcap", /^(?!(?:[^]*\[P\.\]){6})(?:[^]*\[P\.\]){5}/), ...everywhere(["hut", "valley"], ["tcpdump -n -ttttt -c 8 -r /srv/pc.pcap", "ss -tno"]), checks(OLD3),
    write("hut", 6, RADIO), checks(OK3), on("hut", "tcpdump -n -ttttt -r /srv/last.pcap", /\n 00:00:06\.[4-9]\d+ IP [^\n]*seq 1:14, [^\n]*\n 00:00:06\.\d+ IP 10\.7\.1\.80\.6001 > [^\n]*ack 14,/), on("valley", "cat /srv/log.txt", exactly("All is well.")),
  ],
  "14.3-more": [
    // Too early, too late, and what a learner may write in place of a whole number.
    up("loss-radio-hour", "radio-off"), write("hut", 5, RADIO), checks(EARLY), write("hut", 7, RADIO), checks(LATE), write("hut", "6.5", RADIO), checks(OK3), write("hut", "six", RADIO), checks(OLD3),
  ],
  "14.3-early": [
    // A number that would catch a try of the recording does nothing. 10 is between two tries, and 60 is too much.
    up("loss-radio-hour", "radio-off"), write("hut", 0, RADIO), checks(EARLY), write("hut", 1, RADIO), checks(EARLY), write("hut", 3, RADIO), checks(EARLY), write("hut", 4, RADIO), checks(EARLY), write("hut", 10, RADIO), checks(LATE), write("hut", 60, RADIO), checks(but(OLD3, "too-late")),
  ],
  "14.3-again": [
    // The same answer four times more, one after the other, so that the time of the next try is not luck.
    ...[1, 2, 3, 4].flatMap(() => [up("loss-radio-hour", "radio-off"), write("hut", 6, RADIO), checks(OK3)]),
  ],
  "14.3-slow": [
    // A slow computer: the handshake takes 40 ms more, so the next try comes at about 7.5 (issue #97). 6 is right all the same.
    up("loss-radio-hour", "radio-off"), on("valley", "tc qdisc replace dev eth0 root netem delay 40ms", NONE), write("hut", 6, RADIO), checks(OK3), on("hut", "tcpdump -n -ttttt -r /srv/last.pcap", /\n 00:00:0[78]\.\d+ IP [^\n]*seq 1:14, [^\n]*\n 00:00:0[78]\.\d+ IP 10\.7\.1\.80\.6001 > [^\n]*ack 14,/),
    write("hut", 5, RADIO), checks(EARLY), write("hut", 8, RADIO), checks(LATE),
    // The recording was slow too: 7 is what it leads to, and both numbers are right.
    on("hut", `'sh /run/send.sh "" 4.8; mv /run/new.pcap /srv/hut.pcap; sh /run/look.sh; cat /run/next' 2>/dev/null`, exactly("7")), write("hut", 7, RADIO), checks(OK3), write("hut", 6, RADIO), checks(OK3), write("hut", 5, RADIO), checks(EARLY), write("hut", 9, RADIO), checks(LATE),
  ],
  "14.task": [
    up("loss-three-lines", "each-loses"), checks(OLD4), loses("r1", "10.7.2.2", 17, 43), loses("r1", "10.7.3.2", 4, 22), loses("r1", "10.7.4.2", 0, 7), loses("pc", "10.7.8.80", 17, 43), on("r1", "ip route", /^default via 10\.7\.2\.2 dev eth1/),
    ...everywhere(["r1", "pc"], ["tcpdump -n -ttttt -c 8 -r /srv/pc.pcap", "tc qdisc show"]), checks(OLD4), on("r1", "ip route replace default via 10.7.3.2", NONE), checks(but(OLD4, "office-uses-line-a", "office-uses-line-b")), on("r1", "ip route replace default via 10.7.4.2", NONE), checks(OK4), loses("pc", "10.7.8.80", 0, 7),
    on("r1", "sysctl net.ipv4.tcp_retries2", exactly("net.ipv4.tcp_retries2 = 15")),
  ],
  "14.task-more": [
    // A route for the server's network alone; no default route; one over the pc; the right route, and the way to the pc broken.
    up("loss-three-lines", "each-loses"), on("r1", "ip route add 10.7.8.0/24 via 10.7.4.2", NONE), checks(OK4), on("r1", "ip route del 10.7.8.0/24", NONE), on("r1", "ip route del default", NONE), checks(but(OLD4, "office-uses-line-a", "office-has-the-server")),
    on("r1", "ip route replace default via 10.7.1.10", NONE), checks(but(OLD4, "office-uses-line-a", "office-has-the-server")), on("r1", "ip route replace default via 10.7.4.2", NONE), on("r1", "nft flush ruleset", NONE), checks(but(OK4, "office-has-the-server")), ["free -m", /Mem:/],
  ],
};
