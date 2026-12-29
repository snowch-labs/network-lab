// The commands of the project of Part 4 (docs/projects/three-networks.md), and the checks of each step in the states that a
// learner can reach, for first-network.mjs --steps. Each step: [command, what its output must contain (text or a
// pattern; optional)]. The network is built once (before), and every section starts from there.
const sh = (...faults) => [`for f in ${faults.join(" ")}; do sh /root/scn/three-networks/faults/$f.apply.sh || exit; done`, `fault '${faults.at(-1)}' applied`];
const NORTH = ["r1", "r2", "r3"], ROUTERS = [...NORTH, "r4", "r5"];
const each = (hosts, name) => hosts.map(host => `${host}-${name}`), OUTER = ["r2", "r3", "r4", "r5"], ENDS = ["r4", "r5"];
// What has to be right on some routers, at every step.
const usual = hosts => [...each(hosts, "files-can-be-read"), ...each(hosts, "uses-its-files"), ...hosts.map(host => `nobody-typed-a-route-on-${host}`)];
const OSPF = ["r1-has-its-neighbours", "r3-has-its-neighbours", "r1-spares-the-old-line", "r3-spares-the-old-line"], SPARES = OSPF.slice(2);
const SESSIONS = each(["r1", "r2", "r3", "r5"], "has-its-sessions");
const INSIDE = each(NORTH, "names-its-inside-neighbours"), NAMES = [...INSIDE, "r2-names-r4", "r3-names-r5", ...each(ENDS, "names-its-neighbours")];
const EAST = ["north-goes-through-east", "south-goes-through-east"], WAYS = [...EAST, "r3-spares-the-satellite", "south-has-the-spare-ways"];
const TELLS = ["r4-keeps-its-numbers", ...each(OUTER, "tells-the-right-networks")], GUARDS = each(OUTER, "guards-its-doors"), TAKES = each(OUTER, "takes-the-others");
const HEARS = ["r4-hears-r5", "r5-hears-r4"], ASKS = each(ENDS, "asks-for-bfd"), TIMES = ["notices-within-a-second", "sends-at-most-five", "forgives-one-packet"].flatMap(name => each(ENDS, name));
const COPIES = ["copies-stay-off-the-satellite", "others-may-use-the-satellite", "copies-arrive"], REACH = ["pc-reaches-server", "archive-reaches-server"];
// The checks of a step in the order in which the page runs them: those that wait come first. All have to pass, but for the second list, which only
// chooses a hint.
export const STEPS = {
  1: [[...OSPF, ...usual(NORTH)], ["r1-shares-the-old-line", "r3-shares-the-old-line"]],
  2: [[...SESSIONS, ...OSPF, ...usual(ROUTERS), ...NAMES, ...REACH, "pc-reaches-archive"], []],
  3: [[...SESSIONS, ...OSPF, ...usual(ROUTERS), ...NAMES, ...TELLS, ...WAYS, ...REACH], []],
  4: [[...SESSIONS, "false-route-is-gone", ...OSPF, ...usual(ROUTERS), ...NAMES, ...TELLS, ...GUARDS, ...TAKES, ...WAYS, "pc-reaches-r1", ...REACH], []],
  5: [[...HEARS, ...SESSIONS, ...OSPF, ...usual(ROUTERS), ...NAMES, "r4-keeps-its-numbers", ...each(OUTER, "filters-are-right"), ...ASKS, ...TIMES, ...COPIES, ...WAYS, ...REACH], []],
};
// A router whose new files BIRD cannot read, or has not read. The checks that wait do not wait for it, and fail.
const OF = {r1: ["r1-has-its-sessions", "r1-has-its-neighbours", "r1-spares-the-old-line"], r2: ["r2-has-its-sessions"], r3: ["r3-has-its-sessions", "r3-has-its-neighbours", "r3-spares-the-old-line"], r4: [], r5: ["r5-has-its-sessions"]};
const unread = (...hosts) => hosts.flatMap(host => [`${host}-uses-its-files`, ...OF[host]]), unfilled = (...hosts) => [...each(hosts, "files-can-be-read"), ...unread(...hosts)];
// want: {name: false or true} for the checks that do not have their usual result (pass, and for a hint check fail); null is either.
const check = (step, want = {}) => {
  const [must, hint] = STEPS[step], names = [...must, ...hint];
  for (const name of Object.keys(want)) if (!names.includes(name)) throw new Error(`step ${step} has no check ${name}`);
  const line = names.map(name => `${name}=${want[name] === null ? "(pass|fail)" : (want[name] ?? must.includes(name)) ? "pass" : "fail"}`).join(" ");
  return [`s=$(date +%s%3N); LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")} | tee /tmp/check | tr ' ' '\\n' | grep -v =pass; echo took $(( $(date +%s%3N) - s )) ms; cat /tmp/check`, new RegExp(`LAB-CHECK ${line}(\\s|$)`)];
};
const off = (...names) => Object.fromEntries(names.map(name => [name, false])), on = (...names) => Object.fromEntries(names.map(name => [name, true])), either = (...names) => Object.fromEntries(names.map(name => [name, null]));
const cmd = (host, ...commands) => [commands.map(command => `on ${host} "${command}"`).join("; ")];
const set = (host, file, ...changes) => [changes.map(change => `on ${host} "sed -i ${change} /etc/bird/${file}"`).join("; ")];
const configure = (...hosts) => [hosts.map(host => `on ${host} "birdc configure"`).join("; "), /Reconfigured|Reconfiguration in progress/];
const trace = (host, to, ...hops) => [`on ${host} traceroute -n -q 1 -w 1 ${to}`, new RegExp(hops.map((hop, n) => `\\n ?${n + 1}  ${hop.replaceAll(".", "\\.")} .*`).join(""))];
const LONG = ["10.7.1.1", "10.7.12.2", "10.7.24.4", "10.7.45.5", "10.7.5.10"], SATELLITE = ["10.7.1.1", "10.7.12.2", "10.7.23.3", "10.7.35.5", "10.7.5.10"];
const UP2 = ["done-1", "begin-2"], UP3 = [...UP2, "done-2", "begin-3"], UP4 = [...UP3, "done-3", "begin-4"], UP5 = [...UP4, "done-4", "begin-5"];
const SETTLE = ["sleep 12"];
export const before = [["lab-up three-networks", "LAB-UP three-networks"]];
export const sections = {
  "1 costs": [
    // The answer. Then costs that are not right: the sum of the way round is the same as that of the old line.
    set("r1", "ospf.conf", "4s/COST/100/", "s/COST/10/"), cmd("r1", "bird"), set("r2", "ospf.conf", "s/COST/10/"), cmd("r2", "bird"), set("r3", "ospf.conf", "2s/COST/100/", "s/COST/10/"), cmd("r3", "bird"),
    check(1), trace("r1", "10.7.0.3", "10.7.12.2", "10.7.0.3"), trace("r3", "10.7.0.1", "10.7.23.2", "10.7.0.1"),
    set("r1", "ospf.conf", "s/100/20/"), configure("r1"), check(1, {...off("r1-spares-the-old-line"), ...on("r1-shares-the-old-line")}),
    set("r1", "ospf.conf", "4s/20/21/"), check(1, {...off("r1-uses-its-files", ...OF.r1.slice(1)), ...on("r1-shares-the-old-line")}), configure("r1"), check(1),
    // The old line off is no way to spare it.
    cmd("r1", "ip link set eth2 down"), ["sleep 6"], check(1, off("r1-has-its-neighbours", "r3-has-its-neighbours")), cmd("r1", "ip link set eth2 up"), SETTLE, check(1),
  ],
  "1 wrong": [
    check(1, off(...OSPF, ...each(NORTH, "files-can-be-read"), ...each(NORTH, "uses-its-files"))),
    ["on r1 bird", /ospf\.conf:3:\d+ syntax error/],
    // One cost everywhere: the straight line wins.
    ...NORTH.flatMap(host => [set(host, "ospf.conf", "s/COST/10/"), cmd(host, "bird")]), SETTLE, trace("r1", "10.7.0.3", "10.7.0.3"), check(1, off(...SPARES)),
    // One end of the old line only.
    set("r1", "ospf.conf", "4s/10/100/"), configure("r1"), check(1, off("r3-spares-the-old-line")), trace("r3", "10.7.1.10", "10.7.13.1"),
    cmd("r3", "pkill bird"), ["sleep 1"], check(1, off("r3-uses-its-files", ...OF.r3.slice(1), "r1-has-its-neighbours")),
  ],
  "1 to 2": [
    sh(...UP2), ["on r4 birdc show protocols", /r5 +BGP .*Established/], check(2, {...off(...SESSIONS, ...OSPF, ...INSIDE, "r2-names-r4", "r3-names-r5", ...each(NORTH, "files-can-be-read"), ...each(NORTH, "uses-its-files"), "pc-reaches-server", "pc-reaches-archive")}),
    ["on r2 birdc configure", /syntax error/],
    // The inside sessions of r2 with a number of another network.
    ["on r1 'sed -i s/NUMBER/65010/ /etc/bird/r*.conf'"], set("r2", "r4.conf", "s/ADDRESS/10.7.24.4/"), ["on r2 'sed -i s/NUMBER/65020/ /etc/bird/r*.conf'"],
    set("r3", "r5.conf", "s/ADDRESS/10.7.35.5/", "s/NUMBER/65030/"), ["on r3 'sed -i s/NUMBER/65010/ /etc/bird/r*.conf'"], configure("r1", "r2", "r3"),
    check(2, {...off("r1-has-its-sessions", "r2-has-its-sessions", "r3-has-its-sessions", "r2-names-its-inside-neighbours"), ...either("pc-reaches-server", "pc-reaches-archive")}),
    set("r2", "r1.conf", "s/65020/65010/"), set("r2", "r3.conf", "s/65020/65010/"), configure("r2"), check(2),
    ["on pc ping -c 1 10.7.4.10", "1 received"], trace("pc", "10.7.5.10", ...SATELLITE), ["on r1 birdc show route for 10.7.4.10", /\[r2 [\d:.]+ from 10\.7\.0\.2\] \* \(100\/10\) \[AS65020i\]\n\tvia 10\.7\.12\.2 on eth1/],
  ],
  "2 other ways": [
    // BIRD started again in place of birdc configure, and the wrong number for South.
    sh(...UP2), ["on r1 'sed -i s/NUMBER/65010/ /etc/bird/r*.conf; pkill bird; sleep 1; bird'"], ["on r2 'sed -i s/NUMBER/65020/ /etc/bird/r4.conf; sed -i s/ADDRESS/10.7.24.4/ /etc/bird/r4.conf; sed -i s/NUMBER/65010/ /etc/bird/r*.conf; birdc configure'"],
    ["on r3 'sed -i s/NUMBER/65020/ /etc/bird/r5.conf; sed -i s/ADDRESS/10.7.35.5/ /etc/bird/r5.conf; sed -i s/NUMBER/65010/ /etc/bird/r*.conf; birdc configure'"],
    SETTLE, check(2, off("r3-has-its-sessions", "r5-has-its-sessions", "r3-names-r5")), ["on r3 birdc show protocols r5", /BGP +--- +start /],
    set("r3", "r5.conf", "s/65020/65030/"), configure("r3"), check(2),
    // An inside line breaks: the sessions go on over the old line.
    cmd("r1", "ip link set eth1 down"), ["sleep 8; on r1 birdc show protocols", /r2 +BGP .*Established[^]*r3 +BGP .*Established/], ["on pc ping -c 1 10.7.4.10", "1 received"],
  ],
  "2 to 3": [
    sh(...UP3), ["sleep 4; on r4 ip route", /10\.7\.12\.0\/24 via 10\.7\.24\.2/], check(3, off(...unfilled("r2", "r3", "r5"), "r2-tells-the-right-networks", "r3-tells-the-right-networks", "r5-tells-the-right-networks", ...WAYS.slice(0, 3))),
    // The filters are right, and no number has changed: both sides use the satellite.
    set("r2", "r4.conf", "s/OTHER/10.7.5.0/"), set("r3", "r5.conf", "s/OTHER/10.7.4.0/"), ["on r5 'sed -i s/OWN/10.7.5.0/ /etc/bird/r*.conf'"], configure("r2", "r3", "r5"),
    check(3, off(...WAYS.slice(0, 3))), trace("archive", "10.7.1.10", "10.7.5.1", "10.7.35.3"),
    // North alone: the replies still cross the satellite.
    set("r2", "r4.conf", "s/100/200/"), configure("r2"), check(3, off("south-goes-through-east")), trace("pc", "10.7.5.10", ...LONG),
    set("r5", "r4.conf", "s/100/200/"), configure("r5"), check(3), ["on r2 birdc show route export r4", /^(?![^]*10\.7\.5\.0)[^]*10\.7\.1\.0\/24/], trace("archive", "10.7.1.10", "10.7.5.1", "10.7.45.4", "10.7.24.2", "10.7.12.1", "10.7.1.10"),
    ["on r3 birdc show route for 10.7.5.10", /\[r2 [\d:.]+ from 10\.7\.0\.2\] \* [^]*\[r5 /],
  ],
  "3 other ways": [
    // A lower number for the satellite, in place of a higher one for the other way.
    sh(...UP3), set("r2", "r4.conf", "s/OTHER/10.7.5.0/"), set("r3", "r5.conf", "s/OTHER/10.7.4.0/", "s/100/50/"), ["on r5 'sed -i s/OWN/10.7.5.0/ /etc/bird/r*.conf; sed -i s/100/50/ /etc/bird/r3.conf'"], configure("r2", "r3", "r5"), check(3),
    // Wrong: the neighbour's own network in place of the other one, and South announces a network of North.
    set("r2", "r4.conf", "s/7.5.0/7.4.0/"), set("r3", "r5.conf", "s/7.4.0/7.5.0/"), configure("r2", "r3"), check(3, off("r2-tells-the-right-networks", "r3-tells-the-right-networks", "south-has-the-spare-ways")),
    set("r2", "r4.conf", "s/7.4.0/7.5.0/"), set("r3", "r5.conf", "s/7.5.0/7.4.0/"), configure("r2", "r3"),
    set("r5", "r3.conf", "s/7.5.0/7.1.0/"), configure("r5"), check(3, off("r5-tells-the-right-networks", "r3-spares-the-satellite")), set("r5", "r3.conf", "s/7.1.0/7.5.0/"), configure("r5"),
  ],
  "3 refused ways": [
    // The way over the satellite refused in place of a lower number, at both ends. Then another number on r4, which may do nothing until an emergency.
    sh(...UP3, "done-3"), ["sleep 5"], set("r3", "r5.conf", "5s/accept/reject/"), configure("r3"), check(3, off("r3-spares-the-satellite")), set("r3", "r5.conf", "5s/reject/accept/"), configure("r3"),
    set("r5", "r3.conf", "5s/accept/reject/"), configure("r5"), check(3, off("south-has-the-spare-ways")), set("r5", "r3.conf", "5s/reject/accept/"), configure("r5"),
    // A comment that has a filter in it, above one that lets everything out, does not hide it. A comment at a right filter changes nothing, and begin-4 finds its place.
    [`on r5 "sed -i '4s|^|# ipv4 { import all; export where net = 10.7.5.0/24; };\\\\n|; 8s/reject/accept/' /etc/bird/r4.conf"`], configure("r5"), ["on r5 cat -n /etc/bird/r4.conf", /4\t# ipv4 \{ import all; export where net = 10\.7\.5\.0\/24; \};\n +5\tipv4 \{ import filter \{[^]*9\t  accept;/], check(3, off("r5-tells-the-right-networks")),
    [`on r5 "sed -i '4d; 5s|$| # take everything|; 9s/accept/reject/' /etc/bird/r4.conf"`], configure("r5"), ["on r5 cat -n /etc/bird/r4.conf", /4\tipv4 \{ import filter \{ # take everything\n[^]*8\t  reject;/], check(3),
    // A run of the filters that was cut off leaves its BIRD behind. The next run ends it.
    ["on r5 'sh /etc/lab/filters export /etc/bird/r4.conf; cd /run; bird -c asked.conf -s asked.ctl -P asked.pid; echo left $(pgrep bird | wc -l); sh /etc/lab/filters export /etc/bird/r3.conf; echo now $(pgrep bird | wc -l)'", /left 2\n[^]*10\.7\.5\.0\/24\n[^]*now 1$/],
    set("r4", "r2.conf", "s/100/200/"), configure("r4"), check(3, {...off("r4-keeps-its-numbers"), ...either("north-goes-through-east", "r3-spares-the-satellite")}), set("r4", "r2.conf", "s/200/100/"), configure("r4"), check(3),
    // r2 takes only what belongs to East and South. That is right, and then the false route does not get in: begin-4 says so, and the page builds step 4 anew.
    [`on r2 "sed -i '5s|accept|if net ~ [ 10.7.4.0/24, 10.7.5.0/24 ] then accept|' /etc/bird/r4.conf"`], configure("r2"), check(3), ["sh /root/scn/three-networks/faults/begin-4.apply.sh; echo ended with $?", /ended with [1-9]/],
  ],
  "3 the satellite off": [
    // That is no way to spare it, and a typed route is no way either.
    sh(...UP3, "done-3"), cmd("r5", "ip link set eth1 down"), ["sleep 11"], check(3, off("r3-has-its-sessions", "r5-has-its-sessions", "r3-spares-the-satellite", "south-has-the-spare-ways")), cmd("r5", "ip link set eth1 up"), SETTLE, check(3),
    cmd("r3", "ip route add 10.7.5.0/24 via 10.7.23.2"), check(3, off("nobody-typed-a-route-on-r3")),
  ],
  "3 to 4": [
    sh(...UP4), ["on pc ping -c 1 -W 1 10.7.1.1", "0 received"], ["on pc ping -c 1 -W 1 10.7.4.10", "0 received"], ["on r1 ip route", /10\.7\.1\.0\/25 via 10\.7\.12\.2 dev eth1 proto bird/], ["on r1 birdc show route for 10.7.1.10", /10\.7\.1\.0\/25 .*\[AS65020i\]/],
    ["on r4 birdc show route for 10.7.1.10", /10\.7\.1\.0\/25 +blackhole \[static1 /],
    check(4, off("false-route-is-gone", ...GUARDS, ...TAKES, ...unfilled(...OUTER), ...EAST, "pc-reaches-r1", "pc-reaches-server")),
    // One door is not enough: the pc has its replies again, and r3 names the wrong network.
    set("r2", "r4.conf", "s/OWN/10.7.1.0/"), configure("r2"), ["sleep 2; on pc ping -c 1 10.7.4.10", "1 received"],
    ["on r4 'sed -i s/OWN/10.7.4.0/ /etc/bird/r*.conf'"], ["on r5 'sed -i s/OWN/10.7.5.0/ /etc/bird/r*.conf'"], configure("r4", "r5"),
    set("r3", "r5.conf", "s/OWN/10.7.5.0/"), configure("r3"), check(4, off("r3-guards-its-doors", "r3-takes-the-others", "r3-spares-the-satellite")),
    set("r3", "r5.conf", "5s/7.5.0/7.1.0/"), configure("r3"), check(4),
  ],
  "4 other ways": [
    // The network of the neighbour in place of one's own, on r2: nothing gets to East any more. Then the rule with = in place of ~.
    sh(...UP4), set("r3", "r5.conf", "s/OWN/10.7.1.0/"), ["on r4 'sed -i s/OWN/10.7.4.0/ /etc/bird/r*.conf'"], ["on r5 'sed -i s/OWN/10.7.5.0/ /etc/bird/r*.conf'"], configure("r3", "r4", "r5"),
    set("r2", "r4.conf", "s/OWN/10.7.4.0/"), configure("r2"), check(4, {...off("false-route-is-gone", "r2-guards-its-doors", "r2-takes-the-others", ...EAST, "pc-reaches-r1", "pc-reaches-server"), ...either("south-has-the-spare-ways")}),
    set("r2", "r4.conf", "5s/7.4.0/7.1.0/", "5s/~/=/"), configure("r2"), check(4, off("false-route-is-gone", "r2-guards-its-doors", ...EAST, "pc-reaches-r1", "pc-reaches-server")),
    set("r2", "r4.conf", "5s/=/~/"), configure("r2"), check(4),
    // A filter written in another way passes too.
    [`on r2 "printf '%s\\n' 'local as 65010;' 'neighbor 10.7.24.4 as 65020;' 'default bgp_local_pref 300;' 'ipv4 { import filter { if net ~ [ 10.7.1.0/24+ ] then reject; accept; }; export filter { if net ~ [ 10.7.1.0/24, 10.7.5.0/24 ] then accept; reject; }; };' 'hold time 9;' > /etc/bird/r4.conf"`], configure("r2"), check(4),
  ],
  "4 to 5": [
    sh(...UP5), ["sleep 3"], check(5, off(...HEARS, ...ASKS, ...TIMES, "copies-stay-off-the-satellite", ...unfilled(...ENDS))),
    ["free -m", /Mem: /],
    ...ENDS.map(host => set(host, "bfd.conf", "s/TIME/300/", "s/COUNT/3/")), set("r4", "r5.conf", "s/off/on/"), configure(...ENDS),
    check(5, off(...HEARS, "r5-asks-for-bfd", ...TIMES, "copies-stay-off-the-satellite")),
    set("r5", "r4.conf", "s/off/on/"), configure("r5"), check(5, off("copies-stay-off-the-satellite")),
    cmd("r3", "ip rule add from 10.7.4.20 prohibit"), check(5), ["on r4 birdc show bfd sessions", /10\.7\.45\.5 +eth2 +Up +\S+ +0\.300 +0\.900/], ["on r3 ip rule", "from 10.7.4.20 prohibit"],
  ],
  "5 the emergency": [
    // The line breaks. The pc is back within a second or so, the copies are not sent, and all other packets find a way.
    sh(...UP5, "done-5"), ["sleep 6"], trace("server", "10.7.5.10", "10.7.4.1", "10.7.45.5"),
    ["on pc ping -q -i 0.1 -c 70 10.7.5.10", /70 packets transmitted, (5[0-9]|6\d) received/], ["on server ping -c 1 -I 10.7.4.20 10.7.5.10", /From 10\.7\.23\.3 icmp_seq=1 Packet filtered/], ["on server ping -c 1 10.7.5.10", "1 received"], ["on archive ping -c 1 10.7.1.10", "1 received"],
    trace("server", "10.7.5.10", "10.7.4.1", "10.7.24.2", "10.7.23.3", "10.7.35.5", "10.7.5.10"), trace("pc", "10.7.5.10", ...SATELLITE), ["on r4 birdc show protocols r5", /Error: BFD session down/],
    // Check while the line is broken waits for it.
    check(5), trace("pc", "10.7.5.10", ...LONG), ["on server ping -c 1 -I 10.7.4.20 10.7.5.10", "1 received"],
  ],
  "5 without bfd": [
    sh(...UP5), ["sleep 3; on pc ping -q -i 0.1 -c 150 10.7.5.10", /150 packets transmitted, (\d\d|10\d|11\d) received/],
  ],
  "5 times": [
    // Times that are not as the wishes say: too slow, too many packets, no packet may be missing. Then others that are right.
    sh(...UP5), cmd("r3", "ip rule add from 10.7.4.20 to 10.7.5.0/24 unreachable"), ...ENDS.map(host => set(host, "bfd.conf", "s/TIME/400/", "s/COUNT/3/")), set("r4", "r5.conf", "s/off/on/"), set("r5", "r4.conf", "s/off/on/"), configure(...ENDS),
    check(5, off("r4-notices-within-a-second", "r5-notices-within-a-second")),
    ...ENDS.map(host => set(host, "bfd.conf", "s/400/100/")), configure(...ENDS), ["sleep 3"], check(5, off("r4-sends-at-most-five", "r5-sends-at-most-five")),
    ...ENDS.map(host => set(host, "bfd.conf", "s/100/900/", "s/3/1/")), configure(...ENDS), ["sleep 3"], check(5, off("r4-forgives-one-packet", "r5-forgives-one-packet")),
    ...ENDS.map(host => set(host, "bfd.conf", "s/900/200/", "s/1/5/")), configure(...ENDS), ["sleep 3"], check(5),
    ...ENDS.map(host => set(host, "bfd.conf", "s/5/2/", "s/200/500/")), configure(...ENDS), ["sleep 3"], check(5),
  ],
  "5 the rule": [
    // Rules that are not right: to the copies in place of from them, all of East, on the wrong router. Then the other two types that refuse.
    sh(...UP5, "done-5"), cmd("r3", "ip rule del from 10.7.4.20", "ip rule add to 10.7.4.20 prohibit"), check(5, off("copies-stay-off-the-satellite")),
    cmd("r3", "ip rule del to 10.7.4.20", "ip rule add from 10.7.4.0/24 blackhole"), check(5, off("others-may-use-the-satellite")),
    cmd("r3", "ip rule del from 10.7.4.0/24"), cmd("r4", "ip rule add from 10.7.4.20 prohibit"), check(5, off("copies-stay-off-the-satellite", "copies-arrive")),
    cmd("r4", "ip rule del from 10.7.4.20"), cmd("r3", "ip rule add from 10.7.4.20 blackhole"), check(5),
    cmd("r3", "ip rule del from 10.7.4.20", "ip rule add from 10.7.4.20 unreachable"), check(5),
  ],
  // The page builds the start of a step anew after a reload or Reset network. 5 is the longest.
  "rebuild": [["s=$(date +%s); " + `lab-up three-networks ${UP5.join(" ")}; echo built in $(( $(date +%s) - s )) s`, `LAB-UP three-networks ${UP5.join(" ")}`], ["sleep 2; on pc ping -c 1 10.7.5.10", "1 received"], sh("done-5"), check(5)],
};
