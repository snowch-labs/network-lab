// The commands that chapter 6 (docs/chapters/routing-tables.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the checks must still fail (issue #20).
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const all = (names, result = true) => Object.fromEntries(names.map(n => [n, result]));
// Every command on every host, with its output cut to nothing: only what it does counts.
const everywhere = (hosts, commands) => hosts.map(h => [`${commands.map(c => `on ${h} 'timeout -s INT 3 ${c}' >/dev/null 2>&1`).join("; ")}; echo tried`, "tried"]);
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const REPLY = "1 received, 0% packet loss", NONE = /^$/, EXISTS = "RTNETLINK answers: File exists";
const from = (address, words) => `From ${address} icmp_seq=1 ${words}`;
const get = (address, via) => new RegExp(`^${esc(address)} via ${esc(via)} dev eth\\d src [\\d.]+ uid 0 ?\\n    cache ?$`);
const lines = (...list) => new RegExp("^" + list.map(l => esc(l) + " ?").join("\\n") + "$");
// The numbered lines of a trace, with one time each or with three.
const trace = (...hops) => new RegExp("byte packets" + hops.map((h, i) => `\\n +${i + 1}  ${h === "*" ? "\\*" : esc(h) + "(  [\\d.]+ ms)+"} ?`).join("") + "$");
const T = (host, address, most) => `sleep 1; on ${host} traceroute -n -q 1 -w 1 ${most ? `-m ${most} ` : ""}${address}`;

const C1 = ["pc-reaches-server", "r1-sends-net7-to-r2", "r1-default-to-r2"], H1 = "r1-sends-server-to-r2";
const C2 = ["office-reaches-server", "office-uses-fibre", "backup-is-there"], H2 = ["server-through-fibre", "fibre-is-there", "links-are-on"];
const OLD2 = {"office-reaches-server": true, "office-uses-fibre": false, "backup-is-there": true, "server-through-fibre": false, "fibre-is-there": true, "links-are-on": true};
const C3 = ["r1-reaches-server", "r3-sends-net45-to-r4", "r2-sends-to-r3"], H3 = ["r3-sends-server-to-r4", "r3-sends-back-to-r2"];
const OLD3 = {...all([...C3, ...H3]), "r1-reaches-server": false, "r3-sends-net45-to-r4": false, "r3-sends-server-to-r4": false};
const C4 = ["pc-reaches-lan4", "pc-reaches-lan5", "pc-reaches-lan6", "lan4-goes-to-r2", "lan5-goes-to-r2", "lan6-goes-to-r3", "r1-default-to-r3"], H4 = "lan6-router-goes-to-r3", S4 = "old-summary-is-there";
const OLD4 = {...all([...C4, H4]), "pc-reaches-lan6": false, "lan6-goes-to-r3": false, [H4]: false, [S4]: true};
const LANS = [8, 9, 10, 11, 12], C5 = [...LANS.map(n => `r1-reaches-lan${n}`), ...LANS.map(n => `lan${n}-goes-to-r${n === 11 ? 3 : 2}`), "default-goes-to-isp", "others-go-to-isp", "two-routes-are-enough"];
const OLD5 = {...all(C5, false), "default-goes-to-isp": true, "others-go-to-isp": true, "two-routes-are-enough": true};
const route = (host, words) => [`on ${host} ip route ${words}`, NONE];

export const sections = {
  "6.1": [
    up("routes-three-ways"),
    ["on r1 ip route", lines("default via 10.0.1.2 dev eth0", "10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.1", "10.7.0.0/16 via 10.0.1.3 dev eth0", "10.7.3.0/24 via 10.0.1.4 dev eth0")],
    ["on r1 ip route get 10.7.3.5", lines("10.7.3.5 via 10.0.1.4 dev eth0 src 10.0.1.1 uid 0", "    cache")],
    ["on r1 ip route get 10.7.9.1", get("10.7.9.1", "10.0.1.3")], ["on r1 ip route get 10.8.1.1", get("10.8.1.1", "10.0.1.2")],
    route("r1", "del 10.7.3.0/24"), ["on r1 ip route get 10.7.3.5", get("10.7.3.5", "10.0.1.3")],
    ["on r1 ip route del 10.7.3.0/24", "RTNETLINK answers: No such process"],
  ],
  "6.1-fix": [
    up("routes-old-way", "old-route"),
    ["on pc ping -c 1 10.6.7.10", from("10.6.13.3", "Destination Net Unreachable")],
    ["on r1 ip route", lines("default via 10.6.12.2 dev eth1", "10.6.1.0/24 dev eth0 proto kernel scope link src 10.6.1.1", "10.6.7.0/24 via 10.6.13.3 dev eth2", "10.6.12.0/24 dev eth1 proto kernel scope link src 10.6.12.1", "10.6.13.0/24 dev eth2 proto kernel scope link src 10.6.13.1")],
    ["on r1 ip route get 10.6.7.10", get("10.6.7.10", "10.6.13.3")],
    checks({...all(C1, false), "r1-default-to-r2": true, [H1]: false}),
    ...everywhere(["pc", "r1", "r2", "r3", "server"], ["ip route get 10.7.3.5", "ip route get 10.7.9.1", "ip route get 10.8.1.1", "ip route del 10.7.3.0/24"]),
    checks({...all(C1, false), "r1-default-to-r2": true, [H1]: false}),
    // Changing the default route does not help, and only half of the network is not enough.
    route("r1", "replace default via 10.6.13.3"), checks({...all(C1, false), [H1]: false}), route("r1", "replace default via 10.6.12.2"),
    route("r1", "add 10.6.7.10/32 via 10.6.12.2"), checks({"pc-reaches-server": true, "r1-sends-net7-to-r2": false, "r1-default-to-r2": true, [H1]: true}),
    route("r1", "del 10.6.7.0/24"), checks(all([...C1, H1])), ["on pc ping -c 1 10.6.7.10", REPLY],
    ["on r1 ip route add 10.6.7.0/24 via 10.6.13.3", NONE], route("r1", "del 10.6.7.10/32"), route("r1", "replace 10.6.7.0/24 via 10.6.12.2"), checks(all([...C1, H1])),
  ],
  "6.2": [
    up("routes-two-links", "two-routes"),
    ["on r1 ip route", lines("10.0.2.0/24 via 10.0.12.2 dev eth0 metric 100", "10.0.2.0/24 via 10.0.13.3 dev eth1 metric 200", "10.0.12.0/24 dev eth0 proto kernel scope link src 10.0.12.1", "10.0.13.0/24 dev eth1 proto kernel scope link src 10.0.13.1")],
    ["on r1 traceroute -n -w 1 10.0.2.10", trace("10.0.12.2", "10.0.2.10")],
    ["on r1 ip link set eth0 down", NONE], ["on r1 ip route", lines("10.0.2.0/24 via 10.0.13.3 dev eth1 metric 200", "10.0.13.0/24 dev eth1 proto kernel scope link src 10.0.13.1")],
    ["sleep 1; on r1 traceroute -n -w 1 10.0.2.10", trace("10.0.13.3", "10.0.2.10")],
    ["on r1 ip link set eth0 up; sleep 1", NONE], ["on r1 ip route", lines("10.0.2.0/24 via 10.0.13.3 dev eth1 metric 200", "10.0.12.0/24 dev eth0 proto kernel scope link src 10.0.12.1", "10.0.13.0/24 dev eth1 proto kernel scope link src 10.0.13.1")],
    route("r1", "add 10.0.2.0/24 via 10.0.12.2 metric 100"), ["sleep 1; on r1 traceroute -n -w 1 10.0.2.10", trace("10.0.12.2", "10.0.2.10")],
    // replace with another metric adds a route, and a route without a metric comes first.
    route("r1", "replace 10.0.2.0/24 via 10.0.13.3 metric 50"), ["on r1 ip route show 10.0.2.0/24 | wc -l", /^3$/],
    route("r1", "add 10.0.2.0/24 via 10.0.12.2"), ["on r1 ip route get 10.0.2.10", get("10.0.2.10", "10.0.12.2")], ["on r1 ip route show 10.0.2.0/24", /^10\.0\.2\.0\/24 via 10\.0\.12\.2 dev eth0 ?\n/],
  ],
  "6.2-fix": [
    up("routes-backup", "backup-first"),
    ["on office ip route", lines("default via 10.6.22.3 dev eth1 metric 50", "default via 10.6.21.2 dev eth0 metric 100", "10.6.21.0/24 dev eth0 proto kernel scope link src 10.6.21.1", "10.6.22.0/24 dev eth1 proto kernel scope link src 10.6.22.1")],
    [T("office", "10.6.9.10"), trace("10.6.22.3", "10.6.9.10")], checks(OLD2),
    ...everywhere(["office", "fibre", "mobile", "server"], ["traceroute -n -w 1 10.0.2.10", "ip route add 10.0.2.0/24 via 10.0.12.2 metric 100", "ip route"]), checks(OLD2),
    // The backup is taken away, and then comes back with a worse metric.
    route("office", "del default via 10.6.22.3"), checks({...all([...C2, ...H2]), "backup-is-there": false}),
    route("office", "add default via 10.6.22.3 metric 200"), checks(all([...C2, ...H2])), [T("office", "10.6.9.10"), trace("10.6.21.2", "10.6.9.10")],
    // The backup works when the fast link is off.
    ["on office ip link set eth0 down; on office ping -c 1 10.6.9.10", REPLY], checks({"office-uses-fibre": false, "fibre-is-there": false, "links-are-on": false}),
  ],
  "6.2-more": [
    up("routes-backup", "backup-first"),
    ["on office ip route add default via 10.6.22.3 metric 100", EXISTS],
    route("office", "add default via 10.6.22.3 metric 200"), checks(OLD2),
    route("office", "add 10.6.9.0/24 via 10.6.21.2"), checks({...OLD2, "server-through-fibre": true}), route("office", "del 10.6.9.0/24"),
    // With replace and another metric, the old route stays.
    route("office", "del default via 10.6.22.3 metric 200"), route("office", "replace default via 10.6.22.3 metric 200"), checks(OLD2),
    // Another right answer: a better metric for fibre.
    route("office", "add default via 10.6.21.2 metric 10"), checks(all([...C2, ...H2])),
    up("routes-backup", "backup-first"),
    ["on office ip link set eth1 down", NONE], checks({...all([...C2, ...H2]), "backup-is-there": false, "links-are-on": false}),
    ["on office ip link set eth1 up", NONE], checks({...all([...C2, ...H2]), "backup-is-there": false}),
    ["on office ip route del default; on office ip route del default", "No such process"], checks({...all([...C2, ...H2], false), "links-are-on": true}),
  ],
  "6.3": [
    up("routes-circle"),
    [T("pc", "10.0.9.10", 6), trace("10.0.1.1", "10.0.12.2", "10.0.1.1", "10.0.12.2", "10.0.1.1", "10.0.12.2")],
    ["on pc ping -c 1 10.0.9.10", from("10.0.12.2", "Time to live exceeded")], ["on pc ping -c 1 10.0.9.10", "1 packets transmitted, 0 received, +1 errors, 100% packet loss"],
    ["on r1 ping -c 1 10.0.9.10", /^PING [^\n]*\n\n--- /],
    ["on r1 ip route get 10.0.9.10", get("10.0.9.10", "10.0.12.2")], ["on r2 ip route get 10.0.9.10", get("10.0.9.10", "10.0.12.1")],
    route("r2", "del default"), ["on pc ping -c 1 10.0.9.10", from("10.0.12.2", "Destination Net Unreachable")],
  ],
  "6.3-fix": [
    up("routes-loop", "r3-sends-back"),
    ["on r1 ping -c 1 10.6.45.5", /From 10\.6\.\d+\.\d icmp_seq=1 Time to live exceeded/],
    [T("r1", "10.6.45.5", 6), trace("10.6.12.2", "10.6.23.3", "10.6.12.2", "10.6.23.3", "10.6.12.2", "10.6.23.3")],
    ["on r3 ip route", "10.6.45.0/24 via 10.6.23.2 dev eth0"], checks(OLD3),
    ...everywhere(["r1", "r2", "r3", "r4", "server"], ["ping -c 1 10.0.9.10", "ip route get 10.0.9.10", "ip route"]), checks(OLD3),
    ["on r3 ip route add 10.6.45.0/24 via 10.6.34.4", EXISTS],
    route("r3", "add 10.6.45.5/32 via 10.6.34.4"), checks({...OLD3, "r1-reaches-server": true, "r3-sends-server-to-r4": true, "r3-sends-back-to-r2": false}), route("r3", "del 10.6.45.5/32"),
    route("r3", "del 10.6.45.0/24"), checks({...OLD3, "r3-sends-back-to-r2": false}),
    route("r2", "del 10.6.45.0/24"), checks({...OLD3, "r3-sends-back-to-r2": false, "r2-sends-to-r3": false}), route("r2", "add 10.6.45.0/24 via 10.6.23.3"),
    route("r3", "replace 10.6.45.0/24 via 10.6.34.4"), checks({...all(C3), "r3-sends-server-to-r4": true, "r3-sends-back-to-r2": false}),
    [T("r1", "10.6.45.5", 6), trace("10.6.12.2", "10.6.23.3", "10.6.34.4", "10.6.45.5")],
    // The server alone, without a route for its network, is not enough.
    route("r3", "del 10.6.45.0/24"), route("r3", "add 10.6.45.5/32 via 10.6.34.4"), checks({...OLD3, "r1-reaches-server": true, "r3-sends-server-to-r4": true, "r3-sends-back-to-r2": false}), route("r3", "del 10.6.45.5/32"),
    // A default route in place of the one for the network is right too.
    route("r3", "add default via 10.6.34.4"), checks(all(C3)),
  ],
  "6.4": [
    up("routes-four-lans"),
    ["on r1 ip route", lines("default via 10.0.3.3 dev eth1", "10.0.2.0/24 dev eth0 proto kernel scope link src 10.0.2.1", "10.0.3.0/24 dev eth1 proto kernel scope link src 10.0.3.1", "10.0.4.0/22 via 10.0.2.2 dev eth0")],
    ["on r1 ip route get 10.0.7.10", lines("10.0.7.10 via 10.0.2.2 dev eth0 src 10.0.2.1 uid 0", "    cache")],
    ["on r1 ip route get 10.0.4.10", get("10.0.4.10", "10.0.2.2")], ["on r1 ip route get 10.0.8.10", get("10.0.8.10", "10.0.3.3")],
    ["on r1 ping -c 1 10.0.7.1", REPLY], ["on r1 ip route add 10.0.6.0/22 via 10.0.2.2", /^Error: Invalid prefix for given prefix length\.$/],
    ["on r1 ip route get 10.0.6.10", get("10.0.6.10", "10.0.2.2")],
  ],
  "6.4-fix": [
    up("routes-wide-summary", "summary-22"),
    ["on pc ping -c 1 10.6.4.1", REPLY], ["on pc ping -c 1 10.6.5.1", REPLY], ["on pc ping -c 1 10.6.6.1", /From 10\.6\.\d\.\d icmp_seq=1 Time to live exceeded/],
    ["on r1 ip route", "10.6.4.0/22 via 10.6.2.2 dev eth0".replace("eth0", "eth1")], ["on r1 ip route get 10.6.6.1", get("10.6.6.1", "10.6.2.2")], checks(OLD4),
    ...everywhere(["pc", "r1", "r2", "r3"], ["ip route get 10.0.7.10", "ip route get 10.0.8.10", "ping -c 1 10.0.7.1", "ip route add 10.0.6.0/22 via 10.0.2.2"]), checks(OLD4),
    // Without the summary, everything goes to r3.
    route("r1", "del 10.6.4.0/22"), checks({...all(C4), [S4]: false, "pc-reaches-lan4": false, "pc-reaches-lan5": false, "lan4-goes-to-r2": false, "lan5-goes-to-r2": false}),
    route("r1", "add 10.6.4.0/23 via 10.6.2.2"), checks(all([...C4, H4])), ["on pc ping -c 1 10.6.6.1", REPLY],
  ],
  "6.4-more": [
    up("routes-wide-summary", "summary-22"),
    // The other right answer: the summary stays, and the network behind r3 has a longer prefix.
    route("r1", "add 10.6.6.1/32 via 10.6.3.3"), checks({...OLD4, "pc-reaches-lan6": true, [H4]: true}), route("r1", "del 10.6.6.1/32"),
    route("r1", "add 10.6.6.0/24 via 10.6.3.3"), checks(all([...C4, H4])), route("r1", "del 10.6.6.0/24"),
    ["on r1 ip route add 10.6.5.0/23 via 10.6.2.2", "Error: Invalid prefix for given prefix length."],
    // Only a new route, with the old one still there, changes nothing.
    route("r1", "add 10.6.4.0/23 via 10.6.2.2"), checks(OLD4),
    route("r1", "replace default via 10.6.2.2"), checks({...OLD4, "r1-default-to-r3": false}), route("r1", "replace default via 10.6.3.3"),
    // Another summary that reaches too far.
    route("r1", "del 10.6.4.0/22"), route("r1", "del 10.6.4.0/23"), route("r1", "add 10.6.0.0/21 via 10.6.2.2"), checks({...OLD4, [S4]: false}),
  ],
  "6-task": [
    up("routes-task", "no-routes"),
    ["on r1 ip route", lines("default via 10.6.1.9 dev eth0", "10.6.1.0/24 dev eth0 proto kernel scope link src 10.6.1.1", "10.6.2.0/24 dev eth1 proto kernel scope link src 10.6.2.1", "10.6.3.0/24 dev eth2 proto kernel scope link src 10.6.3.1")],
    checks(OLD5),
    route("r1", "add 10.6.8.0/21 via 10.6.2.2"), checks({...all(C5), "r1-reaches-lan11": false, "lan11-goes-to-r3": false}),
    route("r1", "add 10.6.11.0/24 via 10.6.3.3"), checks(all(C5)),
    // Part 2: a packet for a network that nobody has goes round, until r2 has a route that drops it.
    [T("isp", "10.6.14.1", 6), trace("10.6.1.1", "10.6.2.2", "10.6.1.1", "10.6.2.2", "10.6.1.1", "10.6.2.2")],
    ["on isp ping -c 1 10.6.14.1", "Time to live exceeded"], route("r2", "add blackhole 10.6.8.0/21"),
    ["on r2 ip route", /\nblackhole 10\.6\.8\.0\/21 ?\n/], ["on isp ping -c 1 10.6.14.1", /^PING [^\n]*\n\n--- /], [T("isp", "10.6.14.1", 4), trace("10.6.1.1", "*", "*", "*")],
    ["on isp ping -c 1 10.6.12.1", REPLY], checks(all(C5)), ["free -m | sed -n 2p"],
  ],
  "6-task-more": [
    up("routes-task", "no-routes"),
    // One route for each network works, but these are five.
    ...LANS.map(n => route("r1", `add 10.6.${n}.0/24 via ${n === 11 ? "10.6.3.3" : "10.6.2.2"}`)), checks({...all(C5), "two-routes-are-enough": false}),
    ["on r1 ip route add 10.6.8.0/20 via 10.6.2.2", "Error: Invalid prefix for given prefix length."],
    // A summary that reaches too far, and a default route that is changed.
    ...[8, 9, 10, 12].map(n => route("r1", `del 10.6.${n}.0/24`)), route("r1", "add 10.6.0.0/20 via 10.6.2.2"), checks({...all(C5), "others-go-to-isp": false}),
    route("r1", "del 10.6.0.0/20"), route("r1", "replace default via 10.6.2.2"), checks({...all(C5), "default-goes-to-isp": false, "others-go-to-isp": false}),
    // The summary through the wrong router: nothing comes back, and no line about a shorter way.
    up("routes-task", "no-routes"), route("r1", "add 10.6.8.0/21 via 10.6.3.3"), ["on r1 ping -c 1 -W 2 10.6.8.1", /^PING [^\n]*\n\n--- /],
    // unreachable and prohibit drop the packet too, and tell the sender.
    up("routes-task", "no-routes"), route("r1", "add 10.6.8.0/21 via 10.6.2.2"),
    route("r2", "add unreachable 10.6.8.0/21"), ["on isp ping -c 1 10.6.14.1", "Destination Host Unreachable"], route("r2", "del 10.6.8.0/21"),
    route("r2", "add prohibit 10.6.8.0/21"), ["on isp ping -c 1 10.6.14.1", "Packet filtered"],
  ],
};
