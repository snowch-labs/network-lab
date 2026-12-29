// The commands that chapter 19 (docs/chapters/bgp-paths.md) quotes, for first-network.mjs --steps.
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
const file = (host, about, own, address, as, pref, policy = "import all; export all;") => on(host, `cat /etc/bird/${about}.conf`, lines(`local as ${own};`, `neighbor ${address} as ${as};`, `ipv4 { ${policy} };`, ...(pref ? [`default bgp_local_pref ${pref};`] : [])));
// The ways to an address: [neighbour, its address, interface, path, local preference], the best one first.
const ways = (host, address, ...w) => on(host, `birdc show route for ${address} all`, w.length ? lines(READY, TABLE, ...w.flatMap(([name, via, eth, path, pref = 100], i) => [
  `${(i ? "" : address.replace(/\.10$/, ".0/24")).padEnd(20)} unicast [${name} TIME] ${i ? "" : "* "}(100) [AS${path.split(" ").pop()}i]`, `\tvia ${via} on ${eth}`, "\tType: BGP univ", "\tBGP.origin: IGP", `\tBGP.as_path: ${path}`, `\tBGP.next_hop: ${via}`, `\tBGP.local_pref: ${pref}`])) : lines(READY, "Network not found"));
const trace = (host, address, ...hops) => on(host, `traceroute -n -q 1 -w 1 ${address}`, lines(`traceroute to ${address} (${address}), 30 hops max, 60 byte packets`, ...[...hops, address].map((h, i) => ` ${i + 1}  ${h}  MS`)));
const trace3 = (host, address, ...hops) => on(host, `traceroute -n -w 1 ${address}`, lines(`traceroute to ${address} (${address}), 30 hops max, 60 byte packets`, ...[...hops, address].map((h, i) => ` ${i + 1}  ${h}  MS  MS  MS`)));
const NO_WAY = "From 10.7.1.1 icmp_seq=1 Destination Net Unreachable", reply = (host, address) => on(host, `ping -c 1 ${address}`, `64 bytes from ${address}: icmp_seq=1 ttl=`);
const session = (host, name, state) => on(host, "birdc show protocols", new RegExp(`\\n${name} +BGP +--- +${state}`));
const RUN = n => Array.from({length: n}, (_, i) => `r${i + 1}-runs-bird`), TYPED = (...r) => r.map(n => `nobody-typed-a-route-on-${n}`);

const OLD1 = {...all(["r4-knows-the-pc", "r1-knows-the-server", "pc-reaches-server", "path-to-server-is-as-planned", "path-to-pc-is-as-planned", "r4-file-is-right", "r3-file-is-right"], false), ...all([...TYPED("r1", "r4"), ...RUN(4)])}, OK1 = all(Object.keys(OLD1));
const OLD2 = {...all(["r2-takes-from-r3", "r1-uses-the-short-way", "packets-take-the-short-way"], false), ...all(["the-long-way-is-still-known", ...TYPED("r1", "r2")]), "r2-file-is-right": false, ...all(RUN(5))}, OK2 = all(Object.keys(OLD2));
const OLD3 = {...all(["r1-uses-the-cheap-line", "packets-take-the-cheap-line", "dear-line-has-its-number", "cheap-line-has-its-number", "r1-uses-its-files"], false), ...all([...TYPED("r1"), ...RUN(4)])}, OK3 = all(Object.keys(OLD3));
const OLD4 = {...all(["r1-uses-the-long-way", "r3-uses-the-long-way", "packets-take-the-long-way"], false), ...all(["short-way-is-ready-on-r1", "short-way-is-ready-on-r3", ...TYPED("r1", "r3")]), ...all(["r5-knows-it-from-r4", "r4-may-announce", "r1-prefers-r5", "r3-prefers-r4"], false), ...all(["r2-is-unchanged", "r4-is-unchanged", "r5-is-unchanged", ...RUN(5)])}, OK4 = all(Object.keys(OLD4));
const SHORT = ["10.7.1.1", "10.7.12.2", "10.7.23.3"], LONG = ["10.7.1.1", "10.7.15.5", "10.7.45.4", "10.7.34.3"];
const viaR2 = ["r2", "10.7.12.2", "eth1", "65020 65030"], viaR5 = ["r5", "10.7.15.5", "eth2", "65050 65040 65030"];
const dear = pref => ["r2", "10.7.12.2", "eth1", "65020 65040", pref], cheap = pref => ["r3", "10.7.13.3", "eth2", "65030 65040", pref];

export const sections = {
  "19.1": [
    up("bgp-far-network"), ways("r1", "10.0.4.10", ["r2", "10.0.12.2", "eth1", "65002 65003 65004"]), file("r2", "r1", 65002, "10.0.12.1", 65001), file("r2", "r3", 65002, "10.0.23.3", 65003),
    ways("r2", "10.0.4.10", ["r3", "10.0.23.3", "eth1", "65003 65004"]), ways("r3", "10.0.4.10", ["r4", "10.0.34.4", "eth1", "65004"]), ways("r4", "10.0.1.10", ["r3", "10.0.34.3", "eth1", "65003 65002 65001"]), trace("pc", "10.0.4.10", "10.0.1.1", "10.0.12.2", "10.0.23.3", "10.0.34.4"),
  ],
  "19.1-fix": [
    up("bgp-lost-on-the-way", "same-number"), checks(OLD1), on("pc", "ping -c 1 10.7.4.10", NO_WAY), ways("r1", "10.7.4.10"), ways("r2", "10.7.4.10", ["r3", "10.7.23.3", "eth1", "65030 65010"]), ways("r4", "10.7.1.10"),
    session("r1", "r2", "up"), session("r2", "r1", "up"), session("r2", "r3", "up"), session("r3", "r4", "up"), file("r4", "r3", 65010, "10.7.34.3", 65030), file("r3", "r4", 65030, "10.7.34.4", 65010),
    ...everywhere(["pc", "r1", "r2", "r3", "r4", "server"], ["birdc show route for 10.0.4.10 all", "cat /etc/bird/r1.conf", "traceroute -n -q 1 -w 1 10.0.4.10"]), checks(OLD1),
    change("r4", "r3", 65010, 65040), restart("r4"), wait(3), on("r3", "birdc show protocols", /Bad peer AS/), checks(but(OLD1, "r4-file-is-right")),
    change("r3", "r4", 65010, 65040), checks(but(OLD1, "r4-file-is-right", "r3-file-is-right")), restart("r3"), checks(OK1), reply("pc", "10.7.4.10"), ways("r1", "10.7.4.10", ["r2", "10.7.12.2", "eth1", "65020 65030 65040"]),
  ],
  "19.1-more": [
    // r3 first; then r1 with another number in place of r4: the ping works, and the numbers are not those of the picture.
    up("bgp-lost-on-the-way", "same-number"), change("r3", "r4", 65010, 65040), restart("r3"), wait(2), checks(but(OLD1, "r3-file-is-right")), change("r3", "r4", 65040, 65010), restart("r3"),
    change("r1", "r2", 65010, 65011), restart("r1"), change("r2", "r1", 65010, 65011), restart("r2"), wait(8), reply("pc", "10.7.4.10"), checks(but(OLD1, "r1-knows-the-server", "pc-reaches-server")),
  ],
  "19.1-typed": [
    up("bgp-lost-on-the-way", "same-number"), on("r1", "ip route add 10.7.4.0/24 via 10.7.12.2", NONE), on("r4", "ip route add 10.7.1.0/24 via 10.7.34.3", NONE), reply("pc", "10.7.4.10"), checks(but(OLD1, "pc-reaches-server", ...TYPED("r1", "r4"))),
    stop("r2"), wait(1), checks({...but(OLD1, ...TYPED("r1", "r4"), "r2-runs-bird")}),
  ],
  "19.2": [
    up("bgp-ring"), trace3("pc", "10.0.4.10", "10.0.1.1", "10.0.15.5", "10.0.45.4"), ways("r1", "10.0.4.10", ["r5", "10.0.15.5", "eth2", "65005 65004"], ["r2", "10.0.12.2", "eth1", "65002 65003 65004"]),
    trace("server", "10.0.1.10", "10.0.4.1", "10.0.45.5", "10.0.15.1"), on("r2", "birdc show route protocol r1", /10\.0\.4\.0\/24/), on("r2", "birdc show route protocol r1 all", /^(?![^]*as_path: 65001 65002)[^]*as_path: 65001 65005 65004/),
    stop("r5"), wait(2), trace("pc", "10.0.4.10", "10.0.1.1", "10.0.12.2", "10.0.23.3", "10.0.34.4"), start("r5"), wait(9), trace("pc", "10.0.4.10", "10.0.1.1", "10.0.15.5", "10.0.45.4"),
    // One trace right after the other: with Linux's limit on such answers, the server would leave some out.
    ...Array(4).fill(trace3("pc", "10.0.4.10", "10.0.1.1", "10.0.15.5", "10.0.45.4")), ["free -m | head -2"],
  ],
  "19.2-fix": [
    up("bgp-long-way", "takes-nothing"), checks(OLD2), trace("pc", "10.7.3.10", ...LONG), ways("r1", "10.7.3.10", viaR5), ways("r2", "10.7.3.10", ["r1", "10.7.12.1", "eth0", "65010 65050 65040 65030"]),
    session("r2", "r3", "up"), on("r3", "birdc show route export r2", lines(READY, TABLE, "10.7.3.0/24          unicast [direct1 TIME] * (240)", "\tdev eth0")), on("r2", "birdc show route protocol r3", lines(READY)), file("r2", "r3", 65020, "10.7.23.3", 65030, 0, "import none; export all;"),
    ...everywhere(["pc", "r1", "r2", "r3", "r4", "server"], ["traceroute -n -w 1 10.0.4.10", "birdc show route for 10.0.4.10 all"]), on("r5", "pkill bird", NONE), wait(1), start("r5"), wait(9), checks(OLD2),
    change("r2", "r3", "none", "all"), checks(but(OLD2, "r2-file-is-right")), configure("r2"), checks(OK2), trace("pc", "10.7.3.10", ...SHORT), ways("r1", "10.7.3.10", viaR2, viaR5),
  ],
  "19.2-more": [
    // A route typed on r1; the long way cut on r1; BIRD on r2 started again in place of birdc configure.
    up("bgp-long-way", "takes-nothing"), on("r1", "ip route add 10.7.3.0/24 via 10.7.12.2", NONE), checks(but(OLD2, TYPED("r1")[0])), on("r1", "ip route del 10.7.3.0/24 via 10.7.12.2", NONE),
    change("r1", "r5", "all", "none"), configure("r1"), wait(2), checks(but(OLD2, "the-long-way-is-still-known")), change("r1", "r5", "none", "all"), configure("r1"),
    change("r2", "r3", "none", "all"), stop("r2"), wait(1), start("r2"), wait(3), checks(OK2),
    // sed changes only the first word of a line. So this ends with export none: r2 takes the news, and announces nothing.
    change("r2", "r3", "all", "none"), change("r2", "r3", "all", "none"), change("r2", "r3", "none", "all"), configure("r2"), wait(2), checks(but(OK2, "r2-file-is-right")),
  ],
  "19.3": [
    up("bgp-three-ways"), trace3("pc", "10.0.4.10", "10.0.1.1", "10.0.13.3", "10.0.34.4"), file("r1", "r3", 65001, "10.0.13.3", 65003, 200),
    
    // Only the best way has a fixed place, the first. The other two come in any order.
    on("r1", "birdc show route for 10.0.4.10 all", /^(?=[^]*as_path: 65004 *\n[^\n]*\n\tBGP\.local_pref: 100)(?=[^]*as_path: 65002 65004 *\n[^\n]*\n\tBGP\.local_pref: 50)[^]*Table master4: *\n10\.0\.4\.0\/24 +unicast \[r3 [\d:.]+\] \* \(100\) \[AS65004i\] *\n\tvia 10\.0\.13\.3 on eth2 *\n[^\n]*\n[^\n]*\n\tBGP\.as_path: 65003 65004 *\n[^\n]*\n\tBGP\.local_pref: 200/), trace("server", "10.0.1.10", "10.0.4.1", "10.0.14.1"),
    on("r2", "birdc show route protocol r1 all", /local_pref: 100/), change("r1", "r3", 200, 20), restart("r1"), wait(5), trace("pc", "10.0.4.10", "10.0.1.1", "10.0.14.4"),
  ],
  "19.3-fix": [
    up("bgp-dear-line", "swapped"), checks(OLD3), trace("pc", "10.7.4.10", "10.7.1.1", "10.7.12.2", "10.7.24.4"), ways("r1", "10.7.4.10", dear(200), cheap(100)),
    ...everywhere(["pc", "r1", "r2", "r3", "r4", "server"], ["traceroute -n -w 1 10.0.4.10", "sed -i s/200/20/ /etc/bird/r3.conf", "birdc configure"]), wait(5), checks(OLD3),
    // One number alone: both are 100, the paths are equally long, and r2 has the lower router ID.
    change("r1", "r2", 200, 100), restart("r1"), wait(5), ways("r1", "10.7.4.10", dear(100), cheap(100)), checks(but(OLD3, "dear-line-has-its-number")), change("r1", "r3", 100, 200), checks(but(OLD3, "dear-line-has-its-number", "cheap-line-has-its-number")),
    restart("r1"), checks(OK3), ways("r1", "10.7.4.10", cheap(200), dear(100)), trace("pc", "10.7.4.10", "10.7.1.1", "10.7.13.3", "10.7.34.4"),
  ],
  "19.3-more": [
    // Numbers that move the packets, and are not those of the plan; and one that makes both 200.
    up("bgp-dear-line", "swapped"), change("r1", "r3", 100, 300), restart("r1"), wait(5), checks(but(OLD3, "r1-uses-the-cheap-line", "packets-take-the-cheap-line")), change("r1", "r3", 300, 200), restart("r1"), wait(5), ways("r1", "10.7.4.10", dear(200), cheap(200)), checks(but(OLD3, "cheap-line-has-its-number")),
    change("r1", "r2", 200, 100), restart("r1"), checks(OK3),
  ],
  "task": [
    up("bgp-paths-task", "not-ready"), checks(OLD4), trace("pc", "10.7.3.10", ...SHORT), trace("server", "10.7.1.10", "10.7.3.1", "10.7.23.2", "10.7.12.1"), ways("r1", "10.7.3.10", viaR2), ways("r5", "10.7.3.10", ["r1", "10.7.15.1", "eth0", "65010 65020 65030"]), on("r4", "birdc show route export r5", lines(READY)),
    change("r4", "r5", "none", "all"), checks(but(OLD4, "r4-may-announce")), configure("r4"), wait(2), checks(but(OLD4, "r4-may-announce", "r5-knows-it-from-r4")), ways("r1", "10.7.3.10", viaR2, viaR5),
    change("r1", "r5", 100, 200), restart("r1"), checks(but(OK4, "r3-uses-the-long-way", "r3-prefers-r4")), change("r3", "r4", 100, 200), restart("r3"), checks(OK4),
    trace("pc", "10.7.3.10", ...LONG), trace("server", "10.7.1.10", "10.7.3.1", "10.7.34.4", "10.7.45.5", "10.7.15.1"), ["free -m | head -2"], on("pc", "traceroute -A -n -q 1 -w 1 10.7.3.10", "whois.radb.net/nicname: Servname not supported"),
  ],
  "task-wrong-router": [
    // The number changed on routers that only pass the news on. With 200 on r4, r5 has the route from r4 or not, depending on who
    // announces first, so this check is left out there.
    up("bgp-paths-task", "not-ready"), change("r4", "r5", "none", "all"), change("r4", "r5", 100, 200), restart("r4"), wait(5), checks(without(but(OLD4, "r4-may-announce", "r4-is-unchanged"), "r5-knows-it-from-r4")),
    change("r4", "r5", 200, 100), restart("r4"), change("r5", "r1", 100, 200), restart("r5"), wait(5), checks(but(OLD4, "r4-may-announce", "r5-knows-it-from-r4", "r5-is-unchanged")),
  ],
  "task-other-way": [
    // The preferences first; lower numbers for r2 in place of higher ones; and the short way turned off.
    up("bgp-paths-task", "not-ready"), change("r1", "r2", 100, 50), change("r3", "r2", 100, 50), checks(but(OLD4, "r1-prefers-r5", "r3-prefers-r4")), restart("r1"), restart("r3"), change("r4", "r5", "none", "all"), configure("r4"), wait(5), checks(OK4),
    stop("r2"), wait(1), checks(but(OK4, "short-way-is-ready-on-r1", "short-way-is-ready-on-r3", "r2-runs-bird")), start("r2"), wait(8), checks(OK4), on("r2", "ip link set eth1 down", NONE), wait(12), checks(but(OK4, "short-way-is-ready-on-r1", "short-way-is-ready-on-r3")),
  ],
};
