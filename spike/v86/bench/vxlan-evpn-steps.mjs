// The commands that chapter 28 (docs/chapters/vxlan-evpn.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the network must still be broken (issue #20).
export const tools = "bird-evpn";            // BIRD 2.20.1, as on the pages of this chapter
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
const pattern = x => esc(x).replace(/TIME/g, "\\d\\d:\\d\\d:\\d\\d\\.\\d+").replace(/NUM/g, "\\d+").replace(/MS/g, "[\\d.]+ ms");
const lines = (...l) => new RegExp("^" + l.map(pattern).join(" *\\n") + " *$");
// These lines are all in the output, in any order, and those of absent are not.
const has = (present, absent = []) => new RegExp("^" + present.map(l => `(?=(?:[^]*\\n)?${pattern(l)} *(?:\\n|$))`).join("") + absent.map(l => `(?![^]*${pattern(l)})`).join("") + "[^]*$");
const READY = "BIRD 2.20.1 ready.", READING = "Reading configuration from /etc/bird/bird.conf";
const change = (host, from, to) => on(host, `sed -i s/${from}/${to}/ /etc/bird/net20.conf`, NONE);
const configure = host => on(host, "birdc configure", lines(READY, READING, "Reconfigured")), restart = host => on(host, "birdc restart net20", lines(READY, "net20: restarted"));
const start = host => on(host, "bird", NONE), stop = host => on(host, "pkill bird", NONE);
const add = (host, address, dev = "lo") => on(host, `ip addr add ${address} dev ${dev}`, NONE), del = (host, address, dev = "lo") => on(host, `ip addr del ${address} dev ${dev}`, NONE);
const port = (host, state, dev = "eth0") => on(host, `ip link set ${dev} ${state}`, NONE);
const reply = (host, address) => on(host, `ping -c 1 ${address}`, `64 bytes from ${address}: icmp_seq=1 ttl=64`), silent = (host, address) => on(host, `ping -c 1 -W 1 ${address}`, "0 received");
// The table of a leaf's tunnel: Z is the line for broadcasts, and mac(n) that of a host.
const Z = leaf => `00:00:00:00:00:00 dst ${leaf} self extern_learn permanent`, mac = (n, leaf) => `02:00:00:00:00:${n} dst ${leaf} self extern_learn permanent`;
const tunnel = (host, n, present, absent) => on(host, `bridge fdb show dev vxlan${n}`, has(present, absent));
const learned = (n, dev, br = 10) => `02:00:00:00:00:${n} dev ${dev} master br${br}`, told = (n, br = 10) => `02:00:00:00:00:${n} dev vxlan${br} extern_learn master br${br}`;
// The news in BIRD: about a host behind another leaf, about one behind this leaf, and about a leaf.
const about = (n, leaf, net, as) => `evpn mac ${leaf}:${net} 0 02:00:00:00:00:${n} * unicast [spine1 TIME] * (100/?) [AS${as}i]`;
const own = (n, leaf, net) => `evpn mac ${leaf}:${net} 0 02:00:00:00:00:${n} * mpls ${net}  [net${net} TIME] * (120)`;
const imet = (leaf, net, as, from) => `evpn imet ${leaf}:${net} 0 ${leaf}  [spine1 TIME from ${from}] * (100) [AS${as}i]`;
const news = (host, present, absent) => on(host, "birdc show route table evpntab", has(present, absent));
const table = (...l) => lines(...l);
const page = (rack, year) => on("pc", "wget -qO - 10.7.5.50", lines(`app in rack ${rack}: the timetable of ${year} year`));

const LEAVES = ["leaf1", "leaf2", "leaf3"], FABRIC = ["spine1", ...LEAVES], RUN = FABRIC.map(h => `${h}-runs-bird`);
const REST = [...LEAVES.flatMap(l => [`${l}-has-its-planned-address`, `${l}-keeps-its-files`, `${l}-keeps-its-cable`]), "spine1-is-as-it-was", "pc-keeps-its-address", ...RUN];
const PORTS = ["new-copy-is-on", "pc-port-is-on", "leaf2-is-still-there", "leaf3-is-still-there"], APP = ["app-is-at-one-leaf", "pc-gets-the-new-page", "old-copy-is-off"];
const OLD1 = {...all(["leaf3-is-known", "pc-reaches-server", "leaf3-has-the-address"], false), ...all(REST), "leaf3-has-its-planned-address": false}, OK1 = all(Object.keys(OLD1));
const OLD2 = {...all(["leaf3-knows-the-others", "pc-reaches-server", "leaf1-knows-the-others", "leaf3-file-is-right"], false), ...all(REST)}, OK2 = all(Object.keys(OLD2));
const OLD3 = {...all(APP, false), ...all([...PORTS, ...REST])}, OK3 = all(Object.keys(OLD3));
const OLD4 = {...all([...APP, "leaf3-knows-the-others", "leaf3-file-is-right"], false), ...all([...PORTS, ...REST]), "leaf3-is-still-there": false, "leaf3-has-its-planned-address": false}, OK4 = all(Object.keys(OLD4));
// What the page of 28.3 runs before its command: vm goes back to rack 1, and when leaf3 knows that, to rack 2. As in lesson.mjs.
const knows = leaf => `for i in $(seq 40); do on leaf3 bridge fdb show dev vxlan10 | grep -q "^02:00:00:00:00:32 dst 10.255.0.${leaf} " && break; sleep 0.2; done`;
const MOVE = [`{ on leaf1 ip link set eth0 up; on leaf2 ip link set eth0 down; on vm sh /etc/vm/move 1; ${knows(1)}; on leaf2 ip link set eth0 up; on leaf1 ip link set eth0 down; on vm sh /etc/vm/move 2; ${knows(2)}; } >/dev/null 2>&1`, NONE];
const MOVED = tunnel("leaf3", 10, [Z("10.255.0.1"), Z("10.255.0.2"), mac(32, "10.255.0.2")], [mac(32, "10.255.0.1")]);
const address3 = [del("leaf3", "10.255.7.33/32"), add("leaf3", "10.255.7.3/32")], file3 = [change("leaf3", 30, 20), configure("leaf3"), restart("leaf3")];

export const sections = {
  "28.1": [
    up("evpn-two-racks"), on("spine1", "ip route", table("10.0.11.0/24 dev eth0 proto kernel scope link src 10.0.11.1", "10.0.12.0/24 dev eth1 proto kernel scope link src 10.0.12.1", "10.255.0.1 via 10.0.11.2 dev eth0 proto bird metric 32", "10.255.0.2 via 10.0.12.2 dev eth1 proto bird metric 32")),
    [`for i in 1 2 3; do on spine1 tcpdump -n -c 2 udp 2>/dev/null; done`, new RegExp(pattern("IP 10.255.0.1.NUM > 10.255.0.2.4789: VXLAN, flags [I] (0x08), vni 10") + "\\n" + pattern("IP 10.0.5.10 > 10.0.5.20: ICMP echo request, id NUM, seq NUM, length 64"))],
    on("leaf1", "ip addr", "    inet 10.255.0.1/32 scope global lo"), on("leaf1", "ip -d link show vxlan10", /vxlan id 10 local 10\.255\.0\.1 [^\n]*dstport 4789 nolearning/), on("pc", "traceroute -n 10.0.5.20", lines("traceroute to 10.0.5.20 (10.0.5.20), 30 hops max, 60 byte packets", " 1  10.0.5.20  MS  MS  MS")),
    on("spine1", "ping -c 1 10.0.5.10", "ping: connect: Network is unreachable"), reply("pc", "10.0.5.20"), ["free -m | head -2"],
  ],
  "28.1-fix": [
    up("evpn-lost-rack", "no-own-address"), checks(OLD1), on("spine1", "ip route", has(["10.255.7.1 via 10.7.11.2 dev eth0 proto bird metric 32", "10.255.7.2 via 10.7.12.2 dev eth1 proto bird metric 32"], ["10.255.7.3"])), on("leaf3", "ip addr show dev lo", /^(?=[^]*inet 127\.0\.0\.1\/8)(?![^]*10\.255)/), on("pc", "ping -c 1 10.7.5.20", "From 10.7.5.10 icmp_seq=1 Destination Host Unreachable"),
    ...everywhere(["pc", ...FABRIC], ["ip route", "tcpdump -n -c 2 udp", "traceroute -n 10.0.5.20", "ping -c 1 10.0.5.10"]), checks(OLD1), add("leaf3", "10.255.7.3/32"), checks(OK1), reply("pc", "10.7.5.20"),
  ],
  "28.1-more": [
    // Without /32; another prefix; beside another address; on another interface; a way typed by hand.
    up("evpn-lost-rack", "no-own-address"), add("leaf3", "10.255.7.3"), checks(OK1), del("leaf3", "10.255.7.3/32"), add("leaf3", "10.255.7.3/24"), checks(but(OLD1, "leaf3-has-the-address")), del("leaf3", "10.255.7.3/24"), add("leaf3", "10.255.7.13/32"), checks(OLD1), add("leaf3", "10.255.7.3/32"), checks(but(OK1, "leaf3-has-its-planned-address")),
    del("leaf3", "10.255.7.13/32"), checks(OK1), del("leaf3", "10.255.7.3/32"), add("leaf3", "10.255.7.3/32", "eth1"), on("spine1", "ip route add 10.255.7.3 via 10.7.13.2", NONE), checks(but(OLD1, "leaf3-has-the-address", "leaf3-keeps-its-cable", "spine1-is-as-it-was")),
  ],
  "28.2": [
    up("evpn-quiet-rack"), on("leaf1", "bridge fdb show dynamic", /^(?=[^]*02:00:00:00:00:14 dev vxlan10 extern_learn master br10)(?=[^]*02:00:00:00:00:1e dev vxlan10 extern_learn master br10)(?:[^\n]*\n?){2}$/), tunnel("leaf1", 10, [Z("10.255.0.2"), mac(14, "10.255.0.2"), mac("1e", "10.255.0.2")]),
    news("leaf1", [about(14, "10.255.0.2", 10, 65002), about("1e", "10.255.0.2", 10, 65002), "\tvia 10.0.11.1 on eth1 mpls 10", imet("10.255.0.2", 10, 65002, "10.0.11.1")]), on("leaf1", "cat /etc/bird/net10.conf", lines("vni 10;", "route target (rt, 65000, 10);")),
    reply("pc", "10.0.5.20"), wait(1), on("leaf2", "bridge fdb show dynamic", has([learned(14, "eth0"), learned("1e", "eth2"), told("0a")])), news("leaf1", [own("0a", "10.255.0.1", 10)]), on("leaf1", "bridge fdb show dynamic", has([learned("0a", "eth0"), told(14), told("1e")])), ["free -m | head -2"],
  ],
  "28.2-fix": [
    up("evpn-other-target", "wrong-target"), checks(OLD2), tunnel("leaf1", 20, [Z("10.255.7.2")], ["10.255.7.3"]), tunnel("leaf3", 20, [], ["dst"]), on("leaf3", "cat /etc/bird/net20.conf", lines("vni 20;", "route target (rt, 65000, 200);")), on("leaf1", "cat /etc/bird/net20.conf", lines("vni 20;", "route target (rt, 65000, 20);")), silent("pc", "10.7.5.20"),
    ...everywhere(["pc", ...FABRIC], ["bridge fdb show dynamic", "bridge fdb show dev vxlan10", "cat /etc/bird/net10.conf", "birdc show route table evpntab", "ping -c 1 10.0.5.20"]), checks(OLD2),
    change("leaf3", 200, 20), checks(but(OLD2, "leaf3-file-is-right")), configure("leaf3"), wait(3), checks(but(OK2, "leaf1-knows-the-others")), restart("leaf3"), checks(OK2), reply("pc", "10.7.5.20"),
  ],
  "28.2-more": [
    // BIRD stopped and started; the others made to fit; a mark of nobody.
    up("evpn-other-target", "wrong-target"), change("leaf3", 200, 20), stop("leaf3"), wait(1), start("leaf3"), wait(4), checks(OK2), change("leaf3", 65000, 65001), configure("leaf3"), restart("leaf3"), wait(1), checks(OLD2),
    up("evpn-other-target", "wrong-target"), ...["leaf1", "leaf2"].flatMap(h => [on(h, "sed -i s/,.20/,200/ /etc/bird/net20.conf", NONE), configure(h), restart(h)]), wait(2), checks(but(OLD2, "pc-reaches-server", "leaf1-knows-the-others", "leaf1-keeps-its-files", "leaf2-keeps-its-files")),
  ],
  "28.3": [
    up("evpn-moving-host"), wait(4), tunnel("leaf3", 10, [mac(32, "10.255.0.1")]), MOVE, MOVED, reply("pc", "10.0.5.50"),
    port("leaf1", "up"), on("vm", "sh /etc/vm/move 1", NONE), wait(2), news("leaf3", [about(32, "10.255.0.1", 10, 65001), about(32, "10.255.0.2", 10, 65002)]), silent("pc", "10.0.5.50"), port("leaf2", "down"), wait(3), reply("pc", "10.0.5.50"), MOVE, MOVED, MOVE, MOVED,
    // The time of the move: under 0.2 s when nothing else runs, and more beside other guests. Then an old port that stays on.
    MOVE, [`on leaf1 ip link set eth0 up; on leaf2 ip link set eth0 down; on vm sh /etc/vm/move 1; a=$(date +%s%N); ${knows(1)}; echo $((($(date +%s%N) - a) / 1000000)) ms`, /^[12]?\d{1,3} ms$/],
    port("leaf2", "up"), on("vm", "sh /etc/vm/move 2", NONE), wait(20), tunnel("leaf3", 10, [mac(32, "10.255.0.1")]), on("leaf1", "ip link set br10 type bridge ageing_time 1000", NONE), wait(12), tunnel("leaf3", 10, [mac(32, "10.255.0.2")]),
  ],
  "28.3-fix": [
    up("evpn-old-copy", "two-copies"), checks(OLD3), page(3, "last"), news("leaf1", [about(32, "10.255.7.2", 20, 65020), about(32, "10.255.7.3", 20, 65030)]),
    ...everywhere(["pc", ...FABRIC], ["bridge fdb show dev vxlan10", "ping -c 1 10.0.5.50", "sh /etc/vm/move 1", "birdc show route table evpntab", "ip link set eth0 up"]), checks(OLD3), port("leaf3", "down"), checks(OK3), page(2, "this"),
  ],
  "28.3-more": [
    // The port out of the switch; the new copy off; BIRD stopped; the cable of the leaf off.
    up("evpn-old-copy", "two-copies"), on("leaf3", "ip link set eth0 nomaster", NONE), checks(OK3), on("leaf3", "ip link set eth0 master br20", NONE), port("leaf2", "down"), wait(4), checks(but(OLD3, "new-copy-is-on")),
    port("leaf2", "up"), port("leaf1", "down"), wait(4), checks(but(OLD3, "pc-port-is-on")),
  ],
  "28.3-switch-off": [
    up("evpn-old-copy", "two-copies"), port("leaf3", "down", "br20"), wait(3), checks(but(OK3, "leaf3-keeps-its-cable")), port("leaf3", "up", "br20"), wait(4), checks(but(OLD3, "pc-gets-the-new-page")),   // leaf2 has the older news now
    stop("leaf3"), wait(2), checks({...but(OK3, "old-copy-is-off", "leaf3-is-still-there", "leaf3-runs-bird")}), start("leaf3"), wait(4), port("leaf3", "down", "eth1"), wait(12), checks(but(OK3, "old-copy-is-off", "leaf3-is-still-there", "leaf3-keeps-its-cable")),
  ],
  "task": [
    up("evpn-task", "half-joined"), checks(OLD4), page(2, "last"), on("spine1", "ip route", "10.255.7.33 via 10.7.13.2 dev eth2 proto bird metric 32"), ...address3, ...file3, checks(but(OK4, ...APP)), port("leaf2", "down"), checks(OK4), page(3, "this"), port("leaf3", "down"), wait(1), checks(but(OK4, "app-is-at-one-leaf", "pc-gets-the-new-page", "new-copy-is-on")), port("leaf3", "up"), wait(4), checks(OK4), port("leaf1", "down"), wait(1), checks(but(OK4, "pc-gets-the-new-page", "pc-port-is-on")), port("leaf1", "up"), wait(1), checks(OK4),
    on("leaf1", "ip -d link show br20", "ageing_time 30000 "), on("leaf1", "ip link set br20 type bridge ageing_time 1000", NONE), on("leaf1", "ip -d link show br20", "ageing_time 1000 "), ["free -m | head -2"],
  ],
  // Each repair left out, one at a time.
  "task-address-left": [up("evpn-task", "half-joined"), ...file3, port("leaf2", "down"), wait(2), checks(but(OK4, "app-is-at-one-leaf", "pc-gets-the-new-page", "leaf3-has-its-planned-address"))],
  "task-target-left": [up("evpn-task", "half-joined"), ...address3, port("leaf2", "down"), wait(2), checks(but(OK4, "app-is-at-one-leaf", "pc-gets-the-new-page", "leaf3-file-is-right", "leaf3-knows-the-others", "leaf3-is-still-there"))],
  "task-restart-left": [up("evpn-task", "half-joined"), ...address3, change("leaf3", 30, 20), checks(but(OLD4, "leaf3-has-its-planned-address", "leaf3-file-is-right")), configure("leaf3"), port("leaf2", "down"), wait(2), checks(but(OK4, "leaf3-is-still-there"))],
};
