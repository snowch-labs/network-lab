// The commands that chapter 23 (docs/chapters/vlans.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the checks must still fail (issue #20).
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
// Runs all the checks of a network, and looks at some of them.
const partly = (names, want) => [checks(all(names))[0], new RegExp("LAB-CHECK " + Object.entries(want).map(([n, ok]) => `(?=.* ${n}=${ok ? "pass" : "fail"}\\b)`.replace("(?=.* ", "(?=(?:.* )?")).join(""))];
const all = (names, result = true) => Object.fromEntries(names.map(n => [n, result]));
// Every command on every host, with its output cut to nothing: only what it does counts.
const everywhere = (hosts, commands) => hosts.map(h => [`${commands.map(c => `on ${h} 'timeout -s INT 3 ${c}' >/dev/null 2>&1`).join("; ")}; echo tried`, "tried"]);
const on = (host, ...commands) => commands.map(c => [`on ${host} ${c}`, /^$/]);          // these print nothing
const REPLY = "1 received, 0% packet loss", SILENT = /1 packets transmitted, 0 received, (?:\+1 errors, )?100% packet loss/;
const replies = (host, address, ttl = 64) => [`on ${host} ping -c 1 ${address}`, new RegExp(`64 bytes from ${address.replaceAll(".", "\\.")}: icmp_seq=1 ttl=${ttl} time=[\\d.]+ ms[^]*${REPLY}`)];
const hostDown = from => `From ${from} icmp_seq=1 Destination Host Unreachable`;
const MAC = "(?:[0-9a-f]{2}:){5}[0-9a-f]{2}", T = "[\\d:.]+";
// The table of bridge vlan: rows are [port, VLANs with their words], such as ["eth0", "10 PVID Egress Untagged"].
const HOST = " PVID Egress Untagged";
const table = (...rows) => new RegExp("^port +vlan-id *\\n" + rows.map(([port, ...vlans]) => vlans.map((v, i) => `${i ? "" : port} +${v} *`).join("\\n")).join("\\n") + "$");
// A line of tcpdump -e for a ping packet, with its tag or without one.
const frame = (from, to, vlan, a, b, what) => `${T} ${from} > ${to}, ethertype ${vlan ? `802\\.1Q \\(0x8100\\), length 102: vlan ${vlan}, p 0, ethertype IPv4 \\(0x0800\\), ` : "IPv4 \\(0x0800\\), length 98: "}${a} > ${b}: ICMP echo ${what}, id \\d+, seq 1, length 64`;
const lines = (...patterns) => new RegExp(patterns.join("\\n"));
const A = "02:00:00:00:00:0a", B = "02:00:00:00:00:0b", C = "02:00:00:00:00:0c";

// 23.1
const F1 = ["desk-reaches-server", "server-port-only-in-30", "other-ports-unchanged", "ports-on-switch", "switch-looks-at-vlans", "desk-address-unchanged", "phone-address-unchanged", "server-address-unchanged"];
const H1 = ["server-port-has-30", "server-port-is-for-a-host"];
const B1 = {...all(F1), "desk-reaches-server": false, "server-port-only-in-30": false, ...all(H1, false)}, G1 = all([...F1, ...H1]);
// 23.2
const F2 = ["phones-reach-each-other", "desks-reach-each-other", ...[1, 2].flatMap(n => [`host-ports-of-floor-${n}-unchanged`, `ports-on-floor-${n}`, `floor-${n}-looks-at-vlans`, `desk-${n}-address-unchanged`, `phone-${n}-address-unchanged`])];
const H2 = ["cable-of-floor-1-as-before", "cable-of-floor-2-has-30", "cable-of-floor-2-has-40", "floor-2-tags-40"];
const G2 = all([...F2, ...H2]), B2 = {...G2, "phones-reach-each-other": false, "cable-of-floor-2-has-40": false, "floor-2-tags-40": false};
// 23.3
const F3 = ["desk-reaches-camera", "phone-reaches-camera", "camera-reaches-desk", "desk-reaches-phone", "desk-address-unchanged", "phone-address-unchanged", "camera-address-unchanged", "host-ports-unchanged", "router-port-unchanged", "ports-on-switch", "switch-looks-at-vlans", "r1-has-the-other-two"];
const r1 = (v, host) => [`r1-has-${host}-address`, `r1-has-vlan-${v}`, `r1-name-${v}-is-taken`, `r1-vlan-${v}-has-address`, `r1-vlan-${v}-has-no-24`, `r1-address-${v}-elsewhere`, `r1-vlan-${v}-is-on`];
const H3 = r1(50, "camera"), DONE50 = {"r1-has-camera-address": false, "r1-vlan-50-has-no-24": false, "r1-address-50-elsewhere": false};
const G3 = {...all([...F3, ...H3]), ...DONE50}, B3 = {...G3, "desk-reaches-camera": false, "phone-reaches-camera": false, "camera-reaches-desk": false, ...all(H3, false)};
const add50 = ["ip link add link eth0 name eth0.50 type vlan id 50", "ip addr add 10.23.50.1/24 dev eth0.50", "ip link set eth0.50 up"];
// The task
const FT = ["desk-reaches-phone", "desk-reaches-guest", "phone-reaches-guest", "phone-reaches-desk", "guest-reaches-desk", "phone-port-only-in-20", "guest-port-only-in-30", "desk-port-unchanged", "ports-on-switch", "switch-looks-at-vlans", "desk-address-unchanged", "phone-address-unchanged", "guest-address-unchanged"];
const HT = ["router-port-tags-10", "r1-has-vlan-10-as-before", ...[["phone", 20], ["guest", 30]].flatMap(([h, v]) => [`${h}-port-has-${v}`, `${h}-port-is-for-a-host`, `router-port-has-${v}`, `router-port-tags-${v}`, ...r1(v, h)])];
const RIGHT = ["desk-port-unchanged", "ports-on-switch", "switch-looks-at-vlans", "desk-address-unchanged", "phone-address-unchanged", "guest-address-unchanged", "router-port-tags-10", "r1-has-vlan-10-as-before"];
const BT = {...all([...FT, ...HT], false), ...all(RIGHT)};
const GT = {...all([...FT, ...HT]), "r1-has-phone-address": false, "r1-has-guest-address": false, "r1-vlan-20-has-no-24": false, "r1-address-20-elsewhere": false, "r1-vlan-30-has-no-24": false, "r1-address-30-elsewhere": false};
const some = (state, change) => ({...state, ...change});

const EX1 = ["bridge vlan", "ping -c 1 10.0.1.30", "ping -c 1 10.0.1.20", "bridge vlan add dev eth1 vid 10 pvid untagged", "bridge vlan del dev eth1 vid 20", "bridge fdb show dynamic"];
const EX2 = ["tcpdump -e -n -c 1 icmp", "tcpdump -e -n -i eth2 -c 1 icmp", "bridge vlan", "bridge vlan del dev eth2 vid 20", "ping -c 1 10.0.2.40", "bridge vlan add dev eth2 vid 20"];
const EX3 = ["tcpdump -e -n -i eth0 -c 2 icmp", "ip addr", "ip route", "tcpdump -e -n -i eth0.10 -c 2 icmp", "ping -c 1 10.0.2.20", "ip link add link eth0 name eth0.10 type vlan id 10", "ip addr add 10.0.1.1/24 dev eth0.10", "ip link set eth0.10 up"];

export const sections = {
  "23.1": [
    up("vlan-two-numbers"),
    ["on pc-a ping -c 1 10.0.1.20", lines("From 10\\.0\\.1\\.10 icmp_seq=1 Destination Host Unreachable", "", "--- 10\\.0\\.1\\.20 ping statistics ---", "1 packets transmitted, 0 received, \\+1 errors, 100% packet loss, time 0ms")],
    ["on switch bridge vlan", table(["eth0", "10" + HOST], ["eth1", "20" + HOST], ["eth2", "10" + HOST])],
    ["on pc-a ip route", /^10\.0\.1\.0\/24 dev eth0 /],
    // Try it
    replies("pc-a", "10.0.1.30"),
    ["on switch bridge fdb show dynamic", /^02:00:00:00:00:0a dev eth0 vlan 10 master br0 ?\n02:00:00:00:00:0c dev eth2 vlan 10 master br0 ?$|^02:00:00:00:00:0c dev eth2 vlan 10 master br0 ?\n02:00:00:00:00:0a dev eth0 vlan 10 master br0 ?$/],
    ...on("switch", "bridge vlan add dev eth1 vid 10 pvid untagged"),
    ["on switch bridge vlan", table(["eth0", "10" + HOST], ["eth1", "10" + HOST, "20 Egress Untagged"], ["eth2", "10" + HOST])],
    replies("pc-a", "10.0.1.20"),
    ...on("switch", "bridge vlan del dev eth1 vid 20"),
    ["on switch bridge vlan", table(["eth0", "10" + HOST], ["eth1", "10" + HOST], ["eth2", "10" + HOST])],
    ["on switch bridge vlan add dev eth1 vid 5000", 'Invalid VLAN ID "5000"'], ["on switch bridge vlan add dev eth1 vid 4095", /Invalid|not|error/i], ...on("switch", "bridge vlan add dev eth1 vid 4094", "bridge vlan add dev eth1 vid 1"),
    // Back again, and a switch that does not look at the numbers
    up("vlan-two-numbers"), ...on("switch", "ip link set br0 type bridge vlan_filtering 0"), replies("pc-a", "10.0.1.20"),
    ...on("switch", "ip link set br0 type bridge vlan_filtering 1"), ["on switch bridge vlan", table(["eth0", "10" + HOST], ["eth1", "20" + HOST], ["eth2", "10" + HOST])],
    // As Linux makes a switch: every port is in VLAN 1.
    ["on switch 'ip link add new type bridge vlan_filtering 1; ip link set eth1 master new; bridge vlan show dev eth1'", table(["eth1", "1" + HOST])],
    // A broadcast of pc-a gets to pc-c and not to pc-b.
    up("vlan-two-numbers"), ["(for h in pc-b pc-c; do on $h 'timeout -s INT 8 tcpdump -n -c 1 arp' 2>/dev/null | sed s/^/$h:/ & done; sleep 4; on pc-a ping -c 1 10.0.1.77 >/dev/null; wait) | sort", /^(?:pc-b:\s*)?pc-c:[^\n]*Request who-has 10\.0\.1\.77 [^\n]*$/],
  ],
  "23.1-fix": [
    up("vlan-wrong-number", "server-in-phones"), checks(B1),
    ["on desk ping -c 1 10.23.30.20", hostDown("10.23.30.10")],
    ["on switch bridge vlan", table(["eth0", "30" + HOST], ["eth1", "40" + HOST], ["eth2", "40" + HOST])],
    ...on("switch", "bridge vlan add dev eth2 vid 30 pvid untagged"), checks(some(G1, {"server-port-only-in-30": false})), replies("desk", "10.23.30.20"),
    ...on("switch", "bridge vlan del dev eth2 vid 40"), checks(G1),
    // The other way round
    up("vlan-wrong-number", "server-in-phones"), ...on("switch", "bridge vlan del dev eth2 vid 40"), checks(B1), ...on("switch", "bridge vlan add dev eth2 vid 30 pvid untagged"), checks(G1),
    // Without the two words, and then with them
    up("vlan-wrong-number", "server-in-phones"), ...on("switch", "bridge vlan add dev eth2 vid 30"), checks(some(B1, {"server-port-has-30": true})),
    ...on("switch", "bridge vlan add dev eth2 vid 30 pvid"), checks(some(B1, {"server-port-has-30": true})), ...on("switch", "bridge vlan add dev eth2 vid 30 pvid untagged"), checks(some(G1, {"server-port-only-in-30": false})),
  ],
  "23.1-not": [
    up("vlan-wrong-number", "server-in-phones"), ...everywhere(["desk", "phone", "server", "switch"], EX1), checks(some(B1, {"other-ports-unchanged": false})),
    up("vlan-wrong-number", "server-in-phones"), ...on("switch", "ip link set br0 type bridge vlan_filtering 0"), replies("desk", "10.23.30.20"), checks(some(B1, {"desk-reaches-server": true, "switch-looks-at-vlans": false})),
    up("vlan-wrong-number", "server-in-phones"), ...on("switch", "bridge vlan add dev eth0 vid 40 pvid untagged"), replies("desk", "10.23.30.20"), checks(some(B1, {"desk-reaches-server": true, "other-ports-unchanged": false})),
    up("vlan-wrong-number", "server-in-phones"), ...on("switch", "ip link set eth2 nomaster"), ["on switch bridge vlan add dev eth2 vid 30 pvid untagged", /RTNETLINK answers|Error/], checks(some(B1, {"ports-on-switch": false})),
    ...on("switch", "ip link set eth2 master br0", "bridge vlan add dev eth2 vid 30 pvid untagged"), [checks(all(["ports-on-switch"]))[0]], checks(G1),
  ],
  "23.2": [
    up("vlan-trunk", "pc-a-pings"),
    ["on pc-c tcpdump -e -n -c 1 icmp", lines(frame(A, C, null, "10\\.0\\.1\\.10", "10\\.0\\.1\\.30", "request"), "1 packet captured")],
    ["on switch-2 tcpdump -e -n -i eth2 -c 1 icmp", lines("listening on eth2, link-type EN10MB \\(Ethernet\\), snapshot length 262144 bytes", frame(A, C, 10, "10\\.0\\.1\\.10", "10\\.0\\.1\\.30", "request"), "1 packet captured")],
    ["on switch-1 tcpdump -e -n -i eth2 -c 1 icmp", lines(frame(A, C, 10, "10\\.0\\.1\\.10", "10\\.0\\.1\\.30", "request"))],
    ["on switch-1 tcpdump -e -n -i eth0 -c 1 icmp", lines(frame(A, C, null, "10\\.0\\.1\\.10", "10\\.0\\.1\\.30", "request"))],
    ...["switch-1", "switch-2"].map(s => [`on ${s} bridge vlan`, table(["eth0", "10" + HOST], ["eth1", "20" + HOST], ["eth2", "10", "20"])]),
    // Try it
    replies("pc-b", "10.0.2.40"),
    ["(on switch-2 tcpdump -e -n -i eth2 -c 1 host 10.0.2.20 2>/dev/null & sleep 3; on pc-b ping -c 1 10.0.2.40 >/dev/null; wait)", / vlan 20, p 0, ethertype/],
    ...on("switch-2", "bridge vlan del dev eth2 vid 20"), ["on switch-2 bridge vlan", table(["eth0", "10" + HOST], ["eth1", "20" + HOST], ["eth2", "10"])],
    ["on pc-b ping -c 1 10.0.2.40", SILENT], replies("pc-a", "10.0.1.30"),
    ...on("switch-2", "bridge vlan add dev eth2 vid 20"), ["on switch-2 bridge vlan", table(["eth0", "10" + HOST], ["eth1", "20" + HOST], ["eth2", "10", "20"])], replies("pc-b", "10.0.2.40"),
    ["on pc-c tcpdump -e -n -c 1 icmp", lines(frame(A, C, null, "10\\.0\\.1\\.10", "10\\.0\\.1\\.30", "request"))],
  ],
  "23.2-fix": [
    up("vlan-one-dropped", "forty-is-dropped"), checks(B2),
    ["on phone-1 ping -c 1 10.23.40.20", hostDown("10.23.40.10")], replies("desk-1", "10.23.30.20"),
    ["on floor-1 bridge vlan", table(["eth0", "30" + HOST], ["eth1", "40" + HOST], ["eth2", "30", "40"])], ["on floor-2 bridge vlan", table(["eth0", "30" + HOST], ["eth1", "40" + HOST], ["eth2", "30"])],
    ...on("floor-2", "bridge vlan add dev eth2 vid 40 pvid untagged"), checks(some(B2, {"cable-of-floor-2-has-40": true})),
    ...on("floor-2", "bridge vlan add dev eth2 vid 40"), checks(G2), replies("phone-1", "10.23.40.20"),
    // The number 40 without a tag, at both ends, works too
    up("vlan-one-dropped", "forty-is-dropped"), ...on("floor-1", "bridge vlan add dev eth2 vid 40 pvid untagged"), ...on("floor-2", "bridge vlan add dev eth2 vid 40 pvid untagged"), partly([...F2, ...H2], all(F2)),
  ],
  "23.2-not": [
    up("vlan-one-dropped", "forty-is-dropped"), ...everywhere(["floor-1", "floor-2", "desk-1", "phone-1"], EX2), checks(some(B2, {"cable-of-floor-1-as-before": false})),
    up("vlan-one-dropped", "forty-is-dropped"), ...on("floor-2", "bridge vlan add dev eth2 vid 40", "bridge vlan del dev eth2 vid 30"), checks(some(G2, {"desks-reach-each-other": false, "cable-of-floor-2-has-30": false})),
    up("vlan-one-dropped", "forty-is-dropped"), ...on("floor-2", "bridge vlan add dev eth1 vid 30 pvid untagged"), checks(some(B2, {"host-ports-of-floor-2-unchanged": false})),
    up("vlan-one-dropped", "forty-is-dropped"), ...on("floor-1", "ip link set br0 type bridge vlan_filtering 0"), ...on("floor-2", "ip link set br0 type bridge vlan_filtering 0"), partly([...F2, ...H2], {"phones-reach-each-other": true, "floor-1-looks-at-vlans": false, "floor-2-looks-at-vlans": false}),
  ],
  "23.3": [
    up("vlan-one-cable", "pc-a-pings"),
    ["on r1 tcpdump -e -n -i eth0 -c 2 icmp", lines(frame(A, MAC, 10, "10\\.0\\.1\\.10", "10\\.0\\.2\\.20", "request"), frame(MAC, B, 20, "10\\.0\\.1\\.10", "10\\.0\\.2\\.20", "request"), "2 packets captured")],
    ["on r1 ip addr", new RegExp(`2: eth0@if\\d+: <BROADCAST,MULTICAST,UP,LOWER_UP> [^\\n]*\\n    link/ether (${MAC}) [^\\n]*\\n3: eth0\\.10@eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP [^\\n]*\\n    link/ether \\1 [^\\n]*\\n    inet 10\\.0\\.1\\.1/24 [^]*4: eth0\\.20@eth0: [^\\n]*\\n    link/ether \\1 [^\\n]*\\n    inet 10\\.0\\.2\\.1/24 `)],
    ["on r1 ip route", /^10\.0\.1\.0\/24 dev eth0\.10 proto kernel scope link src 10\.0\.1\.1 *\n10\.0\.2\.0\/24 dev eth0\.20 proto kernel scope link src 10\.0\.2\.1 *$/],
    // Try it
    replies("pc-a", "10.0.2.20", 63),
    ["on r1 tcpdump -e -n -i eth0.10 -c 2 icmp", lines(frame(A, MAC, null, "10\\.0\\.1\\.10", "10\\.0\\.2\\.20", "request"), frame(MAC, A, null, "10\\.0\\.2\\.20", "10\\.0\\.1\\.10", "reply"))],
    ["on r1 tcpdump -e -n -i eth0 -c 4 icmp", lines(frame(A, MAC, 10, "10\\.0\\.1\\.10", "10\\.0\\.2\\.20", "request"), frame(MAC, B, 20, "10\\.0\\.1\\.10", "10\\.0\\.2\\.20", "request"), frame(B, MAC, 20, "10\\.0\\.2\\.20", "10\\.0\\.1\\.10", "reply"), frame(MAC, A, 10, "10\\.0\\.2\\.20", "10\\.0\\.1\\.10", "reply"))],
    ["on switch bridge vlan", table(["eth0", "10" + HOST], ["eth1", "20" + HOST], ["eth2", "10", "20"])],
    // What the text says of names and numbers
    ["on r1 ip link add link eth0 name eth0.20 type vlan id 20", "RTNETLINK answers: File exists"], ["on r1 ip link add link eth0 name other type vlan id 20", "Error: 8021q: VLAN device already exists."],
    ...on("r1", "ip link del eth0.20", "ip link add link eth0 name phones type vlan id 20", "ip addr add 10.0.2.1/24 dev phones", "ip link set phones up"), replies("pc-a", "10.0.2.20", 63),
  ],
  "23.3-fix": [
    up("vlan-no-interface", "no-interface-for-50"), checks(B3),
    ["on desk ping -c 1 10.23.50.10", "From 10.23.30.1 icmp_seq=1 Destination Net Unreachable"], ["on camera ping -c 1 10.23.50.1", hostDown("10.23.50.10")],
    ["on r1 ip addr", /eth0\.30@eth0[^]*eth0\.40@eth0(?![^]*eth0\.50)/],
    ...on("r1", add50[0]), checks(some(B3, {"r1-has-vlan-50": true, "r1-name-50-is-taken": true})),
    ...on("r1", add50[1]), checks(some(G3, {"desk-reaches-camera": false, "phone-reaches-camera": false, "camera-reaches-desk": false, "r1-vlan-50-is-on": false})),
    ...on("r1", add50[2]), checks(G3), replies("desk", "10.23.50.10", 63),
    // On before the address, and another name
    up("vlan-no-interface", "no-interface-for-50"), ...on("r1", "ip link add link eth0 name camera type vlan id 50", "ip link set camera up"), checks(some(B3, {"r1-has-vlan-50": true, "r1-vlan-50-is-on": true})),
    ...on("r1", "ip addr add 10.23.50.1 dev camera"), checks(some(B3, {"r1-has-vlan-50": true, "r1-vlan-50-is-on": true, "r1-vlan-50-has-no-24": true})),
    ...on("r1", "ip addr add 10.23.50.1/24 dev camera"), checks(some(G3, {"r1-name-50-is-taken": false, "r1-vlan-50-has-no-24": true})),
  ],
  "23.3-not": [
    up("vlan-no-interface", "no-interface-for-50"), ...everywhere(["r1", "switch", "desk", "camera"], EX3), checks(B3),
    up("vlan-no-interface", "no-interface-for-50"), ...on("r1", "ip link add link eth0 name eth0.50 type vlan id 5", ...add50.slice(1)), checks(some(B3, {"r1-name-50-is-taken": true, "r1-address-50-elsewhere": true})),
    ...on("r1", "ip link del eth0.50", ...add50), checks(G3),
    up("vlan-no-interface", "no-interface-for-50"), ...on("r1", "ip addr add 10.23.50.1/24 dev eth0"), checks(some(B3, {"r1-address-50-elsewhere": true})),
    ...on("r1", ...add50), partly([...F3, ...H3], {"r1-vlan-50-has-address": true, "r1-address-50-elsewhere": true, "desk-reaches-camera": false}), ...on("r1", "ip addr del 10.23.50.1/24 dev eth0"), checks(G3),
  ],
  "23.3-address": [
    // The camera's own address on r1: r1 answers the pings, and the camera is still alone.
    up("vlan-no-interface", "no-interface-for-50"), ...on("r1", add50[0], "ip addr add 10.23.50.10/24 dev eth0.50", add50[2]), checks(some(B3, {"desk-reaches-camera": true, "phone-reaches-camera": true, "r1-has-vlan-50": true, "r1-name-50-is-taken": true, "r1-vlan-50-is-on": true, "r1-has-camera-address": true})),
    ...on("r1", "ip addr del 10.23.50.10/24 dev eth0.50", add50[1]), checks(G3),
    // An address without /24 in the wrong place goes away with /32 only.
    up("vlan-no-interface", "no-interface-for-50"), ...on("r1", "ip addr add 10.23.50.1 dev eth0", ...add50), partly([...F3, ...H3], {"r1-address-50-elsewhere": true, "r1-vlan-50-has-address": true}), ["on r1 ip addr del 10.23.50.1/24 dev eth0", /Cannot assign/], ...on("r1", "ip addr del 10.23.50.1/32 dev eth0"), checks(G3),
    up("vlan-no-interface", "no-interface-for-50"), ...on("desk", ...add50), ...on("r1", ...add50), partly([...F3, ...H3], {"desk-reaches-camera": false, "desk-address-unchanged": true, "r1-vlan-50-is-on": true}),
    up("vlan-no-interface", "no-interface-for-50"), ...on("switch", "bridge vlan add dev eth2 vid 30 pvid untagged"), checks(some(B3, {"host-ports-unchanged": false})),
    up("vlan-no-interface", "no-interface-for-50"), ...on("r1", ...add50, "ip link del eth0.40"), checks(some(G3, {"phone-reaches-camera": false, "desk-reaches-phone": false, "r1-has-the-other-two": false})),
  ],
  "task": [
    up("vlan-task", "only-the-desk-is-done"), checks(BT),
    ["on switch bridge vlan", table(["eth0", "10" + HOST], ["eth1", "1" + HOST], ["eth2", "1" + HOST], ["eth3", "10"])],
    ["on r1 ip route", /^10\.23\.10\.0\/24 dev eth0\.10 [^\n]*$/], replies("desk", "10.23.10.1"), ["on desk ping -c 1 10.23.20.10", "From 10.23.10.1 icmp_seq=1 Destination Net Unreachable"],
    ...on("switch", "bridge vlan add dev eth1 vid 20 pvid untagged"), partly([...FT, ...HT], {"phone-port-only-in-20": false, "phone-port-has-20": true, "phone-port-is-for-a-host": true}),
    ...on("switch", "bridge vlan del dev eth1 vid 1", "bridge vlan add dev eth2 vid 30 pvid untagged", "bridge vlan del dev eth2 vid 1"), partly([...FT, ...HT], {"phone-port-only-in-20": true, "guest-port-only-in-30": true, "router-port-has-20": false, "router-port-has-30": false}),
    ...on("switch", "bridge vlan add dev eth3 vid 20", "bridge vlan add dev eth3 vid 30"), partly([...FT, ...HT], {"router-port-tags-20": true, "router-port-tags-30": true, "router-port-tags-10": true, "r1-has-vlan-20": false, "r1-has-vlan-30": false}),
    ["on switch bridge vlan", table(["eth0", "10" + HOST], ["eth1", "20" + HOST], ["eth2", "30" + HOST], ["eth3", "10", "20", "30"])],
    ...on("r1", "ip link add link eth0 name eth0.20 type vlan id 20", "ip addr add 10.23.20.1/24 dev eth0.20", "ip link set eth0.20 up"), partly([...FT, ...HT], {"desk-reaches-phone": true, "desk-reaches-guest": false, "r1-vlan-20-is-on": true, "r1-has-vlan-30": false}),
    ...on("r1", "ip link add link eth0 name eth0.30 type vlan id 30", "ip addr add 10.23.30.1/24 dev eth0.30", "ip link set eth0.30 up"), checks(GT),
    replies("desk", "10.23.20.10", 63), replies("guest", "10.23.20.10", 63),
    // The word of part 2
    ["on switch bridge -s vlan show dev eth3", /eth3 +10 *\n +RX: \d+ bytes \d+ packets *\n +TX: [1-9]\d* bytes \d+ packets *\n +20 *\n +RX: [1-9]\d* bytes/], ["on switch bridge -statistics vlan show dev eth3", /RX: \d+ bytes/], ...["-stats", "-st", "-stat", "--statistics", "--s"].map(o => [`on switch bridge ${o} vlan show dev eth3`, /RX: \d+ bytes/]),
    ["on switch bridge -d vlan show dev eth3", /state forwarding mcast_router 1(?![^]*RX)/],
  ],
  "task-not": [
    up("vlan-task", "only-the-desk-is-done"),
    // Both words forgotten at a host's port, and given at the router's
    ...on("switch", "bridge vlan add dev eth1 vid 20"), partly([...FT, ...HT], {"phone-port-has-20": true, "phone-port-is-for-a-host": false}),
    ...on("switch", "bridge vlan add dev eth3 vid 20 pvid untagged"), partly([...FT, ...HT], {"router-port-has-20": true, "router-port-tags-20": false}), ...on("switch", "bridge vlan add dev eth3 vid 20"), partly([...FT, ...HT], {"router-port-tags-20": true, "router-port-tags-10": true}),
    // The two numbers swapped at the switch: every host is alone
    up("vlan-task", "only-the-desk-is-done"), ...on("switch", "bridge vlan add dev eth1 vid 30 pvid untagged", "bridge vlan del dev eth1 vid 1", "bridge vlan add dev eth2 vid 20 pvid untagged", "bridge vlan del dev eth2 vid 1", "bridge vlan add dev eth3 vid 20", "bridge vlan add dev eth3 vid 30"),
    ...on("r1", ...[20, 30].flatMap(v => [`ip link add link eth0 name eth0.${v} type vlan id ${v}`, `ip addr add 10.23.${v}.1/24 dev eth0.${v}`, `ip link set eth0.${v} up`])),
    partly([...FT, ...HT], {"desk-reaches-phone": false, "desk-reaches-guest": false, "phone-port-only-in-20": false, "guest-port-only-in-30": false, "phone-port-has-20": false}),
    // The guest's own address on r1
    up("vlan-task", "only-the-desk-is-done"), ...on("switch", "bridge vlan add dev eth2 vid 30 pvid untagged", "bridge vlan del dev eth2 vid 1"), ...on("r1", "ip addr add 10.23.30.10/24 dev eth0"), partly([...FT, ...HT], {"desk-reaches-guest": true, "guest-reaches-desk": false, "guest-port-only-in-30": true, "r1-has-guest-address": true, "r1-vlan-30-has-address": false}),
    // Everything in VLAN 1, as before: the example of 23.1 the other way round
    up("vlan-task", "only-the-desk-is-done"), ...on("switch", "ip link set br0 type bridge vlan_filtering 0"), partly([...FT, ...HT], {"desk-reaches-phone": false, "switch-looks-at-vlans": false}),
    ["free", /Mem:/],
  ],
};
