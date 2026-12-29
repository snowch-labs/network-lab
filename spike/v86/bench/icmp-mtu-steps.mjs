// The commands that chapter 7 (docs/chapters/icmp-mtu.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the checks must still fail (issue #20).
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=1 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const all = (names, result = true) => Object.fromEntries(names.map(n => [n, result]));
// Every command on every host at the same time, with its output cut to nothing: only what it does counts.
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 2 ${c}'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/;
const on = (host, command, want) => [`on ${host} ${command}`, want];
const ping = (host, words, want) => on(host, `ping -c 1 ${words}`, want);
const reply = (address, ttl, bytes = 64) => `${bytes} bytes from ${address}: icmp_seq=1 ttl=${ttl} time=`;
const from = (address, words) => `From ${address} icmp_seq=1 ${words}`;
const tooBig = (address, mtu) => from(address, `Frag needed and DF set (mtu = ${mtu})`);
const SILENT = /^PING [^\n]*\n\n--- [^\n]*\n1 packets transmitted, 0 received, 100% packet loss/;
// tcpdump on one host while another one sends. Each line of the capture, after its time, must begin with the words given.
// The size ends the file, so nothing else was captured.
const watch = (host, sender, command, ...lines) => [
  `on ${host} 'timeout -s INT 5 tcpdump -n icmp >/tmp/seen 2>/dev/null &'; sleep 2; on ${sender} ${command} >/dev/null; sleep 4; on ${host} cat /tmp/seen`,
  new RegExp("^" + lines.map(l => `[\\d:.]+ IP ${esc(l).replace(/ID/g, "\\d+")}`).join("\\n") + "$")];

const C1 = ["pc-reaches-server", "r2-sends-net1-to-r1"], H1 = ["r2-sends-pc-to-r1", "r2-knows-no-way", "request-arrives", "pc-gets-past-r1"];
const OLD1 = {...all([...C1, "r2-sends-pc-to-r1"], false), "r2-knows-no-way": true, "request-arrives": true, "pc-gets-past-r1": true}, OK1 = {...all([...C1, ...H1]), "r2-knows-no-way": false};
const S2 = ["pc-starts-at-64", "r1-starts-at-64", "r2-starts-at-64", "r3-starts-at-64"], C2 = ["pc-reaches-server", "server-starts-at-64", ...S2], H2 = "server-start-changed";
const OLD2 = {...all([...C2, H2], false), ...all(S2)};
const O3 = ["pc-is-1500", "r1-is-1500", "r2-other-is-1500", "r3-is-1500", "server-is-1500"];
const OLD3 = {"large-gets-through": false, "r2-link-is-1500": false, ...all(O3), "r2-link-is-1000": true}, OK3 = {...all(Object.keys(OLD3)), "r2-link-is-1000": false};
const S4 = ["r1-firewall-as-it-was", "narrow-link-as-it-was", "server-link-as-it-was", "pc-is-1500", "r1-is-1500", "r2-is-1500", "r3-other-is-1500"];
const OLD4 = {"pc-hears-too-big": false, ...all(S4), "r2-still-drops": true}, OK4 = {...OLD4, "pc-hears-too-big": true, "r2-still-drops": false};
const L5 = ["r1-links-as-they-were", "r2-links-as-they-were", "r3-links-as-they-were", "server-link-as-it-was"], P5 = ["pc-is-1500", "pc-is-1420", "pc-is-1360", "pc-is-1288"];
const task = (fits, which, small = false) => ({"pc-sends-what-fits": fits, "largest-gets-through": true, ...all(L5), ...all(P5, false), ...(which ? {[which]: true} : {}), "pc-not-too-large": fits || small});
const mtu = (host, dev, size) => on(host, `ip link set ${dev} mtu ${size}`, NONE);
const START = "net.ipv4.ip_default_ttl", start = (host, n) => on(host, `sysctl -w ${START}=${n}`, `${START} = ${n}`);

export const sections = {
  "7.1": [
    up("icmp-no-host"),
    ping("pc", "10.0.3.99", from("10.0.12.2", "Destination Host Unreachable")),
    ping("pc", "10.0.9.10", from("10.0.12.2", "Destination Net Unreachable")),
    ping("pc", "10.0.3.10", reply("10.0.3.10", 62)),
    [`on r1 'timeout -s INT 9 tcpdump -n -c 2 icmp >/tmp/seen 2>/dev/null &'; sleep 2; on pc ping -c 1 10.0.3.99 >/dev/null; sleep 1; on r1 cat /tmp/seen`,
      /^[\d:.]+ IP 10\.0\.1\.10 > 10\.0\.3\.99: ICMP echo request, id \d+, seq 1, length 64\n[\d:.]+ IP 10\.0\.12\.2 > 10\.0\.1\.10: ICMP host 10\.0\.3\.99 unreachable, length 92$/],
    // The other rows of the table.
    ping("pc", "-t 1 10.0.3.10", from("10.0.1.1", "Time to live exceeded")),
        ["on r1 'timeout -s INT 5 tcpdump -n icmp >/tmp/seen 2>/dev/null &'; sleep 2; on pc traceroute -n -q 1 -w 1 10.0.3.10 >/dev/null; sleep 4; on r1 cat /tmp/seen", /10\.0\.3\.10 > 10\.0\.1\.10: ICMP 10\.0\.3\.10 udp port \d+ unreachable/],
  ],
  // Four routers on one link. r2 sends r1's packet on to r3, and tells r1 that r3 is nearer. The packet arrives all the same.
  "7.1-redirect": [
    up("routes-three-ways"),
    ["on r2 'sysctl -qw net.ipv4.ip_forward=1; ip route replace 10.8.0.0/16 via 10.0.1.3'; on r3 ip addr add 10.8.1.1/32 dev lo", NONE],
    ping("r1", "10.8.1.1", /icmp_seq=1 Redirect Host\(New nexthop: 10\.0\.1\.3\)[^]*64 bytes from 10\.8\.1\.1: icmp_seq=1 /),
  ],
  "7.1-fix": [
    up("icmp-lost-reply", "no-way-back"),
    ping("pc", "-W 2 10.7.3.10", SILENT),
    watch("server", "pc", "ping -c 1 -W 1 10.7.3.10", "10.7.1.10 > 10.7.3.10: ICMP echo request, id ID, seq 1, length 64", "10.7.3.10 > 10.7.1.10: ICMP echo reply, id ID, seq 1, length 64", "10.7.23.2 > 10.7.3.10: ICMP net 10.7.1.10 unreachable, length 92"),
    checks(OLD1), ...everywhere(["pc", "r1", "r2", "r3", "server"], ["ping -c 1 10.0.3.99", "tcpdump -n -c 2 icmp", "ping -c 1 10.0.9.10"]), checks(OLD1),
    // The pc alone, a way that does not lead to r1, and a default route that does.
    on("r2", "ip route add 10.7.1.10/32 via 10.7.12.1", NONE), checks({...OK1, "r2-sends-net1-to-r1": false}), on("r2", "ip route del 10.7.1.10/32", NONE),
    on("r2", "ip route add default via 10.7.23.3", NONE), checks({...OLD1, "r2-knows-no-way": false}), on("r2", "ip route replace default via 10.7.12.1", NONE), checks(OK1), on("r2", "ip route del default", NONE),
    on("r2", "ip route add 10.7.1.0/24 via 10.7.12.1", NONE), checks(OK1), ping("pc", "10.7.3.10", reply("10.7.3.10", 61)),
    on("server", "ip link set eth0 down", NONE), checks({...OK1, "pc-reaches-server": false, "request-arrives": false}), on("server", "ip link set eth0 up; on server ip route add default via 10.7.3.1", NONE),
    on("r2", "ip route del 10.7.1.0/24", NONE), on("pc", "ip route del default", NONE), checks({...OLD1, "pc-gets-past-r1": false}),
  ],
  "7.2": [
    up("ttl-far-server"),
    ping("pc", "10.0.3.10", reply("10.0.3.10", 61)), ping("pc", "10.0.2.20", reply("10.0.2.20", 126)),
    on("office", `sysctl ${START}`, /^net\.ipv4\.ip_default_ttl = 128$/),
    ping("pc", "-t 3 10.0.3.10", from("10.0.23.3", "Time to live exceeded")), ping("pc", "-t 4 10.0.3.10", reply("10.0.3.10", 61)),
  ],
  "7.2-fix": [
    up("ttl-short-life", "starts-at-3"),
    ping("r3", "10.7.3.10", reply("10.7.3.10", 3)), ping("r2", "10.7.3.10", reply("10.7.3.10", 2)), ping("r1", "10.7.3.10", reply("10.7.3.10", 1)), ping("pc", "-W 2 10.7.3.10", SILENT),
    watch("server", "pc", "ping -c 1 -W 1 10.7.3.10", "10.7.1.10 > 10.7.3.10: ICMP echo request, id ID, seq 1, length 64", "10.7.3.10 > 10.7.1.10: ICMP echo reply, id ID, seq 1, length 64", "10.7.12.1 > 10.7.3.10: ICMP time exceeded in-transit, length 92"),
    checks(OLD2), ...everywhere(["pc", "r1", "r2", "r3", "server"], ["ping -c 1 10.0.3.10", `sysctl ${START}`, "ping -c 1 -t 3 10.0.3.10"]), checks(OLD2),
    start("pc", 128), checks({...OLD2, "pc-starts-at-64": false}), start("pc", 64),
    start("server", 128), checks({...all([...C2, H2]), "server-starts-at-64": false}), ping("pc", "10.7.3.10", reply("10.7.3.10", 125)),
    start("server", 2), checks({...OLD2, [H2]: true}),
    start("r1", 3), start("r2", 128), start("server", 64), checks({...all([...C2, H2]), "r1-starts-at-64": false, "r2-starts-at-64": false}), start("r1", 64), start("r2", 64),
    checks(all([...C2, H2])), ping("pc", "10.7.3.10", reply("10.7.3.10", 61)),
  ],
  "7.3": [
    up("mtu-narrow-link"),
    ping("pc", "-M do -s 1400 10.0.3.10", tooBig("10.0.1.1", 1400)), ping("pc", "-M do -s 1400 10.0.3.10", "ping: local error: message too long, mtu=1400"),
    ["sleep 2; on pc ping -c 1 -M do -s 1400 10.0.3.10", /^PING 10\.0\.3\.10 \(10\.0\.3\.10\) 1400\(1428\) bytes of data\.\nFrom 10\.0\.1\.1 /],
    ["sleep 2; on pc ping -c 1 -M do -s 1372 10.0.3.10", reply("10.0.3.10", 62, 1380)], ping("pc", "-M do -s 1373 10.0.3.10", tooBig("10.0.1.1", 1400)),
    // Without -M do, the first one is refused in the same words, and the next one is split.
    ["sleep 3; on pc ping -c 1 -s 1400 10.0.3.10; on pc ping -c 1 -s 1400 10.0.3.10", /From 10\.0\.1\.1 icmp_seq=1 Frag needed and DF set \(mtu = 1400\)[^]*1408 bytes from 10\.0\.3\.10/],
    [`sleep 2; on r1 'timeout -s INT 9 tcpdump -n -c 3 icmp >/tmp/seen 2>/dev/null &'; sleep 2; on pc ping -c 1 -s 3000 10.0.3.10; sleep 1; on r1 cat /tmp/seen`,
      /\n3008 bytes from 10\.0\.3\.10: [\s\S]*\n[\d:.]+ IP 10\.0\.1\.10 > 10\.0\.3\.10: ICMP echo request, id \d+, seq 1, length 1480\n[\d:.]+ IP 10\.0\.1\.10 > 10\.0\.3\.10: ip-proto-1\n[\d:.]+ IP 10\.0\.1\.10 > 10\.0\.3\.10: ip-proto-1$/],
    on("r1", "ip link", /eth0@if\d+: <[^>]*> mtu 1500 [\s\S]*eth1@if\d+: <[^>]*> mtu 1400 /),
    // An interface drops what is bigger than its own MTU, and says nothing.
    mtu("r1", "eth0", 1000), ["sleep 2; on pc ping -c 1 -W 2 -M do -s 1300 10.0.3.10", SILENT],
  ],
  "7.3-fix": [
    up("mtu-wrong-setting", "r2-says-1000"),
    ping("pc", "-M do -s 1472 10.7.3.10", tooBig("10.7.12.2", 1000)), on("r2", "ip link", /eth0@if\d+: <[^>]*> mtu 1500 [\s\S]*eth1@if\d+: <[^>]*> mtu 1000 /),
    checks(OLD3), ...everywhere(["pc", "r1", "r2", "r3", "server"], ["ping -c 1 -M do -s 1400 10.0.3.10", "ping -c 1 -M do -s 1372 10.0.3.10", "tcpdump -n -c 3 icmp", "ping -c 1 -s 3000 10.0.3.10", "ip link"]), checks(OLD3),
    mtu("r2", "eth1", 1400), checks({...OLD3, "r2-link-is-1000": false}), mtu("r2", "eth1", 9000), checks({...OK3, "r2-link-is-1500": false}),
    mtu("r2", "eth1", 1500), checks(OK3), ping("pc", "-M do -s 1472 10.7.3.10", reply("10.7.3.10", 61, 1480)),
    mtu("r1", "eth1", 1400), checks({...OK3, "large-gets-through": false, "r1-is-1500": false}),
  ],
  "7.4": [
    up("mtu-firewall"),
    ping("pc", "10.0.3.10", reply("10.0.3.10", 62)), ping("pc", "-M do -s 1400 10.0.3.10", SILENT),
    watch("r2", "pc", "ping -c 1 -W 1 -M do -s 1400 10.0.3.10", "10.0.1.10 > 10.0.3.10: ICMP echo request, id ID, seq 1, length 1408", "10.0.12.2 > 10.0.1.10: ICMP 10.0.3.10 unreachable - need to frag (mtu 1400), length 556"),
    on("r1", "nft list ruleset", /^table ip strict \{\n\tchain transit \{\n\t\ttype filter hook forward priority filter; policy accept;\n\t\ticmp type destination-unreachable drop\n\t\}\n\}$/),
    ping("pc", "10.0.3.99", SILENT), on("r2", "ip route del default", NONE), on("r2", "ip route add 10.0.1.0/24 via 10.0.12.1", NONE), ping("pc", "10.0.9.10", SILENT),
    on("r1", "nft delete table ip strict", NONE), ping("pc", "-M do -s 1400 10.0.3.10", tooBig("10.0.12.2", 1400)),
  ],
  "7.4-fix": [
    up("mtu-silent", "r2-drops-unreachable"),
    ping("pc", "10.7.3.10", reply("10.7.3.10", 61)), ping("pc", "-M do -s 1400 10.7.3.10", SILENT),
    watch("r3", "pc", "ping -c 1 -W 1 -M do -s 1400 10.7.3.10", "10.7.1.10 > 10.7.3.10: ICMP echo request, id ID, seq 1, length 1408", "10.7.23.3 > 10.7.1.10: ICMP 10.7.3.10 unreachable - need to frag (mtu 1300), length 556"),
    ...["r2", "r1"].map(r => watch(r, "pc", "ping -c 1 -W 1 -M do -s 1400 10.7.3.10", "10.7.1.10 > 10.7.3.10: ICMP echo request, id ID, seq 1, length 1408")),
    on("r1", "nft list ruleset", "table ip edge"), on("r2", "nft list ruleset", "table ip core"), on("r3", "nft list ruleset", NONE),
    checks(OLD4), ...everywhere(["pc", "r1", "r2", "r3", "server"], ["ping -c 1 -M do -s 1400 10.0.3.10", "tcpdump -n -c 2 icmp", "nft list ruleset", "nft delete table ip strict"]), checks(OLD4),
  ],
  "7.4-more": [
    up("mtu-silent", "r2-drops-unreachable"),
    // A smaller MTU on the pc, the wrong firewall, and a link that is set to more than it carries.
    mtu("pc", "eth0", 1300), checks({...OLD4, "pc-is-1500": false}), mtu("pc", "eth0", 1500),
    on("r1", "nft delete table ip edge", NONE), checks({...OLD4, "r1-firewall-as-it-was": false}),
    mtu("r3", "eth1", 1500), mtu("server", "eth0", 1500), checks({...OLD4, "r1-firewall-as-it-was": false, "narrow-link-as-it-was": false, "server-link-as-it-was": false}),
    up("mtu-silent", "r2-drops-unreachable"),
    on("r2", "nft delete table ip core", NONE), checks(OK4), ping("pc", "-M do -s 1400 10.7.3.10", /From 10\.7\.23\.3 [^\n]*1300\)|message too long, mtu=1300/),
    mtu("r2", "eth0", 1400), checks({...OK4, "pc-hears-too-big": false, "r2-is-1500": false}),
    // Every MTU counts, also one that does no harm here.
    mtu("r2", "eth0", 1500), mtu("r1", "eth0", 1450), mtu("r1", "eth1", 9000), mtu("r3", "eth0", 1450), checks({...OK4, "r1-is-1500": false, "r3-other-is-1500": false}),
  ],
  "7-task": [
    up("mtu-task", "narrow-links"), checks(task(false, "pc-is-1500")),
    ...[[1472, "10.7.1.1", 1420], [1392, "10.7.12.2", 1360], [1332, "10.7.23.3", 1316]].map(([size, address, next]) => ping("pc", `-M do -s ${size} 10.7.3.10`, tooBig(address, next))),
    ping("pc", "-M do -s 1288 10.7.3.10", reply("10.7.3.10", 61, 1296)), ["sleep 2; on pc ping -c 1 -M do -s 1289 10.7.3.10", tooBig("10.7.23.3", 1316)],
    ["sleep 2; on pc traceroute -n -q 1 -w 1 --mtu 10.7.3.10", /\n +1  10\.7\.1\.1  [\d.]+ ms F=1500 ?\n +2  10\.7\.12\.2  [\d.]+ ms F=1420 ?\n +3  10\.7\.23\.3  [\d.]+ ms F=1360 ?\n +4  10\.7\.3\.10  [\d.]+ ms F=1316 ?$/],
    ...[1420, 1360].flatMap(n => [mtu("pc", "eth0", n), checks(task(false, `pc-is-${n}`))]), mtu("pc", "eth0", 1344), checks(task(false)),
    mtu("pc", "eth0", 1288), checks({...task(false, "pc-is-1288", true), "largest-gets-through": false}), mtu("pc", "eth0", 1000), checks({...task(false, "", true), "largest-gets-through": false}),
    mtu("pc", "eth0", 1316), checks(task(true)), ping("pc", "-M do -s 1288 10.7.3.10", reply("10.7.3.10", 61, 1296)),
    // The links are narrow, so another MTU on a router does not count.
    mtu("r1", "eth1", 1500), checks({...task(true), "r1-links-as-they-were": false}),
  ],
};
