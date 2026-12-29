// The commands that chapter 18 (docs/chapters/bgp-sessions.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the network must still be broken (issue #20).
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const all = (names, result = true) => Object.fromEntries(names.map(n => [n, result]));
const but = (state, ...names) => ({...state, ...Object.fromEntries(names.map(n => [n, !state[n]]))});   // the same, with these the other way round
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 4 ${c}'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/;
const on = (host, command, want, stop) => [`on ${host} ${command}`, want, stop];
const wait = seconds => [`sleep ${seconds}`, NONE];
// Lines of an output, without what follows the end of a line. TIME and MS stand for numbers that change.
const lines = (...l) => new RegExp("^" + l.map(x => esc(x).replace(/TIME/g, "\\d\\d:\\d\\d:\\d\\d\\.\\d+").replace(/MS/g, "[\\d.]+ ms")).join(" *\\n") + " *$");
const FILE = "/etc/bird/bgp.conf", READY = "BIRD 2.0.12 ready.", READING = "Reading configuration from /etc/bird/bird.conf";
const change = (host, from, to) => on(host, `sed -i s/${from}/${to}/ ${FILE}`, NONE);
// A new number or address ends the session and starts it again; a change of what is announced does not.
const restart = host => on(host, "birdc configure", lines(READY, READING, "Reconfiguration in progress")), configure = host => on(host, "birdc configure", lines(READY, READING, "Reconfigured"));
const start = host => on(host, "bird", NONE), stop = host => on(host, "pkill bird", NONE);
const row = (name, proto, table, state, info = "") => `${name.padEnd(10)} ${proto.padEnd(10)} ${table.padEnd(10)} ${state.padEnd(6)} TIME  ${info}`.trimEnd();
const protocols = (host, name, state, info) => on(host, "birdc show protocols", lines(READY, "Name       Proto      Table      State  Since         Info",
  row("device1", "Device", "---", "up"), row("direct1", "Direct", "---", "up"), row("kernel1", "Kernel", "master4", "up"), row(name, "BGP", "---", state, info)));
const says = (word, message) => message ? `${word.padEnd(13)} ${message}` : word;
const session = (host, name) => protocols(host, name, "up", "Established");
const down = (host, name, ...info) => protocols(host, name, "start", says(...info));
// A state that moves between two words: the message stays.
const message = (host, name, states, text) => on(host, "birdc show protocols", new RegExp(`\\n${name} +BGP +--- +start +[\\d:.]+ +(${states}) +(${text}) *$`));
const HUNG_UP = "Socket: Connection closed|Socket: Connection reset by peer";
const file = (host, ...l) => on(host, `cat ${FILE}`, lines(...l));
const conf = (own, address, as, policy) => [`local as ${own};`, `neighbor ${address} as ${as};`, ...(policy ? [`ipv4 { import all; export ${policy}; };`] : [])];
const ping = (host, address, want) => on(host, `ping -c 1 ${address}`, want);
const reply = (address, ttl) => `64 bytes from ${address}: icmp_seq=1 ttl=${ttl} time=`;
const silent = (host, address) => on(host, `ping -c 3 -W 1 ${address}`, new RegExp(`^PING ${esc(address)} \\(${esc(address)}\\) 56\\(84\\) bytes of data\\.\\n\\n--- ${esc(address)} ping statistics ---\\n3 packets transmitted, 0 received, 100% packet loss, time \\d+ms$`));
const own = (net, eth, address) => `${net} dev eth${eth} proto kernel scope link src ${address}`, known = (net, via) => `${net} via ${via} dev eth1 proto bird metric 32`;
const routes = (host, ...l) => on(host, "ip route", lines(...l));
const sent = (host, peer, net) => on(host, `birdc show route export ${peer}`, net ? lines(READY, "Table master4:", `${net.padEnd(20)} unicast [direct1 TIME] * (240)`, "\tdev eth0") : lines(READY));
const got = (host, peer, net, as, via) => on(host, `birdc show route protocol ${peer}`, net ? lines(READY, "Table master4:", `${net.padEnd(20)} unicast [${peer} TIME] * (100) [AS${as}i]`, `\tvia ${via} on eth1`) : lines(READY));
const RIGHT = ["nobody-typed-a-route-on-r1", "nobody-typed-a-route-on-r2"], RUN = ["r1-runs-bird", "r2-runs-bird"];

const OLD1 = {...all(["session-is-up", "pc-reaches-server"], false), ...all(["r1-keeps-its-file", "r2-keeps-its-number", ...RIGHT]), "r2-names-r1": false, ...all(RUN)}, OK1 = all(Object.keys(OLD1));
const OLD2 = {...all(["session-is-up", "pc-reaches-server", "r1-names-r2"], false), ...all(["r1-keeps-its-number", "r2-keeps-its-address", "r2-keeps-its-file", ...RIGHT, ...RUN])}, OK2 = all(Object.keys(OLD2));
const OLD3 = {...all(["r1-announces-its-network", "r2-has-the-route-back", "pc-reaches-server"], false), ...all(["session-is-up", ...RIGHT]), "r1-may-announce": false, ...all(["r2-still-announces", "r1-still-takes", ...RUN])}, OK3 = all(Object.keys(OLD3));
const OLD4 = {...all(["session-is-up", "r1-has-the-route", "r2-has-the-route", "pc-reaches-server", "r1-is-as-planned", "r2-is-as-planned"], false), ...all(RIGHT),
  ...all(["r1-form-is-filled", "r1-file-has-no-mistake", "r1-may-announce"], false), "r2-may-announce": true, "r2-keeps-its-number": true, "r1-uses-its-file": false, "r1-runs-bird": false, "r2-runs-bird": true}, OK4 = all(Object.keys(OLD4));
const FORM = ["local as MY-AS;", "neighbor THEIR-ADDRESS as THEIR-AS;", "ipv4 { import all; export none; };"];
const fill = [change("r1", "MY-AS", 65010), change("r1", "THEIR-ADDRESS", "10.7.12.2"), change("r1", "THEIR-AS", 65020)], announce = change("r1", "none", "all");
const MISTAKE = "bird: /etc/bird/bgp.conf:1:10 syntax error, unexpected CF_SYM_UNDEFINED";
const NO_WAY = ".1 icmp_seq=1 Destination Net Unreachable", LOOK = ["birdc show protocols", "ip route", `cat ${FILE}`, "ping -c 1 10.0.9.3"];

export const sections = {
  "18.1": [
    up("bgp-three-firms"), session("r1", "r2"), session("r2", "r1"), file("r1", ...conf(65001, "10.0.9.2", 65002)), file("r2", ...conf(65002, "10.0.9.1", 65001)), file("r3", ...conf(65003, "10.0.9.1", 65001)),
    wait(3), message("r3", "r1", "Active", HUNG_UP), ping("r3", "10.0.9.1", reply("10.0.9.1", 64)), routes("r1", own("10.0.1.0/24", 0, "10.0.1.1"), known("10.0.2.0/24", "10.0.9.2"), own("10.0.9.0/24", 1, "10.0.9.1")),
    on("r1", "ss -ltn", /\nLISTEN .* 0\.0\.0\.0:179 /), checks(all(["r1-has-r2", "r3-has-none"])),
  ],
  "18.1-fix": [
    up("bgp-wrong-number", "wrong-number"), checks(OLD1), ping("pc", "10.7.2.10", "From 10.7.1" + NO_WAY), message("r1", "r2", "Idle|Active", "Received: Bad peer AS"), message("r2", "r1", "Idle|Active", "BGP Error: Bad peer AS"),
    file("r1", ...conf(65010, "10.7.12.2", 65020)), file("r2", ...conf(65020, "10.7.12.1", 65001)), ...everywhere(["pc", "r1", "r2", "server"], LOOK), checks(OLD1),
    change("r2", 65001, 65010), checks(but(OLD1, "r2-names-r1")), restart("r2"), checks(OK1), session("r1", "r2"), ping("pc", "10.7.2.10", reply("10.7.2.10", 62)),
  ],
  "18.1-more": [
    // r1 made to say the wrong number: there is a session, and the number of r1 is not its own. Then BIRD stopped and started in place of birdc configure.
    up("bgp-wrong-number", "wrong-number"), change("r1", 65010, 65001), restart("r1"), wait(7), session("r1", "r2"), checks(but(OLD1, "pc-reaches-server", "r1-keeps-its-file")),
    change("r1", 65001, 65010), change("r2", 65001, 65010), stop("r1"), stop("r2"), wait(1), checks(but(OK1, "session-is-up", "pc-reaches-server", ...RUN)), start("r1"), start("r2"), checks(OK1),
  ],
  "18.1-not-read": [
    // The session came up with the wrong number on both sides. Then the files are put right, and BIRD has not read them.
    up("bgp-wrong-number", "wrong-number"), change("r1", 65010, 65001), restart("r1"), wait(7), session("r2", "r1"), change("r1", 65001, 65010), change("r2", 65001, 65010), checks(but(OK1, "session-is-up")),
    restart("r1"), restart("r2"), checks(OK1),
  ],
  "18.1-typed": [
    up("bgp-wrong-number", "wrong-number"), on("r1", "ip route add 10.7.2.0/24 via 10.7.12.2", NONE), on("r2", "ip route add 10.7.1.0/24 via 10.7.12.1", NONE), checks(but(OLD1, "pc-reaches-server", ...RIGHT)),
  ],
  "18.2": [
    up("bgp-active", "r2-is-silent"), ping("pc", "10.0.2.10", "From 10.0.1" + NO_WAY), down("r1", "r2", "Active", "Socket: Connection refused"), on("r2", "birdc show protocols", "Unable to connect to server control socket"),
    // The link of r1 off and on: Idle. Then BIRD on r2 started: Established.
    on("r1", "ip link set eth1 down", NONE), wait(1), down("r1", "r2", "Idle", "Error: Neighbor lost"), on("r1", "ip link set eth1 up", NONE), wait(5), down("r1", "r2", "Active", "Socket: Connection refused"),
    start("r2"), wait(5), session("r1", "r2"), ping("pc", "10.0.2.10", reply("10.0.2.10", 62)),
    // The link off and on while there is a session.
    on("r1", "ip link set eth1 down", NONE), wait(1), down("r1", "r2", "Idle", "Error: Neighbor lost"), on("r1", "ip link set eth1 up", NONE), wait(8), session("r1", "r2"),
    stop("r2"), wait(1), on("r1", "birdc show protocols", /\nr2 .* start .* Active /),
  ],
  "18.2-fix": [
    up("bgp-wrong-address", "wrong-address"), checks(OLD2), ping("pc", "10.7.2.10", "From 10.7.1" + NO_WAY), message("r1", "r2", "Connect|Active", "Socket: No route to host"), message("r2", "r1", "Active", HUNG_UP),
    file("r1", ...conf(65010, "10.7.12.20", 65020)), file("r2", ...conf(65020, "10.7.12.1", 65010)), ...everywhere(["pc", "r1", "r2", "server"], ["ping -c 1 10.0.2.10", "birdc show protocols", "ip link set eth1 down", "sleep 1", "ip link set eth1 up", "bird"]), wait(5), checks(OLD2),
    change("r1", "12.20", "12.2"), checks(but(OLD2, "r1-names-r2")), restart("r1"), checks(OK2), session("r1", "r2"), session("r2", "r1"), ping("pc", "10.7.2.10", reply("10.7.2.10", 62)),
  ],
  "18.2-more": [
    // The address given to r2 in place of a right file; another wrong address.
    up("bgp-wrong-address", "wrong-address"), on("r2", "ip addr add 10.7.12.20/24 dev eth1", NONE), wait(8), session("r1", "r2"), checks(but(OLD2, "pc-reaches-server", "r2-keeps-its-address")),
    on("r2", "ip addr del 10.7.12.20/24 dev eth1", NONE), change("r1", "12.20", "12.1"), restart("r1"), wait(4), down("r1", "r2", "Idle"), checks(OLD2),
  ],
  "18.2-number": [
    // The address is right, and the number of r1 is not its own any more.
    up("bgp-wrong-address", "wrong-address"), change("r1", "12.20", "12.2"), change("r1", 65010, 65001), restart("r1"), checks(but(OK2, "session-is-up", "pc-reaches-server", "r1-keeps-its-number")),
  ],
  "18.3": [
    up("bgp-one-side"), session("r1", "r2"), session("r2", "r1"), silent("server", "10.0.1.10"), routes("r1", own("10.0.1.0/24", 0, "10.0.1.1"), own("10.0.12.0/24", 1, "10.0.12.1")), routes("r2", known("10.0.1.0/24", "10.0.12.1"), own("10.0.2.0/24", 0, "10.0.2.1"), own("10.0.12.0/24", 1, "10.0.12.2")),
    file("r1", ...conf(65001, "10.0.12.2", 65002, "all")), file("r2", ...conf(65002, "10.0.12.1", 65001, "none")), sent("r1", "r2", "10.0.1.0/24"), sent("r2", "r1"), got("r2", "r1", "10.0.1.0/24", 65001, "10.0.12.1"), got("r1", "r2"),
    ping("pc", "10.0.2.10", "From 10.0.1" + NO_WAY),
    // r2 announces as well: both ways work.
    change("r2", "none", "all"), configure("r2"), wait(2), routes("r1", own("10.0.1.0/24", 0, "10.0.1.1"), known("10.0.2.0/24", "10.0.12.2"), own("10.0.12.0/24", 1, "10.0.12.1")), ping("server", "10.0.1.10", reply("10.0.1.10", 62)),
  ],
  "18.3-fix": [
    up("bgp-no-way-back", "says-nothing"), checks(OLD3), silent("pc", "10.7.2.10"), session("r1", "r2"), session("r2", "r1"), routes("r1", own("10.7.1.0/24", 0, "10.7.1.1"), known("10.7.2.0/24", "10.7.12.2"), own("10.7.12.0/24", 1, "10.7.12.1")), routes("r2", own("10.7.2.0/24", 0, "10.7.2.1"), own("10.7.12.0/24", 1, "10.7.12.2")),
    sent("r1", "r2"), sent("r2", "r1", "10.7.2.0/24"), file("r1", ...conf(65010, "10.7.12.2", 65020, "none")), file("r2", ...conf(65020, "10.7.12.1", 65010, "all")),
    ...everywhere(["pc", "r1", "r2", "server"], ["ping -c 3 -W 1 10.0.1.10", "ip route", "birdc show route export r2", "birdc show route protocol r1", "birdc show protocols"]), checks(OLD3),
    change("r1", "none", "all"), checks({...OLD3, "r1-may-announce": true}), configure("r1"), checks(OK3), ping("pc", "10.7.2.10", reply("10.7.2.10", 62)), sent("r1", "r2", "10.7.1.0/24"),
  ],
  "18.3-more": [
    // The commands of Try it on r2; a route typed on r2.
    up("bgp-no-way-back", "says-nothing"), change("r2", "none", "all"), configure("r2"), checks(OLD3), change("r2", "all", "none"), configure("r2"), wait(1), checks(but(OLD3, "r2-still-announces")),
    change("r2", "none", "all"), configure("r2"), on("r2", "ip route add 10.7.1.0/24 via 10.7.12.1", NONE), wait(1), checks(but(OLD3, "pc-reaches-server", "nobody-typed-a-route-on-r2")),
  ],
  "task": [
    up("bgp-task", "not-joined-yet"), checks(OLD4), file("r1", ...FORM), file("r2", ...conf(65020, "10.7.12.1", 65001, "all")), on("r1", "pgrep -a bird", NONE), on("r1", "bird -p", MISTAKE), on("r1", "bird", MISTAKE), message("r2", "r1", "Active|Connect", "Socket: Connection refused"),
    ...fill, on("r1", "bird -p", NONE), start("r1"), wait(3), message("r1", "r2", "Idle|Active", "Received: Bad peer AS|Socket: Connection closed"), checks({...OLD4, "r1-is-as-planned": true, "r1-form-is-filled": true, "r1-file-has-no-mistake": true, "r1-uses-its-file": true, "r1-runs-bird": true}),
    change("r2", 65001, 65010), restart("r2"), checks(but(OK4, "r2-has-the-route", "pc-reaches-server", "r1-may-announce")), silent("pc", "10.7.2.10"), announce, configure("r1"), checks(OK4), ping("pc", "10.7.2.10", reply("10.7.2.10", 62)), ["free -m | head -2"],
  ],
  "task-own-address": [
    // The own address of r1 in the form, mended after BIRD has read it.
    up("bgp-task", "not-joined-yet"), change("r1", "MY-AS", 65010), change("r1", "THEIR-ADDRESS", "10.7.12.1"), change("r1", "THEIR-AS", 65020), start("r1"), wait(2), down("r1", "r2", "Idle"), change("r1", "12.1", "12.2"),
    checks({...OLD4, "r1-is-as-planned": true, "r1-form-is-filled": true, "r1-file-has-no-mistake": true, "r1-runs-bird": true}),
    change("r2", 65001, 65010), restart("r2"), announce, restart("r1"), checks(OK4),
  ],
  "task-other-way": [
    // r2 first, and the whole file before BIRD starts; then numbers in the wrong places.
    up("bgp-task", "not-joined-yet"), change("r2", 65001, 65010), restart("r2"), ...fill, announce, start("r1"), checks(OK4),
    change("r1", 65020, 65002), checks(but(OK4, "session-is-up", "r1-is-as-planned")), restart("r1"), wait(3), message("r1", "r2", "Idle|Active", "BGP Error: Bad peer AS"),
    checks(but(OK4, "session-is-up", "r1-has-the-route", "r2-has-the-route", "pc-reaches-server", "r1-is-as-planned", "r1-uses-its-file")),
  ],
};
