// The commands that chapter 20 (docs/chapters/bgp-policy.md) quotes, for first-network.mjs --steps.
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
const without = (state, ...names) => Object.fromEntries(Object.entries(state).filter(([n]) => !names.includes(n)));
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 6 ${c}'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/;
const on = (host, command, want, stop) => [`on ${host} ${command}`, want, stop];
const wait = seconds => [`sleep ${seconds}`, NONE];
// Lines of an output, without what follows the end of a line. TIME and MS stand for numbers that change.
const lines = (...l) => new RegExp("^" + l.map(x => esc(x).replace(/TIME/g, "\\d\\d:\\d\\d:\\d\\d\\.\\d+").replace(/MS/g, "[\\d.]+ ms")).join(" *\\n") + " *$");
const READY = "BIRD 2.0.12 ready.", READING = "Reading configuration from /etc/bird/bird.conf", TABLE = "Table master4:";
const change = (host, about, from, to) => on(host, `sed -i s/${from}/${to}/ /etc/bird/${about}.conf`, NONE);
// A new number ends the session and starts it again; a change of what is taken or announced does not.
const restart = host => on(host, "birdc configure", lines(READY, READING, "Reconfiguration in progress")), configure = host => on(host, "birdc configure", lines(READY, READING, "Reconfigured"));
const start = host => on(host, "bird", NONE), stop = host => on(host, "pkill bird", NONE);
// The ways to an address: [neighbour, its address, interface, path, local preference], the best one first.
const ways = (host, address, ...w) => on(host, `birdc show route for ${address} all`, w.length ? lines(READY, TABLE, ...w.flatMap(([name, via, eth, path, pref = 100], i) => [
  `${(i ? "" : address.replace(/\.10$/, ".0/24")).padEnd(20)} unicast [${name} TIME] ${i ? "" : "* "}(100) [AS${path.split(" ").pop()}i]`, `\tvia ${via} on ${eth}`, "\tType: BGP univ", "\tBGP.origin: IGP", `\tBGP.as_path: ${path}`, `\tBGP.next_hop: ${via}`, `\tBGP.local_pref: ${pref}`])) : lines(READY, "Network not found"));
const trace = (host, address, ...hops) => on(host, `traceroute -n -q 1 -w 1 ${address}`, lines(`traceroute to ${address} (${address}), 30 hops max, 60 byte packets`, ...[...hops, address].map((h, i) => ` ${i + 1}  ${h}  MS`)));
const trace3 = (host, address, ...hops) => on(host, `traceroute -n -w 1 ${address}`, lines(`traceroute to ${address} (${address}), 30 hops max, 60 byte packets`, ...[...hops, address].map((h, i) => ` ${i + 1}  ${h}  MS  MS  MS`)));
const reply = (host, address) => on(host, `ping -c 1 ${address}`, `64 bytes from ${address}: icmp_seq=1 ttl=`);

const noWay = from => `From ${from} icmp_seq=1 Destination Net Unreachable`, ping = (host, address, want) => on(host, `ping -c 1 ${address}`, want);
const line = (host, about, n, from, to) => on(host, `sed -i ${n}s/${from}/${to}/ /etc/bird/${about}.conf`, NONE);   // one line only
// cat -n, or cat, of a file about a neighbour.
const numbered = (host, about, ...l) => on(host, `cat -n /etc/bird/${about}.conf`, lines(...l.map((x, i) => `${String(i + 1).padStart(6)}\t${x}`)));
const about = (own, address, as) => [`local as ${own};`, `neighbor ${address} as ${as};`], IN = "ipv4 { export all; import filter {", OUT = "ipv4 { import all; export filter {", END = "}; };";
// The routes in BIRD's list, in any order: each one is [text of its first line without the time, the second line].
const routes = (host, what, ...want) => on(host, `birdc show route${what}`, new RegExp("^(?=" + esc(READY) + " *\\n" + esc(TABLE) + ")" + want.map(([a, b]) => `(?=[^]*${esc(a).replace(/TIME/g, "[\\d:.]+")} *\\n\\t${esc(b)} *(?:\\n|$))`).join("") + `(?![^]*(?:(?:unicast|unreachable)[^]*){${want.length + 1}})`));
const net = (network, name, via, eth, as, best = true) => [`${network.padEnd(20)} unicast [${name} TIME] ${best ? "* " : ""}(100) [AS${as}i]`, `via ${via} on ${eth}`], own = (network, eth, name = "direct1") => [`${network.padEnd(20)} unicast [${name} TIME] * (${name === "static1" ? 200 : 240})`, `dev ${eth}`];
const RUN = n => Array.from({length: n}, (_, i) => `r${i + 1}-runs-bird`), TYPED = (...r) => r.map(n => `nobody-typed-a-route-on-${n}`);
const pref = (host, name, ...want) => on(host, `birdc show route protocol ${name} all`, new RegExp(want.map(([network, n]) => `(?=[^]*${esc(network)} [^]*?local_pref: ${n}\\b)`).join("")));

const OLD1 = {"r1-refuses-the-wrong-route": false, "r1-takes-the-network-of-r2": true, "pc-reaches-server": false, "r1-file-is-right": false, ...all([...TYPED("r1"), "the-rule-for-r2-is-right", "r1-file-has-no-mistake", ...RUN(4)])}, OK1 = all(Object.keys(OLD1));
const OLD2 = {"r1-tells-r2-only-its-own": false, "r1-tells-r3-only-its-own": true, "strangers-stay-away": false, ...all(["pc-reaches-server", "pc-reaches-user", "r2-keeps-its-numbers", ...TYPED("r1", "r2")]), "r1-file-is-right": false, ...all(["the-rules-for-the-firm-are-right", "r1-file-about-r3-is-unchanged", "r1-file-has-no-mistake", ...RUN(3)])}, OK2 = all(Object.keys(OLD2));
const OLD3 = {"r1-refuses-the-false-route": false, "r1-keeps-the-true-route": true, "r1-keeps-the-network-of-r5": true, "pc-reaches-server": false, ...all(TYPED("r1")), "r3-file-names-it": false, ...all(["r2-file-is-unchanged", "r1-files-have-no-mistake", ...RUN(5)])}, OK3 = all(Object.keys(OLD3));
const OLD4 = {...all(["both-ways-are-ready", "server-goes-by-r3", "backup-goes-by-r2", "r1-tells-r2-only-its-own", "r1-tells-r3-only-its-own"], false), ...all(TYPED("r1")), "r1-takes-from-both": true, ...all(["r2-form-is-filled", "r1-files-have-no-mistake", "r2-file-lets-only-its-own-out", "r3-file-lets-only-its-own-out", "normal-is-lower", "special-is-higher", "r1-runs-bird"], false), ...all(["r2-runs-bird", "r3-runs-bird", "r4-runs-bird"])}, OK4 = all(Object.keys(OLD4));
const FILLED = {...OLD4, ...all(["r2-form-is-filled", "r1-files-have-no-mistake", "r1-takes-from-both", "r2-file-lets-only-its-own-out", "normal-is-lower", "special-is-higher"])};
const fill = (normal = 50, special = 200) => [["NORMAL", normal], ["SPECIAL", special], ["OWN", "accept"], ["REST", "reject"]].map(([word, value]) => change("r1", "r2", word, value));
const HALF = "10.0.2.128/25", SERVER2 = net("10.0.2.0/24", "r2", "10.0.12.2", "eth1", 65002), two = (...rules) => numbered("r1", "r2", ...about(65001, "10.0.12.2", 65002), IN, ...rules, END);

export const sections = {
  "20.1": [
    up("bgp-two-lines"), routes("r1", " protocol r2", SERVER2), two("  if net = 10.0.2.0/24 then accept;", "  reject;"), routes("r2", " export r1", own("10.0.2.0/24", "eth0"), own(HALF, "eth0", "static1"), own("10.0.3.0/24", "eth2")),
    ping("pc", "10.0.3.10", noWay("10.0.1.1")), line("r1", "r2", 5, "reject", "accept"), two("  if net = 10.0.2.0/24 then accept;", "  accept;"), configure("r1"), wait(3), routes("r1", " protocol r2", SERVER2, net(HALF, "r2", "10.0.12.2", "eth1", 65002), net("10.0.3.0/24", "r2", "10.0.12.2", "eth1", 65002)), reply("pc", "10.0.3.10"),
    // The rules with a number for one network; then a filter that ends without accept or reject.
    [`on r1 "printf '%s\\n' 'local as 65001;' 'neighbor 10.0.12.2 as 65002;' 'ipv4 { export all; import filter {' 'bgp_local_pref = 50;' 'if net = 10.0.2.0/24 then bgp_local_pref = 200;' 'accept;' '}; };' > /etc/bird/r2.conf"`, NONE], configure("r1"), wait(3), pref("r1", "r2", ["10.0.2.0/24", 200], [HALF, 50], ["10.0.3.0/24", 50]),
    line("r1", "r2", 6, "accept", "bgp_local_pref=60"), configure("r1"), wait(3), on("r1", "birdc show route protocol r2", lines(READY)),
  ],
  "20.1-fix": [
    up("bgp-bad-news", "takes-everything"), checks(OLD1), ping("pc", "10.7.4.10", noWay("10.7.12.2")), ways("r1", "10.7.4.10", ["r2", "10.7.12.2", "eth1", "65020"], ["r3", "10.7.13.3", "eth2", "65030 65040"]),
    numbered("r1", "r2", ...about(65010, "10.7.12.2", 65020), IN, "  if net = 10.7.2.0/24 then accept;", "  accept;", END),
    ...everywhere(["pc", "r1", "r2", "r3", "r4", "server"], ["birdc show route protocol r2", "ping -c 1 10.0.3.10", "sed -i 5s/reject/accept/ /etc/bird/r2.conf", "birdc configure"]), wait(2), checks(OLD1),
    line("r1", "r2", 5, "accept", "reject"), checks(but(OLD1, "r1-file-is-right")), configure("r1"), checks(OK1), routes("r1", " protocol r2", net("10.7.2.0/24", "r2", "10.7.12.2", "eth1", 65020)), reply("pc", "10.7.4.10"),
  ],
  "20.1-more": [
    // sed without a line number changes both rules.
    up("bgp-bad-news", "takes-everything"), change("r1", "r2", "accept", "reject"), configure("r1"), wait(3), checks(but(OK1, "r1-takes-the-network-of-r2", "r1-file-is-right", "the-rule-for-r2-is-right")),
    line("r1", "r2", 4, "reject", "accept"), configure("r1"), checks(OK1), line("r1", "r2", 5, "reject", "rejekt"), checks(but(OK1, "r1-file-is-right", "r1-file-has-no-mistake")),
  ],
  "20.1-typed": [
    up("bgp-bad-news", "takes-everything"), on("r1", "ip route add 10.7.4.0/24 via 10.7.13.3", NONE), reply("pc", "10.7.4.10"), checks(but(OLD1, "pc-reaches-server", ...TYPED("r1"))), on("r1", "ip route del 10.7.4.0/24 via 10.7.13.3", NONE),
    // A higher number for r3 brings the ping back, and r1 still has the wrong route.
    [`on r1 "echo 'default bgp_local_pref 200;' >> /etc/bird/r3.conf"`, NONE], restart("r1"), wait(6), reply("pc", "10.7.4.10"), checks(but(OLD1, "pc-reaches-server")),
    stop("r3"), wait(1), checks(but(OLD1, "r3-runs-bird")),
  ],
  "20.2": [
    up("bgp-three-corners"), trace3("user", "10.0.3.10", "10.0.2.1", "10.0.23.3"), numbered("r1", "r2", ...about(65001, "10.0.12.2", 65002), OUT, "  if net = 10.0.1.0/24 then accept;", "  reject;", END), on("r1", "birdc show route export r2", lines(READY, TABLE, "10.0.1.0/24          unicast [direct1 TIME] * (240)", "\tdev eth0")),
    on("r2", "birdc show route for 10.0.3.10", lines(READY, TABLE, "10.0.3.0/24          unicast [r3 TIME] * (100) [AS65003i]", "\tvia 10.0.23.3 on eth2")), line("r1", "r2", 5, "reject", "accept"), configure("r1"), wait(3), trace("user", "10.0.3.10", "10.0.2.1", "10.0.12.1", "10.0.13.3"),
    ways("r2", "10.0.3.10", ["r1", "10.0.12.1", "eth1", "65001 65003", 200], ["r3", "10.0.23.3", "eth2", "65003", 100]),
  ],
  "20.2-fix": [
    up("bgp-strangers", "leak"), checks(OLD2), trace("user", "10.7.3.10", "10.7.2.1", "10.7.12.1", "10.7.13.3"), routes("r1", " export r2", own("10.7.1.0/24", "eth0"), own("10.7.5.0/24", "eth3"), net("10.7.3.0/24", "r3", "10.7.13.3", "eth2", 65030)), routes("r1", " export r3", own("10.7.1.0/24", "eth0"), own("10.7.5.0/24", "eth3")),
    numbered("r1", "r2", ...about(65010, "10.7.12.2", 65020), OUT, "  if net = 10.7.1.0/24 then accept;", "  if net = 10.7.5.0/24 then accept;", "  if net = 10.7.3.0/24 then accept;", "  reject;", END),
    ...everywhere(["pc", "r1", "r2", "r3", "user", "server"], ["traceroute -n -w 1 10.0.3.10", "birdc show route export r2", "birdc show route for 10.0.3.10", "sed -i 5s/reject/accept/ /etc/bird/r2.conf", "birdc configure"]), wait(2), checks(OLD2),
    line("r1", "r2", 6, "accept", "reject"), checks(but(OLD2, "r1-file-is-right")), configure("r1"), checks(OK2), trace("user", "10.7.3.10", "10.7.2.1", "10.7.23.3"),
  ],
  "20.2-more": [
    // Every rule changed; r2 changed in place of r1; nothing taken from r3.
    up("bgp-strangers", "leak"), change("r1", "r2", "accept", "reject"), configure("r1"), wait(3), checks(but(OK2, "r1-tells-r2-only-its-own", "r1-file-is-right", "the-rules-for-the-firm-are-right")),
    line("r1", "r2", 4, "reject", "accept"), line("r1", "r2", 5, "reject", "accept"), configure("r1"), checks(OK2),
    // The file about r3 changed as well.
    line("r1", "r3", 5, "accept", "reject"), configure("r1"), checks(but(OK2, "r1-tells-r3-only-its-own", "r1-file-about-r3-is-unchanged")), line("r1", "r3", 5, "reject", "accept"), line("r1", "r2", 6, "reject", "accept"), configure("r1"),
    change("r2", "r1", 200, 50), restart("r2"), wait(6), checks(but(OLD2, "strangers-stay-away", "r2-keeps-its-numbers")), line("r2", "r1", 4, 50, 200), restart("r2"), wait(6),
    change("r1", "r3", "all", "none"), configure("r1"), wait(3), checks(but(OLD2, "strangers-stay-away", "r1-tells-r2-only-its-own", "r1-file-about-r3-is-unchanged")),
  ],
  "20.2-restart": [
    // The right rule, and BIRD started again in place of birdc configure: a Check at once finds the files right and no session yet.
    up("bgp-strangers", "leak"), line("r1", "r2", 6, "accept", "reject"), stop("r1"), wait(1), start("r1"), ["lab-check r1-tells-r3-only-its-own r1-file-is-right r1-file-about-r3-is-unchanged", /r1-file-is-right=pass r1-file-about-r3-is-unchanged=pass/], wait(6), checks(OK2),
  ],
  "20.3": [
    up("bgp-half-a-network"), trace3("pc", "10.0.4.10", "10.0.1.1", "10.0.13.3", "10.0.34.4"),
    routes("r1", "", net("10.0.4.0/25", "r3", "10.0.13.3", "eth2", 65003), net("10.0.4.0/24", "r2", "10.0.12.2", "eth1", 65004), net("", "r4", "10.0.14.4", "eth3", 65004, false), net("", "r3", "10.0.13.3", "eth2", 65004, false), own("10.0.1.0/24", "eth0")),
    on("r4", "cat /etc/bird/r3.conf", lines(...about(65004, "10.0.34.3", 65003), IN, "  if net ~ 10.0.4.0/24 then reject;", "  accept;", END)), on("r1", "ip route", /10\.0\.4\.0\/25 via 10\.0\.13\.3 [^]*10\.0\.4\.0\/24 via 10\.0\.12\.2 /),
    on("r1", "birdc show route for 10.0.4.200", /\n10\.0\.4\.0\/24 +unicast \[r2 /), change("r1", "r3", "all", "none"), configure("r1"), wait(3), trace("pc", "10.0.4.10", "10.0.1.1", "10.0.12.2", "10.0.24.4"),
  ],
  "20.3-fix": [
    up("bgp-stranger", "taken"), checks(OLD3), ping("pc", "10.7.4.10", noWay("10.7.35.5")), routes("r1", "", net("10.7.4.0/25", "r3", "10.7.13.3", "eth2", 65050), net("10.7.4.0/24", "r2", "10.7.12.2", "eth1", 65040), net("10.7.5.0/24", "r3", "10.7.13.3", "eth2", 65050), own("10.7.1.0/24", "eth0")),
    numbered("r1", "r3", ...about(65010, "10.7.13.3", 65030), IN, "  if net ~ 10.7.0.0/24 then reject;", "  accept;", END), ["free -m | head -2"],
    line("r1", "r3", 4, "7.0.0", "7.4.0"), checks(but(OLD3, "r3-file-names-it")), configure("r1"), checks(OK3), reply("pc", "10.7.4.10"), routes("r1", "", net("10.7.4.0/24", "r2", "10.7.12.2", "eth1", 65040), net("10.7.5.0/24", "r3", "10.7.13.3", "eth2", 65050), own("10.7.1.0/24", "eth0")),
  ],
  "20.3-example": [
    up("bgp-stranger", "taken"), ...everywhere(["pc", "r1", "r2", "r3", "r4", "r5", "server"], ["traceroute -n -w 1 10.0.4.10", "birdc show route", "birdc show route for 10.0.4.200", "sed -i s/all/none/ /etc/bird/r3.conf", "birdc configure"]), wait(3), checks(but(OLD3, "r1-refuses-the-false-route", "r1-keeps-the-network-of-r5", "pc-reaches-server")),   // r5 also has a file about r3, and announces nothing any more
  ],
  "20.3-more": [
    // The rule in the file about r2; then every route of r3 refused; then the half by its own prefix.
    up("bgp-stranger", "taken"), change("r1", "r2", "7.0.0", "7.4.0"), configure("r1"), wait(3), checks(but(OLD3, "r1-keeps-the-true-route", "r2-file-is-unchanged")), change("r1", "r2", "7.4.0", "7.0.0"), configure("r1"), wait(3),
    change("r1", "r3", "accept", "reject"), configure("r1"), wait(3), checks(but(OK3, "r1-keeps-the-network-of-r5", "r3-file-names-it")), change("r1", "r3", "reject", "accept"), line("r1", "r3", 4, "accept", "reject"),
    on("r1", "sed -i 4s,7.0.0/24,7.4.0/25, /etc/bird/r3.conf", NONE), configure("r1"), checks(OK3),
  ],
  "task": [
    up("bgp-policy-task", "not-joined-yet"), checks(OLD4), on("r1", "cat -n /etc/bird/r2.conf", lines(...[...about(65010, "10.7.12.2", 65020), "ipv4 { import filter {", "  bgp_local_pref = NORMAL;", "  if net = 10.7.5.0/24 then bgp_local_pref = SPECIAL;", "  accept;", "}; export filter {", "  if net = 10.7.1.0/24 then OWN;", "  REST;", END].map((x, i) => `${String(i + 1).padStart(6)}\t${x}`))),
    on("r1", "bird", /r2\.conf:4:20 syntax error/), ...fill(), checks(FILLED), line("r1", "r3", 8, "accept", "reject"), checks(but(FILLED, "r3-file-lets-only-its-own-out")), start("r1"), checks(OK4), pref("r1", "r2", ["10.7.4.0/24", 50], ["10.7.5.0/24", 200]),
    on("r1", "ping -c 1 10.7.5.10", "0 received"), on("r1", "ping -c 1 -I 10.7.1.1 10.7.5.10", /from 10\.7\.1\.1 [^]*64 bytes from 10\.7\.5\.10/), on("r1", "ping -c 1 -I eth0 10.7.5.10"),
  ],
  "task-early": [
    // BIRD started before the file about r3 is right; 100 for NORMAL, and a number too low for SPECIAL.
    up("bgp-policy-task", "not-joined-yet"), ...fill(100, 60), start("r1"), wait(6), checks({...FILLED, "both-ways-are-ready": true, "backup-goes-by-r2": false, "r1-tells-r2-only-its-own": true, "normal-is-lower": false, "special-is-higher": false, "r1-runs-bird": true}), change("r1", "r2", "pref = 60", 300).map((x, i) => i ? x : "on r1 sed -i s/60/300/ /etc/bird/r2.conf"), configure("r1"), wait(3),
    line("r1", "r2", 4, 100, 99), configure("r1"), wait(3), checks(but(OK4, "r1-tells-r3-only-its-own", "r3-file-lets-only-its-own-out")), routes("r1", " export r3", own("10.7.1.0/24", "eth0"), net("10.7.5.0/24", "r2", "10.7.12.2", "eth1", 65040)), line("r1", "r3", 8, "accept", "reject"), checks(but(OK4, "r1-tells-r3-only-its-own")), configure("r1"), checks(OK4),
    // sed without a line number in the file about r3; then only the export filter mended.
    line("r1", "r3", 8, "reject", "accept"), change("r1", "r3", "accept", "reject"), configure("r1"), wait(3), checks({...OK4, ...all(["both-ways-are-ready", "server-goes-by-r3", "r1-tells-r3-only-its-own", "r1-takes-from-both", "r3-file-lets-only-its-own-out"], false)}),
    line("r1", "r3", 7, "reject", "accept"), configure("r1"), wait(3), checks({...OK4, ...all(["both-ways-are-ready", "server-goes-by-r3", "r1-takes-from-both"], false)}),
  ],
};
