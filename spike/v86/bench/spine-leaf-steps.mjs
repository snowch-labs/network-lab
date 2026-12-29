// The commands that chapter 27 (docs/chapters/spine-leaf.md) quotes, for first-network.mjs --steps.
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
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 6 ${c}'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/;
const on = (host, command, want) => [`on ${host} ${command}`, want];
const wait = seconds => [`sleep ${seconds}`, NONE];
// Lines of an output, without what follows the end of a line. TIME and MS stand for numbers that change.
const pattern = x => esc(x).replace(/TIME/g, "\\d\\d:\\d\\d:\\d\\d\\.\\d+").replace(/MS/g, "[\\d.]+ ms");
const lines = (...l) => new RegExp("^" + l.map(pattern).join(" *\\n") + " *$");
const READY = "BIRD 2.0.12 ready.", READING = "Reading configuration from /etc/bird/bird.conf", TABLE = "Table master4:";
const change = (host, name, from, to) => on(host, `sed -i s/${from}/${to}/ /etc/bird/${name}.conf`, NONE);
const restart = host => on(host, "birdc configure", lines(READY, READING, "Reconfiguration in progress"));
const start = host => on(host, "bird", NONE), stop = host => on(host, "pkill bird", NONE);
const file = (host, name, own, address, as) => on(host, `cat /etc/bird/${name}.conf`, lines(`local as ${own};`, `neighbor ${address} as ${as};`, "ipv4 { import all; export all; };"));
const add = (host, address, dev = "eth2") => on(host, `ip addr add ${address}/24 dev ${dev}`, NONE), del = (host, address, dev = "eth2") => on(host, `ip addr del ${address}/24 dev ${dev}`, NONE);
// The list of routes of leaf L: its own networks, and for each other rack the spines that lead there.
const own = (net, n, addr) => [`${net}.0/24 dev eth${n} proto kernel scope link src ${addr}`];
const table = (p, l, racks, eth = [1, 2]) => lines(...[1, 2, 3].flatMap(r => r === l ? own(`${p}.${l}`, 0, `${p}.${l}.1`) : !racks[r] ? [] : racks[r].length === 1
  ? [`${p}.${r}.0/24 via ${p}.${racks[r][0]}${l}.1 dev eth${racks[r][0]} proto bird metric 32`]
  : [`${p}.${r}.0/24 proto bird metric 32`, ...racks[r].map(s => `\tnexthop via ${p}.${s}${l}.1 dev eth${s} weight 1`)]), ...eth.flatMap(s => own(`${p}.${s}${l}`, s, `${p}.${s}${l}.2`)));
const BOTH = [1, 2];
// Two outputs of a trace fit: through spine1, and through spine2. rounds is the number of packets for each line.
const trace = (host, address, rounds, ...ways) => on(host, `traceroute -n ${rounds === 1 ? "-q 1 " : ""}-w 1 ${address}`, new RegExp(`^${pattern(`traceroute to ${address} (${address}), 30 hops max, 60 byte packets`)}(${ways.map(w => [...w, address].map((h, i) => "\\n" + pattern(` ${i + 1}  ${h}${"  MS".repeat(rounds)}`)).join("")).join("|")}) *$`));
const through = (p, to, ...spines) => spines.map(s => [`${p}.1.1`, `${p}.${s}1.1`, `${p}.${s}${to}.2`]);
const sessions = (host, want) => on(host, "birdc show protocols", new RegExp(Object.entries(want).map(([name, state]) => `\\n${name} +BGP +--- +${state}`).join("[^\\n]*")));
const reply = (host, address) => on(host, `ping -c 1 ${address}`, `64 bytes from ${address}: icmp_seq=1 ttl=`);
const RUN = ["spine1", "spine2", "leaf1", "leaf2", "leaf3"].map(h => `${h}-runs-bird`), TYPED = (...h) => h.map(n => `nobody-typed-a-route-on-${n}`);
const UP = "up +[\\d:.]+ +Established", DOWN = "start +[\\d:.]+ +(Idle|Connect|Active)";

const OLD1 = {...all(["leaf2-has-two-ways", "spine2-has-three-leaves", "leaf2-has-its-planned-address", "leaf2-lost-the-other-address"], false), ...all(["spine1-has-three-leaves", "spine2-has-the-other-leaves", "leaf2-keeps-the-rest", "spine1-keeps-its-addresses", "spine2-keeps-its-addresses", "leaf1-keeps-its-addresses", "leaf3-keeps-its-addresses", ...TYPED("leaf2"), ...RUN])}, OK1 = all(Object.keys(OLD1));
const OLD2 = {"leaf3-has-two-ways": false, ...all(["leaf1-has-two-ways", "leaf2-has-two-ways", "leaf3-has-both-sessions"]), "leaf3-file-is-right": false, ...all([...TYPED("leaf1", "leaf2", "leaf3"), ...RUN])}, OK2 = all(Object.keys(OLD2));
const OLD3 = {...all(["pc-reaches-rack-3", ...TYPED("leaf1")], false), ...all(["leaf1-has-the-route-of-bird", "leaf1-has-two-ways-to-rack-2", "spine1-cable-is-off", "leaf3-cable-is-off", ...TYPED("spine1", "spine2", "leaf2", "leaf3"), ...RUN])}, OK3 = all(Object.keys(OLD3));
const OLD4 = {...all(["spine2-has-three-leaves", "leaf1-has-two-ways", "leaf2-has-two-ways", "leaf3-has-two-ways", "leaf3-has-its-planned-addresses", "leaf1-names-spine2", ...TYPED("leaf3")], false),
  ...all(["spine1-has-three-leaves", "spine1-is-as-planned", "spine2-is-as-planned", "leaf1-has-its-planned-addresses", "leaf2-has-its-planned-addresses", "leaf1-keeps-the-rest", "leaf2-keeps-its-files", "leaf3-keeps-its-files", ...TYPED("leaf1", "leaf2")]), "leaf2-file-is-right": false, ...all(RUN)}, OK4 = all(Object.keys(OLD4));
const FABRIC = ["spine1", "spine2", "leaf1", "leaf2", "leaf3"];

export const sections = {
  "27.1": [
    up("fabric-three-racks"), trace("pc", "10.0.3.10", 1, ...through("10.0", 3, 1, 2)), sessions("spine1", {leaf1: UP, leaf2: UP, leaf3: UP}), sessions("leaf1", {spine1: UP, spine2: UP}), file("leaf1", "spine2", 65001, "10.0.21.1", 65100),
    file("spine2", "leaf1", 65100, "10.0.21.2", 65001), trace("pc", "10.0.2.1", 1, ["10.0.1.1", "10.0.11.1"], ["10.0.1.1", "10.0.21.1"]),
    on("leaf1", "birdc show route for 10.0.3.10 all", lines(READY, TABLE, ...[1, 2].flatMap(s => [`${s === 1 ? "10.0.3.0/24         " : "".padEnd(20)} unicast [spine${s} TIME] ${s === 1 ? "* " : ""}(100) [AS65003i]`, `\tvia 10.0.${s}1.1 on eth${s}`, "\tType: BGP univ", "\tBGP.origin: IGP", "\tBGP.as_path: 65100 65003", `\tBGP.next_hop: 10.0.${s}1.1`, "\tBGP.local_pref: 100"]))),
    ["free -m | head -2"],
  ],
  "27.1-fix": [
    up("fabric-silent-leaf", "wrong-address"), checks(OLD1), sessions("spine2", {leaf1: UP, leaf2: DOWN, leaf3: UP}), sessions("spine1", {leaf1: UP, leaf2: UP, leaf3: UP}), sessions("leaf2", {spine1: UP, spine2: DOWN}), on("leaf2", "ip addr", "inet 10.7.23.2/24 scope global eth2"), on("leaf2", "ping -c 1 -I 10.7.2.1 10.7.3.1", /1 received/),
    ...everywhere(FABRIC, ["traceroute -n -q 1 -w 1 10.0.3.10", "birdc show protocols", "birdc show route for 10.0.3.10 all"]), checks(OLD1),
    del("leaf2", "10.7.23.2"), checks(but(OLD1, "leaf2-lost-the-other-address")), add("leaf2", "10.7.22.2"), checks(OK1), sessions("spine2", {leaf1: UP, leaf2: UP, leaf3: UP}), ["free -m | head -2"],
  ],
  "27.1-more": [
    // The right address beside the wrong one; the wrong prefix; spine2 made to fit leaf2.
    up("fabric-silent-leaf", "wrong-address"), add("leaf2", "10.7.22.2"), checks(but(OK1, "leaf2-lost-the-other-address")), del("leaf2", "10.7.23.2"), checks(OK1), del("leaf2", "10.7.22.2"), on("leaf2", "ip addr add 10.7.22.2/16 dev eth2", NONE), checks({...but(OLD1, "leaf2-lost-the-other-address"), "spine2-has-three-leaves": true}),
    // The right address on the wrong interface, left there; both prefixes side by side.
    add("leaf2", "10.7.22.2"), checks(but(OK1, "leaf2-lost-the-other-address")), on("leaf2", "ip addr del 10.7.22.2/16 dev eth2", NONE), checks(OK1), add("leaf2", "10.7.22.2", "eth1"), checks(but(OK1, "leaf2-keeps-the-rest")),
  ],
  "27.2": [
    up("fabric-two-ways"), on("leaf1", "ip route", /^10\.0\.1\.0\/24 dev eth0 [^\n]*\n10\.0\.2\.0\/24 proto bird metric 32 *\n\tnexthop via 10\.0\.11\.1 dev eth1 weight 1 *\n\tnexthop via 10\.0\.21\.1 dev eth2 weight 1 *\n/),
    trace("pc", "10.0.2.11", 3, ...through("10.0", 2, 1, 2)), ...Array(4).fill(trace("pc", "10.0.2.11", 3, ...through("10.0", 2, 1, 2))), on("leaf1", "cat /etc/bird/ways.conf", lines("merge paths on;")),
    [`for i in 11 12 13 14 15 16 17 18; do on pc traceroute -n -q 1 -w 1 10.0.2.$i | grep '^ 2 '; done`, /^(?=[^]*10\.0\.11\.1)(?=[^]*10\.0\.21\.1)/], on("spine1", "ip route", /10\.0\.2\.0\/24 via 10\.0\.12\.2 dev eth1 proto bird/), ["free -m | head -2"],
  ],
  "27.2-fix": [
    up("fabric-idle-spine", "one-way"), checks(OLD2), on("leaf3", "ip route", table("10.7", 3, {1: [1], 2: [1]})), on("leaf1", "ip route", table("10.7", 1, {2: BOTH, 3: BOTH})), sessions("leaf3", {spine1: UP, spine2: UP}), on("leaf3", "cat /etc/bird/ways.conf", lines("merge paths off;")),
    ...everywhere(FABRIC, ["ip route", "cat /etc/bird/ways.conf", "traceroute -n -q 1 -w 1 10.0.2.11"]), checks(OLD2), change("leaf3", "ways", "off", "on"), checks(but(OLD2, "leaf3-file-is-right")), restart("leaf3"), checks(OK2), on("leaf3", "ip route", table("10.7", 3, {1: BOTH, 2: BOTH})),
  ],
  "27.2-more": [
    // Typed by hand; BIRD started again; a word that BIRD does not know; the last way off.
    up("fabric-idle-spine", "one-way"), on("leaf3", "ip route add 10.7.1.0/24 nexthop via 10.7.13.1 nexthop via 10.7.23.1", NONE), checks(but(OLD2, "nobody-typed-a-route-on-leaf3")), on("leaf3", "ip route del 10.7.1.0/24 metric 0", NONE), change("leaf3", "ways", "off", "onn"), on("leaf3", "birdc configure", /syntax error/), change("leaf3", "ways", "onn", "on"),
    stop("leaf3"), wait(1), start("leaf3"), checks(OK2), change("leaf2", "ways", "on", "off"), checks(but(OK2, "leaf2-has-two-ways")),
  ],
  "27.3": [
    up("fabric-lost-cable", "cable-off"), on("leaf1", "ip route", table("10.0", 1, {2: BOTH, 3: [2]})), on("spine1", "ip route", lines("10.0.1.0/24 via 10.0.11.2 dev eth0 proto bird metric 32", "10.0.2.0/24 via 10.0.12.2 dev eth1 proto bird metric 32", ...own("10.0.11", 0, "10.0.11.1"), ...own("10.0.12", 1, "10.0.12.1"))),
    on("leaf2", "birdc show route export spine1", /10\.0\.3\.0\/24 +unicast \[spine2/), on("spine1", "birdc show route for 10.0.3.1", lines(READY, "Network not found")), on("leaf2", "birdc show route for 10.0.3.1 all", /BGP\.as_path: 65100 65003 *\n/),
    stop("spine2"), wait(1), on("leaf1", "ip route", table("10.0", 1, {2: [1]})), start("spine2"), wait(6), on("leaf1", "ip route", table("10.0", 1, {2: BOTH, 3: [2]})), on("spine1", "ip link set eth2 up", NONE), on("leaf3", "ip link set eth1 up", NONE), wait(8), on("leaf1", "ip route", table("10.0", 1, {2: BOTH, 3: BOTH})),
  ],
  "27.3-fix": [
    up("fabric-old-route", "typed-by-hand"), checks(OLD3), on("pc", "ping -c 1 10.7.3.1", /From 10\.7\.11\.1 icmp_seq=1 Destination Net Unreachable/),
    // Linux sends such a message at most once a second, so a trace needs a moment after the ping.
    ...Array(3).fill([wait(2), on("pc", "traceroute -n -q 1 -w 1 10.7.3.1", /\n 1  10\.7\.1\.1  [\d.]+ ms\n 2  10\.7\.11\.1  [\d.]+ ms !N *$/), wait(2), on("pc", "ping -c 1 10.7.3.1", /From 10\.7\.11\.1 /)]).flat(),
    reply("pc", "10.7.2.1"), on("leaf1", "ip route", /\n10\.7\.3\.0\/24 via 10\.7\.11\.1 dev eth1 *\n10\.7\.3\.0\/24 via 10\.7\.21\.1 dev eth2 proto bird metric 32 *\n/), on("spine1", "ip route", /^(?![^]*10\.7\.3\.0)/),
    ...everywhere(["pc", ...FABRIC], ["ip route", "birdc show route for 10.0.3.1"]), on("spine2", "pkill bird", NONE), wait(1), start("spine2"), wait(6), checks(OLD3), on("leaf1", "ip route del 10.7.3.0/24 via 10.7.11.1", NONE), checks(OK3), reply("pc", "10.7.3.1"), on("leaf1", "ip route", table("10.7", 1, {2: BOTH, 3: [2]})),
  ],
  "27.3-more": [
    // Another typed route; the cable turned on; the route of BIRD taken away too; the short form of the command.
    up("fabric-old-route", "typed-by-hand"), on("leaf1", "ip route replace 10.7.3.0/24 via 10.7.21.1", NONE), checks(but(OLD3, "pc-reaches-rack-3")), on("leaf1", "ip route del 10.7.3.0/24", NONE), checks(OK3), on("leaf1", "ip route del 10.7.3.0/24", NONE), checks(but(OK3, "pc-reaches-rack-3", "leaf1-has-the-route-of-bird")),
    up("fabric-old-route", "typed-by-hand"), on("spine1", "ip link set eth2 up", NONE), on("leaf3", "ip link set eth1 up", NONE), wait(8), checks(but(OLD3, "pc-reaches-rack-3", "spine1-cable-is-off", "leaf3-cable-is-off")),
    // Down to leaf2 and up again, by hand on spine1. The cable on at one end only.
    up("fabric-old-route", "typed-by-hand"), on("spine1", "ip route add 10.7.3.0/24 via 10.7.12.2", NONE), checks(but(OLD3, "pc-reaches-rack-3", "nobody-typed-a-route-on-spine1")), on("spine1", "ip link set eth2 up", NONE), checks(but(OLD3, "pc-reaches-rack-3", "nobody-typed-a-route-on-spine1", "spine1-cable-is-off")),
  ],
  "task": [
    up("fabric-task", "half-ready"), checks(OLD4), sessions("spine2", {leaf1: DOWN, leaf2: UP, leaf3: DOWN}), on("spine2", "birdc show protocols", /leaf1 [^\n]*Received: Bad peer AS/), on("leaf1", "ip route", table("10.7", 1, {2: [1], 3: [1]})), on("leaf3", "ip route", /10\.7\.1\.0\/24 via 10\.7\.13\.1 dev eth1 *\n10\.7\.1\.0\/24 via 10\.7\.13\.1 dev eth1 proto bird metric 32/),
    change("leaf1", "spine2", 65201, 65200), restart("leaf1"), change("leaf2", "ways", "off", "on"), restart("leaf2"), del("leaf3", "10.7.32.2"), add("leaf3", "10.7.23.2"), on("leaf3", "ip route del 10.7.1.0/24 via 10.7.13.1", NONE), checks(OK4),
    on("leaf1", "ip route get 10.7.3.1", /^10\.7\.3\.1 via 10\.7\.[12]1\.1 dev eth[12] src 10\.7\.[12]1\.2 uid 0 *\n +cache *$/), on("leaf1", "ip route get fibmatch 10.7.3.1", lines("10.7.3.0/24 proto bird metric 32", "\tnexthop via 10.7.11.1 dev eth1 weight 1", "\tnexthop via 10.7.21.1 dev eth2 weight 1")), ["free -m | head -2"],
  ],
  "task-spine-made-to-fit": [up("fabric-task", "half-ready"), add("spine2", "10.7.32.1"), change("leaf3", "spine2", "7.23.1", "7.32.1"), restart("leaf3"), wait(6), checks({...but(OLD4, "spine2-is-as-planned", "leaf3-keeps-its-files"), "spine2-has-three-leaves": false}),
    on("leaf1", "sed -i s/65200/65201/ /etc/bird/spine1.conf", NONE), checks(but(OLD4, "spine2-is-as-planned", "leaf3-keeps-its-files", "leaf1-keeps-the-rest"))],
  // Each repair left out, one at a time.
  "task-number-left": [up("fabric-task", "half-ready"), change("leaf2", "ways", "off", "on"), restart("leaf2"), del("leaf3", "10.7.32.2"), add("leaf3", "10.7.23.2"), on("leaf3", "ip route del 10.7.1.0/24", NONE), wait(6), checks(but(OK4, "spine2-has-three-leaves", "leaf1-has-two-ways", "leaf2-has-two-ways", "leaf3-has-two-ways", "leaf1-names-spine2"))],
  "task-way-left": [up("fabric-task", "half-ready"), change("leaf1", "spine2", 65201, 65200), restart("leaf1"), del("leaf3", "10.7.32.2"), add("leaf3", "10.7.23.2"), on("leaf3", "ip route del 10.7.1.0/24", NONE), wait(6), checks(but(OK4, "leaf2-has-two-ways", "leaf2-file-is-right")), change("leaf2", "ways", "off", "on"), checks(but(OK4, "leaf2-has-two-ways"))],
  "task-address-left": [up("fabric-task", "half-ready"), change("leaf1", "spine2", 65201, 65200), restart("leaf1"), change("leaf2", "ways", "off", "on"), restart("leaf2"), on("leaf3", "ip route del 10.7.1.0/24", NONE), wait(6), checks(but(OK4, "spine2-has-three-leaves", "leaf1-has-two-ways", "leaf2-has-two-ways", "leaf3-has-two-ways", "leaf3-has-its-planned-addresses"))],
  "task-route-left": [up("fabric-task", "half-ready"), change("leaf1", "spine2", 65201, 65200), restart("leaf1"), change("leaf2", "ways", "off", "on"), restart("leaf2"), del("leaf3", "10.7.32.2"), add("leaf3", "10.7.23.2"), wait(6), checks(but(OK4, "nobody-typed-a-route-on-leaf3"))],
};
