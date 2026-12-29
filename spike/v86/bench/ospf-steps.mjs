// The commands that chapter 17 (docs/chapters/ospf.md) quotes, for first-network.mjs --steps.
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
// Lines of an output, without what follows the end of a line. TIME, SEC and MS stand for numbers that change.
const lines = (...l) => new RegExp("^" + l.map(x => esc(x).replace(/TIME/g, "\\d\\d:\\d\\d:\\d\\d\\.\\d+").replace(/SEC/g, " ?\\d+\\.\\d+").replace(/MS/g, "[\\d.]+ ms")).join(" *\\n") + " *$");
const FILE = "/etc/bird/ospf.conf", READY = "BIRD 2.0.12 ready.";
const change = (host, from, to) => on(host, `sed -i s/${from}/${to}/ ${FILE}`, NONE);
const configure = host => on(host, "birdc configure", lines(READY, "Reading configuration from /etc/bird/bird.conf", "Reconfigured"));
const start = host => on(host, "bird", NONE), stop = host => on(host, "pkill bird", NONE);
const neighbours = (host, ...list) => on(host, "birdc show ospf neighbors", lines(READY, "ospf1:", "Router ID   \tPri\t     State     \tDTime\tInterface  Router IP",
  ...list.map(([n, i, address]) => `${n}.${n}.${n}.${n}     \t  1\tFull/PtP  \tSEC\teth${i}       ${address}`)));
const trace = (host, to, ...hops) => on(host, `traceroute -n -q 1 -w 1 ${to}`, lines(`traceroute to ${to} (${to}), 30 hops max, 60 byte packets`, ...hops.map((h, i) => ` ${i + 1}  ${h}  MS`)));
// Eight traces one after the other: none may show a star.
const traces = (host, command) => [`for i in 1 2 3 4 5 6 7 8; do on ${host} ${command} | grep -c '[*]'; done | tr '\\n' ' '`, /^(0 ?){8}$/];
const ping = (host, address, want) => on(host, `ping -c 1 ${address}`, want);
const reply = (address, ttl) => `64 bytes from ${address}: icmp_seq=1 ttl=${ttl} time=`;
const NO_WAY = "From 10.7.1.1 icmp_seq=1 Destination Net Unreachable";
// Who replies to the first ping for a group. The order changes from run to run.
const replies = (group, ...from) => [`on pc ping -c 2 ${group} | sed -n 's/^64 bytes from \\(.*\\): icmp_seq=1 ttl=64 .*/\\1/p' | sort | tr '\\n' ' '`, new RegExp(`^${esc(from.join(" "))}$`)];
const ptp = (n, cost, dead = 4) => `interface "eth${n}" { type ptp; ${cost ? `cost ${cost}; ` : ""}hello 1; dead ${dead}; };`, lan = n => `interface "eth${n}" { stub; };`;
const file = (host, ...l) => on(host, `cat ${FILE}`, lines(...l));
const running = (...n) => n.map(i => `r${i}-runs-bird`);
const known = (net, via, eth) => `${net} via ${via} dev eth${eth} proto bird metric 32`, own = (net, eth, address) => `${net} dev eth${eth} proto kernel scope link src ${address}`;

const OLD1 = {...all(["r3-hears-the-others", "all-routers-reply", "r3-runs-bird", "r3-is-in-the-group"], false), ...all(running(1, 2, 4))};
const OK1 = all(Object.keys(OLD1));
const OLD2 = {...all(["r2-has-the-routes", "pc-reaches-server", "r2-has-both-neighbours", "routes-come-from-ospf"], false), "nobody-typed-a-route": true, "r2-names-eth1": false, "r2-names-eth0": true, ...all(running(1, 2, 3))};
const OK2 = all(Object.keys(OLD2));
const OLD3 = {...all(["costs-are-as-planned", "pc-goes-through-r2", "packets-take-the-fast-way"], false), "nobody-typed-a-route": true, ...all(["r2-file-is-right", "r2-uses-its-file"], false), ...all(running(1, 2, 3, 4))};
const OK3 = all(Object.keys(OLD3));
const OLD4 = {...all(["pc-reaches-server", "r4-has-r3"], false), ...all(["link24-is-off", "r1-keeps-its-times", "r3-keeps-its-times", "r4-keeps-its-other-times", "r3-has-r1", "r1-has-both-neighbours", "nobody-typed-a-route"]), "r4-has-the-dead-time-of-r3": false, ...all(running(1, 2, 3, 4))};
const OK4 = all(Object.keys(OLD4));
const OLD5 = {...all(["costs-are-as-planned", "r1-has-its-neighbours", "r4-has-its-neighbours", "r5-has-its-neighbours", "pc-reaches-server", "the-way-there-is-the-cheap-one", "the-way-back-is-the-cheap-one"], false),
  ...all(["nobody-typed-a-route-on-r1", "nobody-typed-a-route-on-r5", "r1-has-the-planned-times", "r2-has-the-planned-times", "r3-has-the-planned-times", "r5-has-the-planned-times", ...running(1, 3, 4, 5)]), ...all(["r2-runs-bird", "r3-names-its-interfaces", "r4-has-the-planned-times", "r5-has-the-planned-cost"], false)};
const OK5 = all(Object.keys(OLD5));
const mend = {r2: [start("r2")], r3: [change("r3", "eth2", "eth1"), configure("r3")], r4: [change("r4", 40, 4), configure("r4")], r5: [change("r5", 5, 100), configure("r5")]};
const DIRECT = ["10.0.12.2", "10.0.24.4", "10.0.4.10"], ROUND = ["10.0.13.3", "10.0.34.4", "10.0.4.10"];

export const sections = {
  "17.1": [
    up("ospf-one-packet"), on("pc", "ping -c 2 224.0.0.5", /^PING 224\.0\.0\.5 \(224\.0\.0\.5\) 56\(84\) bytes of data\.\n64 bytes from 10\.0\.1\.[12]: icmp_seq=1 ttl=64 time=[\d.]+ ms\n64 bytes from 10\.0\.1\.[12]: icmp_seq=1 ttl=64 time=[\d.]+ ms\n64 bytes from 10\.0\.1\.[12]: icmp_seq=2 ttl=64 time=[\d.]+ ms\n\n--- 224\.0\.0\.5 ping statistics ---\n2 packets transmitted, 2 received, \+1 duplicates, 0% packet loss, time \d+ms\nrtt /),
    replies("224.0.0.5", "10.0.1.1", "10.0.1.2"), on("r1", "ip -4 maddr", lines("1:\tlo", "\tinet  224.0.0.1", "2:\teth0", "\tinet  224.0.0.5", "\tinet  224.0.0.1")), on("printer", "ip -4 maddr", lines("1:\tlo", "\tinet  224.0.0.1", "2:\teth0", "\tinet  224.0.0.1")),
    on("printer", "tcpdump -n -c 2", /\n[\d:.]+ IP 10\.0\.1\.[12] > 224\.0\.0\.5: OSPFv2, Hello, length 48\n[\d:.]+ IP 10\.0\.1\.[12] > 224\.0\.0\.5: OSPFv2, Hello, length 48\n/), replies("224.0.0.1", "10.0.1.1", "10.0.1.10", "10.0.1.2", "10.0.1.20"),
    on("r1", "ip addr", /\n2: eth0@if\d+: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500/), on("r1", "pgrep -a bird", /^\d+ bird$/), checks({"both-routers-reply": true}),
  ],
  "17.1-fix": [
    up("ospf-not-joined", "silent-router"), checks(OLD1), replies("224.0.0.5", "10.7.1.1", "10.7.1.2", "10.7.1.4"), on("r3", "ip -4 maddr", lines("1:\tlo", "\tinet  224.0.0.1", "2:\teth0", "\tinet  224.0.0.1")), on("r3", "pgrep -a bird", NONE),
    ...everywhere(["pc", "r1", "r2", "r3", "r4"], ["ping -c 2 224.0.0.5", "ip -4 maddr", "tcpdump -n -c 2", "ping -c 2 224.0.0.1", "ip addr"]), checks(OLD1),
    start("r3"), checks(OK1), replies("224.0.0.5", "10.7.1.1", "10.7.1.2", "10.7.1.3", "10.7.1.4"), on("r3", "pgrep -a bird", /^\d+ bird$/), on("r3", "bird", /^bird: I found another BIRD running\./), checks(OK1),
  ],
  "17.1-more": [
    // In the group without the program; another router stopped in place of the silent one started.
    up("ospf-not-joined", "silent-router"), on("r3", "ip addr add 224.0.0.5/32 dev eth0 autojoin"), checks(but(OLD1, "r3-is-in-the-group", "all-routers-reply")),
    on("r3", "ip addr del 224.0.0.5/32 dev eth0", NONE), start("r3"), stop("r4"), wait(5), checks(but(OK1, "r3-hears-the-others", "all-routers-reply", "r4-runs-bird")),
  ],
  "17.2": [
    up("ospf-far-network"), on("r1", "ip route", lines(own("10.0.1.0/24", 0, "10.0.1.1"), known("10.0.3.0/24", "10.0.12.2", 1), own("10.0.12.0/24", 1, "10.0.12.1"), known("10.0.23.0/24", "10.0.12.2", 1))),
    neighbours("r1", [2, 1, "10.0.12.2"]), neighbours("r2", [1, 0, "10.0.12.1"], [3, 1, "10.0.23.3"]), file("r1", lan(0), ptp(1)), file("r2", ptp(0), ptp(1)), file("r3", ptp(0), lan(1)),
    on("r1", "birdc show ospf state", lines(READY, "", "area 0.0.0.0", "", "\trouter 1.1.1.1", "\t\tdistance 0", "\t\trouter 2.2.2.2 metric 10", "\t\tstubnet 10.0.1.0/24 metric 10", "\t\tstubnet 10.0.12.0/24 metric 10", "",
      "\trouter 2.2.2.2", "\t\tdistance 10", "\t\trouter 1.1.1.1 metric 10", "\t\trouter 3.3.3.3 metric 10", "\t\tstubnet 10.0.12.0/24 metric 10", "\t\tstubnet 10.0.23.0/24 metric 10", "",
      "\trouter 3.3.3.3", "\t\tdistance 20", "\t\trouter 2.2.2.2 metric 10", "\t\tstubnet 10.0.23.0/24 metric 10", "\t\tstubnet 10.0.3.0/24 metric 10")),
    // r3 leaves, and comes back.
    stop("r3"), on("r3", "birdc show ospf neighbors", /^Unable to connect to server control socket/), wait(6), on("r1", "ip route", lines(own("10.0.1.0/24", 0, "10.0.1.1"), own("10.0.12.0/24", 1, "10.0.12.1"), known("10.0.23.0/24", "10.0.12.2", 1))), start("r3"), wait(15), on("r1", "ip route", "10.0.3.0/24 via 10.0.12.2 dev eth1 proto bird metric 32"), ping("pc", "10.0.3.10", reply("10.0.3.10", 61)),
  ],
  "17.2-fix": [
    up("ospf-left-out", "wrong-interface"), checks(OLD2), ping("pc", "10.7.3.10", NO_WAY), neighbours("r1", [2, 1, "10.7.12.2"]), neighbours("r2", [1, 0, "10.7.12.1"]), neighbours("r3"), file("r2", ptp(0), ptp(2)),
    ...everywhere(["pc", "r1", "r2", "r3", "server"], ["ip route", "birdc show ospf neighbors", "birdc show ospf state", "pkill bird", "sleep 1", "bird"]), wait(8), checks(OLD2),
    change("r2", "eth2", "eth1"), checks(but(OLD2, "r2-names-eth1")), configure("r2"), checks(OK2), neighbours("r2", [1, 0, "10.7.12.1"], [3, 1, "10.7.23.3"]), ping("pc", "10.7.3.10", reply("10.7.3.10", 61)),
  ],
  "17.2-more": [
    // Started again in place of birdc configure; then the wrong line changed, and a mistake in the file.
    up("ospf-left-out", "wrong-interface"), change("r2", "eth2", "eth1"), stop("r2"), wait(1), start("r2"), wait(5), checks(OK2),
    change("r2", "eth0", "eth1"), configure("r2"), wait(5), checks(but(OLD2, "r2-names-eth1", "r2-names-eth0")),
    on("r2", `sed -i s/hello/helo/ ${FILE}`, NONE), on("r2", "birdc configure", lines(READY, "Reading configuration from /etc/bird/bird.conf", "/etc/bird/ospf.conf:1:30 syntax error, unexpected CF_SYM_UNDEFINED")), on("r2", "pgrep -a bird", /^\d+ bird$/), neighbours("r2", [3, 1, "10.7.23.3"]),
  ],
  "17.2-typed": [
    // Routes by hand give the pc its reply, and r2 and r3 are still not neighbours.
    up("ospf-left-out", "wrong-interface"), on("r1", "ip route add 10.7.3.0/24 via 10.7.12.2", NONE), on("r2", "ip route add 10.7.3.0/24 via 10.7.23.3", NONE), on("r3", "ip route add 10.7.1.0/24 via 10.7.23.2", NONE),
    checks(but(OLD2, "pc-reaches-server", "nobody-typed-a-route")),
  ],
  "17.3": [
    up("ospf-two-ways"), on("r1", "traceroute -n -w 1 10.0.4.10", lines("traceroute to 10.0.4.10 (10.0.4.10), 30 hops max, 60 byte packets", ...["10.0.12.2", "10.0.23.3", "10.0.34.4", "10.0.4.10"].map((h, i) => ` ${i + 1}  ${h}  MS  MS  MS`))),
    on("r1", "birdc show route for 10.0.4.10", lines(READY, "Table master4:", "10.0.4.0/24          unicast [ospf1 TIME] * I (150/40) [4.4.4.4]", "\tvia 10.0.12.2 on eth0")), file("r1", ptp(0, 10), ptp(1, 100)), on("r1", "birdc show ospf state", "\t\trouter 4.4.4.4 metric 100"),
    traces("r1", "traceroute -n -w 1 10.0.4.10"), traces("server", "traceroute -n -w 1 10.0.12.1"),
    // The short way made cheaper, on the side of r1 only.
    change("r1", 100, 20), configure("r1"), wait(6), trace("r1", "10.0.4.10", "10.0.14.4", "10.0.4.10"), on("r1", "birdc show route for 10.0.4.10", /\(150\/30\) \[4\.4\.4\.4\]\n\tvia 10\.0\.14\.4 on eth1$/), trace("server", "10.0.12.1", "10.0.4.1", "10.0.34.3", "10.0.23.2", "10.0.12.1"),
  ],
  "17.3-fix": [
    up("ospf-dear-link", "wrong-cost"), checks(OLD3), trace("pc", "10.7.4.10", "10.7.1.1", "10.7.13.3", "10.7.34.4", "10.7.4.10"), file("r1", lan(0), ptp(1, 10), ptp(2, 30)), file("r2", ptp(0, 10), ptp(1, 100)), traces("pc", "traceroute -n -q 1 -w 1 10.7.4.10"),
    trace("server", "10.7.1.10", "10.7.4.1", "10.7.24.2", "10.7.12.1", "10.7.1.10"), on("r1", "birdc show route for 10.7.4.10", "(150/70)"),
    ...everywhere(["pc", "r1", "r3", "r4", "server"], ["traceroute -n -w 1 10.0.4.10", "birdc show route for 10.0.4.10", `sed -i s/100/20/ ${FILE}`, "birdc configure"]), wait(5), checks(OLD3),
    change("r2", 100, 10), checks(but(OLD3, "r2-file-is-right")), configure("r2"), checks(OK3), trace("pc", "10.7.4.10", "10.7.1.1", "10.7.12.2", "10.7.24.4", "10.7.4.10"),
  ],
  "17.3-more": [
    // The way is right and a cost is not: 20 for r2's link, as in Try it, and the slow links made dearer.
    up("ospf-dear-link", "wrong-cost"), change("r2", 100, 20), configure("r2"), checks(but(OLD3, "pc-goes-through-r2", "packets-take-the-fast-way")), change("r2", 20, 10), configure("r2"), checks(OK3),
  ],
  "17.3-restart": [
    // BIRD started again in place of birdc configure, and Check at once and then again: the way comes back late.
    up("ospf-dear-link", "wrong-cost"), change("r2", 100, 10), stop("r2"), wait(1), start("r2"), wait(10), checks(OK3),
  ],
  "17.3-dearer": [
    up("ospf-dear-link", "wrong-cost"), change("r1", 30, 300), configure("r1"), checks(but(OLD3, "pc-goes-through-r2", "packets-take-the-fast-way")),
    change("r2", 100, 10), configure("r2"), wait(5), checks(but(OK3, "costs-are-as-planned")),
  ],
  "17.3-same-sum": [
    // Two ways that cost the same: BIRD gives Linux both.
    up("ospf-two-ways"), change("r1", 100, 30), configure("r1"), wait(7), on("r1", "ip route show 10.0.4.0/24", lines("10.0.4.0/24 proto bird metric 32", "\tnexthop via 10.0.12.2 dev eth0 weight 1", "\tnexthop via 10.0.14.4 dev eth1 weight 1")),
  ],
  "17.4": [
    up("ospf-cut-link", "link-off"), trace("r1", "10.0.4.10", ...ROUND), traces("r1", "traceroute -n -q 1 -w 1 10.0.4.10"), neighbours("r1", [2, 1, "10.0.12.2"], [3, 2, "10.0.13.3"]), neighbours("r2", [1, 0, "10.0.12.1"]), on("r1", "birdc show route for 10.0.4.10", "(150/70) [4.4.4.4]"),
    // Off and on again: the packets follow.
    on("r2", "ip link set eth1 up", NONE), wait(10), trace("r1", "10.0.4.10", ...DIRECT), on("r2", "ip link set eth1 down", NONE), wait(5), trace("r1", "10.0.4.10", ...ROUND),
    // The second way off too: r1 has no route any more.
    on("r3", "ip link set eth1 down", NONE), wait(6), on("r1", "ping -c 1 10.0.4.10", "connect: Network is unreachable"),
  ],
  "17.4-fix": [
    up("ospf-no-second-way", "no-second-way"), checks(OLD4), ping("pc", "10.7.4.10", NO_WAY), neighbours("r1", [2, 1, "10.7.12.2"], [3, 2, "10.7.13.3"]), neighbours("r3", [1, 0, "10.7.13.1"]), neighbours("r4"), file("r3", ptp(0, 30), ptp(1, 30)), file("r4", ptp(0, 10), ptp(1, 30, 40), lan(2)),
    on("r3", "tail -n 1 /run/bird.log", /ospf1: Bad HELLO packet from nbr 4\.4\.4\.4 on eth1 - dead interval mismatch \(40\)$/),
    // The commands of Try it turn the link between r2 and r4 on; the network is still not right.
    ...everywhere(["pc", "r1", "r3", "r4", "server"], ["traceroute -n -q 1 -w 1 10.0.4.10", "birdc show ospf neighbors"]), checks(OLD4), on("r2", "ip link set eth1 up", NONE), wait(8), checks(but(OLD4, "pc-reaches-server", "link24-is-off")), on("r2", "ip link set eth1 down", NONE), wait(6), checks(OLD4),
    on("r3", "ip link set eth1 down", NONE), ping("pc", "10.0.4.10", "0 received"), on("r3", "ip link set eth1 up", NONE), checks(OLD4),
    change("r4", 40, 4), checks(but(OLD4, "r4-has-the-dead-time-of-r3")), configure("r4"), checks(OK4), trace("pc", "10.7.4.10", "10.7.1.1", "10.7.13.3", "10.7.34.4", "10.7.4.10"),
  ],
  "17.4-more": [
    // 40 seconds at every link of r3: r4 is a neighbour, and r1 is not any more.
    up("ospf-no-second-way", "no-second-way"), change("r3", 4, 40), configure("r3"), wait(12), checks(but(OLD4, "r4-has-r3", "r1-has-both-neighbours", "r3-keeps-its-times")),
    // Only at the link to r4: both ends have the same times, so this is right as well.
    up("ospf-no-second-way", "no-second-way"), on("r3", `sed -i 2s/4/40/ ${FILE}`, NONE), configure("r3"), checks(but(OK4, "r4-has-the-dead-time-of-r3")),
  ],
  "17.4-eth0": [
    // 40 seconds at the link to r2, which is off: nobody would notice before tonight.
    up("ospf-no-second-way", "no-second-way"), change("r4", 4, 40), change("r4", 400, 4), configure("r4"), wait(5), file("r4", ptp(0, 10, 40), ptp(1, 30), lan(2)), checks(but(OK4, "r4-keeps-its-other-times")),
  ],
  "task": [
    up("ospf-task", "as-copied"), checks(OLD5), file("r1", lan(0), ptp(1, 10), ptp(2, 10)), file("r2", ptp(0, 10), ptp(1, 100)), file("r3", ptp(0, 10), ptp(2, 10)), file("r4", ptp(0, 10), ptp(1, 10, 40)), file("r5", ptp(0, 10), ptp(1, 5), lan(2)),
    neighbours("r1", [3, 2, "10.7.13.3"]), ["free -m | head -2"],
    ...mend.r2, ...mend.r3, ...mend.r4, ...mend.r5, wait(3), checks(OK5), trace("pc", "10.7.5.10", "10.7.1.1", "10.7.13.3", "10.7.34.4", "10.7.45.5", "10.7.5.10"), traces("pc", "traceroute -n -q 1 -w 1 10.7.5.10"),
    on("r1", "birdc -r show ospf neighbors", /^BIRD 2\.0\.12 ready\.\nAccess restricted\nospf1:\n/), on("r1", "birdc -r configure", lines(READY, "Access restricted", "Access denied")),
  ],
  "task-one-left": [
    // Each of the four mistakes left, in the order of the hints.
    up("ospf-task", "as-copied"), ...mend.r3, ...mend.r4, ...mend.r5, wait(6), checks(but(OK5, "costs-are-as-planned", "r1-has-its-neighbours", "r5-has-its-neighbours", "r2-runs-bird")),
    ...mend.r2, wait(4), checks(OK5), change("r5", 100, 5), configure("r5"), wait(5), checks(but(OK5, "costs-are-as-planned", "the-way-back-is-the-cheap-one", "r5-has-the-planned-cost")),
  ],
  "task-two-left": [
    up("ospf-task", "as-copied"), ...mend.r2, ...mend.r4, ...mend.r5, wait(6), checks(but(OK5, "costs-are-as-planned", "r4-has-its-neighbours", "the-way-there-is-the-cheap-one", "the-way-back-is-the-cheap-one", "r3-names-its-interfaces")),
  ],
  "task-times": [
    up("ospf-task", "as-copied"), ...mend.r2, ...mend.r3, ...mend.r5, change("r4", 40, 4), wait(6), checks(but(OK5, "costs-are-as-planned", "r4-has-its-neighbours", "r5-has-its-neighbours", "the-way-there-is-the-cheap-one", "the-way-back-is-the-cheap-one")),
    configure("r4"), wait(3), checks(OK5),
  ],
};
