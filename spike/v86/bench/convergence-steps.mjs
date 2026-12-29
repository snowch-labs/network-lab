// The commands that chapter 21 (docs/chapters/convergence.md) quotes, for first-network.mjs --steps. Four sections at a time are enough
// for one computer: with more, the guests are so slow that the numbers of lost pings say little.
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
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 16 ${c}'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/, READY = "BIRD 2.0.12 ready.";
const on = (host, command, want, stop) => [`on ${host} ${command}`, want, stop];
const wait = seconds => [`sleep ${seconds}`, NONE];
// Lines of an output, without what follows the end of a line. TIME, SEC and MAC stand for what changes.
const lines = (...l) => new RegExp("^" + l.map(x => esc(x).replace(/TIME/g, "\\d\\d:\\d\\d:\\d\\d\\.\\d+").replace(/SEC/g, " ?\\d+\\.\\d+").replace(/MAC/g, "[0-9a-f:]{17}").replace(/ +/g, " +")).join(" *\\n") + " *$");
const has = (...l) => new RegExp(lines(...l).source.slice(1, -1));
// Pings of which least to most get no reply. A slow guest can add "+1 errors".
const pings = (every, count, address, least, most) => [`on pc 'ping -q -i ${every} -c ${count} ${address}' | tee /tmp/p; n=$(sed -n 's/.* \\([0-9]*\\) received.*/\\1/p' /tmp/p); l=$((${count} - n)); [ $l -ge ${least} ] && [ $l -le ${most} ] && echo as-it-should`, "as-it-should"];
const file = (host, name, ...l) => on(host, `cat /etc/bird/${name}.conf`, lines(...l));
const change = (host, name, from, to) => on(host, `sed -i s/${from}/${to}/ /etc/bird/${name}.conf`, NONE);
const line = (host, name, n, from, to) => on(host, `sed -i ${n}s/${from}/${to}/ /etc/bird/${name}.conf`, NONE);   // only in line n
const configure = (host, says = "Reconfigur") => on(host, "birdc configure", says);
const session = (host, name, says) => on(host, `birdc show protocols ${name}`, new RegExp(`\\n${name} +BGP +--- +(up|start) +[\\d:.]+ +(\\w+) +${esc(says)}`));
const UP = (host, name) => on(host, `birdc show protocols ${name}`, /\n\w+ +BGP +--- +up +[\d:.]+ +Established/);
const BFD_HEAD = "IP address Interface State Since Interval Timeout";
const bfd = (host, address, state, interval, timeout) => on(host, "birdc show bfd sessions", lines(READY, "bfd1:", BFD_HEAD, ...(address ? [`${address} eth1 ${state} TIME ${interval} ${timeout}`] : [])));
const trace = (host, to, ...hops) => on(host, `traceroute -n -q 1 -w 1 ${to}`, new RegExp("^traceroute to .*\\n" + hops.map((h, i) => ` *${i + 1}  ${esc(h)}  [\\d.]+ ms`).join(" *\\n") + " *$"));
const runs = ["r1-runs-bird", "r2-runs-bird", "r3-runs-bird"], EVERY = ["r1", "r2", "r3", "pc", "server"];

const OLD1 = {...all(["pc-reaches-server", "r2-has-no-typed-route"], false), ...all(["r2-has-the-route-of-bird", "link12-is-off", "nobody-typed-a-route-on-r1", ...runs])};
const OK1 = all(Object.keys(OLD1));
const OLD2 = {"r1-gives-up-in-time": false, ...all(["pc-reaches-server", "r1-knows-two-ways", "nobody-typed-a-route-on-r1", "nobody-typed-a-route-on-r2"]), ...all(["r1-file-has-a-short-time", "r2-file-has-a-short-time"], false), ...all(runs)};
const OK2 = all(Object.keys(OLD2));
const OLD3 = {...all(["r1-hears-its-neighbour", "r2-hears-its-neighbour"], false), ...all(["pc-reaches-server", "r1-keeps-its-times", "r2-keeps-its-times", "nobody-typed-a-route-on-r1", "nobody-typed-a-route-on-r2", "r1-asks-for-bfd"]), "r2-asks-for-bfd": false, ...all(runs)};
const OK3 = all(Object.keys(OLD3));
const KEEP = ["r1-runs-keepalived", "r2-runs-keepalived"];
const OLD4 = {...all(["one-router-has-the-address", "one-group"], false), ...all(["r1-has-the-address", "pc-reaches-server", "r1-keeps-its-priority", "r2-keeps-its-priority", ...KEEP, "r1-file-has-5"]), ...all(["r1-file-has-15", "r2-file-has-5"], false), "r2-file-has-15": true};
const OK4 = {...all(Object.keys(OLD4)), "r1-file-has-15": false, "r2-file-has-15": false};
const OLD5 = {...all(["r1-hears-its-neighbour", "r2-hears-its-neighbour", "r1-knows-two-ways", "r2-knows-two-ways", "nobody-typed-a-route-on-r2"], false), "nobody-typed-a-route-on-r1": true, ...all(["r3-names-r2", "r1-asks-for-bfd"], false),
  ...all(["r2-asks-for-bfd", "r1-has-the-planned-interval"]), "r2-has-the-planned-interval": false, ...all(runs)};
const OK5 = all(Object.keys(OLD5));
const TYPED = "ip route del 10.7.1.0/24 via 10.7.12.1", KEEPALIVED = "/etc/keepalived/keepalived.conf";
const mend = {as: [change("r3", "r2", 65002, 65020), configure("r3")], typed: [on("r2", TYPED, NONE)], slow: [change("r2", "bfd", 2000, 200), configure("r2")], off: [change("r1", "r2", "off", "on"), configure("r1")]};
const back = result => checks({"back-within-a-second": result});
const eth0 = (host, ...addresses) => on(host, "ip addr show dev eth0", new RegExp("^2: eth0@if\\d+: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 [^\\n]*\\n *link/ether [0-9a-f:]{17} [^\\n]*\\n" + addresses.map((a, i) => ` *inet ${esc(a)}/24 scope global ${i ? "secondary " : ""}eth0 *\\n *valid_lft forever preferred_lft forever *`).join("\\n") + "$"));
const again = host => [on(host, "pkill keepalived", NONE), wait(3), on(host, "keepalived", NONE)];
const vrrp = (from, vrid, prio) => `IP ${esc(from)} > 224\\.0\\.0\\.18: VRRPv2, Advertisement, vrid ${vrid}, prio ${prio}, authtype none, intvl 1s, length 20`;

export const sections = {
  "21.1": [
    up("fail-link-off"), trace("pc", "10.0.2.10", "10.0.1.1", "10.0.12.2", "10.0.2.10"), pings(0.02, 500, "10.0.2.10", 5, 49), session("r1", "r2", "Error: Neighbor lost"), trace("pc", "10.0.2.10", "10.0.1.1", "10.0.13.3", "10.0.23.2", "10.0.2.10"),
    on("r1", "ip route", "10.0.2.0/24 via 10.0.13.3 dev eth2 proto bird metric 32"), wait(33), UP("r1", "r2"), trace("pc", "10.0.2.10", "10.0.1.1", "10.0.12.2", "10.0.2.10"), pings(0.1, 100, "10.0.2.10", 1, 9), pings(0.02, 200, "10.0.2.10", 0, 0), ["free -m | head -2"],
    wait(33), pings(0.02, 500, "10.0.2.10", 5, 49),
  ],
  "21.1-fix": [
    up("fail-typed-route", "typed-route"), checks(OLD1), on("pc", "ping -c 3 -W 1 10.7.2.10", "3 packets transmitted, 0 received, 100% packet loss"),
    on("r1", "ip route", lines("10.7.1.0/24 dev eth0 proto kernel scope link src 10.7.1.1", "10.7.2.0/24 via 10.7.13.3 dev eth2 proto bird metric 32", "10.7.13.0/24 dev eth2 proto kernel scope link src 10.7.13.1")),
    on("r2", "ip route", lines("10.7.1.0/24 via 10.7.12.1 dev eth1", "10.7.1.0/24 via 10.7.23.3 dev eth2 proto bird metric 32", "10.7.2.0/24 dev eth0 proto kernel scope link src 10.7.2.1", "10.7.12.0/24 dev eth1 proto kernel scope link src 10.7.12.2", "10.7.23.0/24 dev eth2 proto kernel scope link src 10.7.23.2")),
    ...everywhere(EVERY, ["ping -q -i 0.02 -c 500 10.0.2.10", "birdc show protocols r2", "traceroute -n -q 1 -w 1 10.0.2.10"]), checks(OLD1),
    on("r2", TYPED, NONE), checks(OK1), trace("pc", "10.7.2.10", "10.7.1.1", "10.7.13.3", "10.7.23.2", "10.7.2.10"),
    // The link on in place of the route deleted, and off again.
    on("r1", "ip link set eth1 up", NONE), wait(6), checks(but(OK1, "r2-has-the-route-of-bird", "link12-is-off")),
  ],
  "21.1-more": [
    // Without an address, ip takes the typed route: it has the lower metric. Then BIRD's route deleted, and typed routes in its place.
    up("fail-typed-route", "typed-route"), on("r2", "ip route del 10.7.1.0/24", NONE), checks(OK1), on("r2", "ip route del 10.7.1.0/24", NONE), checks(but(OK1, "pc-reaches-server", "r2-has-the-route-of-bird")),
    on("r2", "ip route add 10.7.1.0/24 via 10.7.23.3", NONE), checks(but(OLD1, "pc-reaches-server", "r2-has-the-route-of-bird")), on("r1", "ip route add 10.7.12.0/24 via 10.7.13.3", NONE), checks(but(OLD1, "pc-reaches-server", "r2-has-the-route-of-bird", "nobody-typed-a-route-on-r1")),
    on("r3", "pkill bird", NONE), wait(2), checks(but(OLD1, "r2-has-the-route-of-bird", "nobody-typed-a-route-on-r1", "r3-runs-bird")),
  ],
  "21.2": [
    up("fail-silent-link"), file("r1", "r2", "local as 65001;", "neighbor 10.0.12.2 as 65002;", "ipv4 { import all; export all; };", "hold time 9;"), pings(0.1, 150, "10.0.2.10", 38, 100), session("r1", "r2", "BGP Error: Hold timer expired"),
    on("r1", "ip addr show dev eth1", /^3: eth1@if\d+: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP /), wait(33), UP("r1", "r2"), pings(0.1, 150, "10.0.2.10", 38, 100), session("r2", "r1", "BGP Error: Hold timer expired"),
  ],
  "21.2-fix": [
    up("fail-long-timer", "long-timer"), checks(OLD2), file("r1", "r2", "local as 65010;", "neighbor 10.7.12.2 as 65020;", "ipv4 { import all; export all; };", "hold time 90;"), file("r2", "r1", "local as 65020;", "neighbor 10.7.12.1 as 65010;", "ipv4 { import all; export all; };", "hold time 90;"),
    ...everywhere(EVERY, ["ping -q -i 0.1 -c 150 10.0.2.10", "birdc show protocols r2", "ip addr show dev eth1", "cat /etc/bird/r2.conf"]), checks(OLD2), pings(0.1, 150, "10.7.2.10", 110, 125),
    // The file is changed while the switch is broken: Check waits.
    change("r2", "r1", 90, 9), configure("r2", "Reconfiguration in progress"), checks(but(OK2, "r1-file-has-a-short-time")), pings(0.1, 150, "10.7.2.10", 38, 100), checks(but(OK2, "r1-file-has-a-short-time")),
  ],
  "21.2-more": [
    up("fail-long-timer", "long-timer"), change("r1", "r2", 90, 9), checks(but(OLD2, "r1-file-has-a-short-time")), configure("r1", "Reconfiguration in progress"), checks(but(OK2, "r2-file-has-a-short-time")),
    change("r1", "r2", 9, 2), configure("r1", "/etc/bird/r2.conf:4:12 Hold time must be in range 3-65535 or zero"), line("r1", "r2", 4, 2, 3), configure("r1"), checks(but(OK2, "r2-file-has-a-short-time")), line("r1", "r2", 4, 3, 0), configure("r1"), checks(OLD2),
    change("r1", "r2", "all", "none"), configure("r1"), wait(3), checks(but(OLD2, "r1-knows-two-ways")),
  ],
  "21.3": [
    up("fail-bfd"), file("r1", "r2", "local as 65001;", "neighbor 10.0.12.2 as 65002;", "ipv4 { import all; export all; };", "hold time 9;", "bfd on;"), file("r1", "bfd", 'interface "eth1" { interval 200 ms; multiplier 3; };'), bfd("r1", "10.0.12.2", "Up", "0.200", "0.600"),
    on("r1", "tcpdump -n -i eth1 -c 4 udp", /(\n[\d:.]+ IP 10\.0\.12\.[12]\.\d+ > 10\.0\.12\.[12]\.3784: BFDv1, Control, State Up, Flags: \[none\], length: 24){4}\n/), pings(0.1, 150, "10.0.2.10", 3, 29), bfd("r1", "10.0.12.2", "Down", "1.000", "0.000"), session("r1", "r2", "Error: BFD session down"), session("r2", "r1", "Error: BFD session down"),
    wait(33), bfd("r1", "10.0.12.2", "Up", "0.200", "0.600"), UP("r1", "r2"), pings(0.1, 150, "10.0.2.10", 3, 29),
  ],
  "21.3-fix": [
    up("fail-bfd-unheard", "one-side"), checks(OLD3), bfd("r1", "10.7.12.2", "Down", "1.000", "0.000"), bfd("r2"), UP("r1", "r2"), file("r2", "r1", "local as 65020;", "neighbor 10.7.12.1 as 65010;", "ipv4 { import all; export all; };", "hold time 9;", "bfd off;"),
    ...everywhere(EVERY, ["tcpdump -n -i eth1 -c 4 udp", "ping -q -i 0.1 -c 150 10.0.2.10", "birdc show bfd sessions", "birdc show protocols r2"]), checks(OLD3), pings(0.1, 150, "10.7.2.10", 38, 100),
    change("r2", "r1", "off", "on"), configure("r2"), checks(OK3), bfd("r1", "10.7.12.2", "Up", "0.200", "0.600"), bfd("r2", "10.7.12.1", "Up", "0.200", "0.600"), pings(0.1, 150, "10.7.2.10", 3, 29), checks(OK3),
  ],
  "21.3-more": [
    // The file alone; then a shorter hold time in place of BFD, and BFD off on both.
    up("fail-bfd-unheard", "one-side"), change("r2", "r1", "off", "on"), checks(but(OLD3, "r2-asks-for-bfd")), line("r2", "r1", 5, "on", "off"), change("r2", "r1", 9, 3), configure("r2"), checks(but(OLD3, "r2-keeps-its-times")),
    line("r1", "r2", 5, "on", "off"), configure("r1"), checks(but(OLD3, "r2-keeps-its-times", "r1-asks-for-bfd")),
  ],
  "21.4": [
    up("gateway-shared"), on("r1", `cat ${KEEPALIVED}`, lines("vrrp_instance office {", "  interface eth0", "  virtual_router_id 1", "  priority 200", "  advert_int 1", "  virtual_ipaddress {", "    10.0.1.1/24", "  }", "}")), eth0("r1", "10.0.1.2", "10.0.1.1"), eth0("r2", "10.0.1.3"),
    on("pc", "tcpdump -n -c 3 host 224.0.0.18", new RegExp(`(\\n[\\d:.]+ ${vrrp("10.0.1.2", 1, 200)}){3}\\n`)), ["on pc ip neigh > /tmp/before; m=$(on r1 cat /sys/class/net/eth0/address); grep \"^10.0.1.1 dev eth0 lladdr $m \" /tmp/before && echo r1-has-it", "r1-has-it"],
    pings(0.1, 100, "10.0.2.10", 25, 55), ["m=$(on r2 cat /sys/class/net/eth0/address); on pc ip neigh | grep \"^10.0.1.1 dev eth0 lladdr $m \" && echo r2-has-it", "r2-has-it"], eth0("r2", "10.0.1.3", "10.0.1.1"), wait(33), eth0("r2", "10.0.1.3"), eth0("r1", "10.0.1.2", "10.0.1.1"),
    on("r1", "pkill keepalived", NONE), wait(1), eth0("r2", "10.0.1.3", "10.0.1.1"), wait(2), on("r1", "keepalived", NONE), wait(5), eth0("r1", "10.0.1.2", "10.0.1.1"), eth0("r2", "10.0.1.3"), pings(0.1, 100, "10.0.2.10", 25, 55), wait(20), ["free -m | head -2"],
  ],
  "21.4-fix": [
    up("gateway-twice", "two-groups"), checks(OLD4), eth0("r1", "10.7.1.2", "10.7.1.1"), eth0("r2", "10.7.1.3", "10.7.1.1"), on("pc", "tcpdump -n -c 4 host 224.0.0.18", new RegExp(`(?=[^]*${vrrp("10.7.1.2", 5, 200)})(?=[^]*${vrrp("10.7.1.3", 15, 100)})`)),
    ...everywhere(["r1", "r2", "pc", "server"], ["tcpdump -n -c 3 host 224.0.0.18", "ip neigh", "ping -q -i 0.1 -c 100 10.0.2.10", "ip addr show dev eth0"]), checks(OLD4), on("r2", `sed -i s/15/5/ ${KEEPALIVED}`, NONE), checks(but(OLD4, "r2-file-has-5", "r2-file-has-15")), ...again("r2"), checks(OK4), eth0("r2", "10.7.1.3"),
    // Now r2 takes over: r1 goes, and comes back.
    on("r1", "pkill keepalived", NONE), wait(3), eth0("r2", "10.7.1.3", "10.7.1.1"), checks(but(OK4, "one-router-has-the-address", "r1-has-the-address", "one-group", "r1-runs-keepalived")), on("r1", "keepalived", NONE), wait(5), checks(OK4),
  ],
  "21.4-more": [
    // The number changed on r1 in place of r2 is right as well. Stopped again, and a priority changed.
    up("gateway-twice", "two-groups"), on("r1", `sed -i s/5/15/ ${KEEPALIVED}`, NONE), ...again("r1"), wait(5), checks({...OK4, "r1-file-has-5": false, "r1-file-has-15": true, "r2-file-has-5": false, "r2-file-has-15": true}),
    on("r2", "pkill keepalived", NONE), wait(2), checks({...OK4, "r1-file-has-5": false, "r1-file-has-15": true, "r2-file-has-5": false, "r2-file-has-15": true, "r2-runs-keepalived": false}),
  ],
  "21.4-by-hand": [
    up("gateway-twice", "two-groups"), on("r2", "ip addr del 10.7.1.1/24 dev eth0", NONE), wait(3), checks(but(OLD4)), on("r2", `sed -i s/100/50/ ${KEEPALIVED}`, NONE), ...again("r2"), wait(5), checks(but(OLD4, "r2-keeps-its-priority")),
  ],
  "task": [
    up("fail-task", "as-found"), checks(OLD5), bfd("r2", "10.7.12.1", "Down", "1.000", "0.000"), bfd("r1"), session("r3", "r2", ""), file("r2", "bfd", 'interface "eth1" { interval 2000 ms; multiplier 3; };'), pings(0.1, 100, "10.7.2.10", 65, 75), wait(33),
    ...mend.as, ...mend.typed, ...mend.slow, ...mend.off, wait(5), checks(OK5), back(true), wait(30), pings(0.1, 150, "10.7.2.10", 3, 20), wait(33), on("pc", "ping -O -i 0.2 -c 30 10.7.2.10", /\nno answer yet for icmp_seq=\d+\n/),
  ],
  "task-one-left": [
    // The conditions are enough and all needed: with one mistake left, the pc waits longer. First the typed route, then BFD.
    up("fail-task", "as-found"), ...mend.as, ...mend.slow, ...mend.off, wait(5), checks(but(OK5, "nobody-typed-a-route-on-r2")), back(false), wait(30), ...mend.typed, checks(OK5), line("r1", "r2", 5, "on", "off"), configure("r1"), checks(but(OK5, "r1-hears-its-neighbour", "r2-hears-its-neighbour", "r1-asks-for-bfd")), back(false),
  ],
  "task-other-numbers": [
    // A number on r2 changed in place of the one on r3, and an interval that is short enough and not the plan's.
    up("fail-task", "as-found"), change("r2", "r3", 65020, 65002), configure("r2"), ...mend.typed, ...mend.off, change("r2", "bfd", 2000, 300), configure("r2"), wait(6), checks(but(OK5, "r3-names-r2", "r2-has-the-planned-interval")),
  ],
  "task-slow": [
    up("fail-task", "as-found"), ...mend.as, ...mend.typed, ...mend.off, wait(8), checks(but(OK5, "r1-hears-its-neighbour", "r2-hears-its-neighbour", "r2-has-the-planned-interval")), bfd("r1", "10.7.12.2", "Up", "2.000", "6.000"), back(false),
  ],
  "task-no-second-way": [
    up("fail-task", "as-found"), ...mend.typed, ...mend.slow, ...mend.off, wait(5), session("r3", "r2", "BGP Error: Bad peer AS"), session("r2", "r3", "Received: Bad peer AS"), checks(but(OK5, "r1-knows-two-ways", "r2-knows-two-ways", "r3-names-r2")), back(false), wait(30), ...mend.as, checks(OK5),
  ],
};
