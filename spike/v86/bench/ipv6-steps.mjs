// The commands that chapter 11 (docs/chapters/ipv6.md) quotes, for first-network.mjs --steps.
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
const ping = (host, address, want) => on(host, `ping -c 1 ${address}`, want);
const reply = (address, ttl) => `64 bytes from ${address}: icmp_seq=1 ttl=${ttl} time=`;
const SILENT = /^PING [^\n]* 56 data bytes\n\n--- [^\n]* ping statistics ---\n1 packets transmitted, 0 received, 100% packet loss, time \d+ms$/;
const unreachable = (from, why) => `From ${from} icmp_seq=1 Destination unreachable: ${why}`;
const get = (host, address, want) => on(host, `wget -qO - ${address}`, want);
const page = text => new RegExp(`^${esc(text)}$`);
const TIMED_OUT = /^wget: can't connect to remote host: Connection timed out$/;
const add = (host, address, dev = "eth0") => on(host, `ip addr add ${address} dev ${dev}`, NONE), del = (host, address, dev = "eth0") => on(host, `ip addr del ${address} dev ${dev}`, NONE);
const route = (host, network, via) => on(host, `ip route add ${network} via ${via}`, NONE);
const forward = host => on(host, "sysctl -w net.ipv6.conf.all.forwarding=1", /^net\.ipv6\.conf\.all\.forwarding = 1$/);
const rule = (host, r) => on(host, `nft add rule inet ${r}`, NONE);
// Take one rule away by its handle, which is read from the list as the learner reads it.
const take = (host, chain, r) => [`n=$(on ${host} nft -a list chain inet ${chain} | sed -n 's/^[[:space:]]*${r} # handle //p' | head -n 1); on ${host} nft delete rule inet ${chain} handle $n; echo "gone: $n"`, /^gone: \d+$/];
// Lines of an output. ID is a number that changes, IF the number behind @if, and N the seconds that count down.
const lines = (...l) => new RegExp("^" + l.map(x => esc(x).replace(/\bID\b/g, "\\d+").replace(/@IF/g, "@if\\d+").replace(/\bNsec/g, "\\d+sec")).join(" *\\n") + "$");
const packets = (...l) => new RegExp(l.map(x => "[\\d:.]+ " + esc(x).replace(/\bID\b/g, "\\d+")).join("\\n"));
const LO = ["1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN qlen 1000", "    inet6 ::1/128 scope host", "       valid_lft forever preferred_lft forever"];
const card = (n, ...addresses) => [`${n + 2}: eth${n}@IF: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP qlen 1000`, ...addresses.flatMap(a => [`    inet6 ${a}`, a.includes("dynamic") ? "       valid_lft Nsec preferred_lft Nsec" : "       valid_lft forever preferred_lft forever"])];

const OLD1 = {...all(["pc-reaches-server", "server-has-the-address", "prefix-is-64"], false), ...all(["server-has-one-address", "pc-has-its-address", "server-is-on"]), "wrong-address-gone": false};
const OK1 = all(Object.keys(OLD1));
const OLD2 = {"file-leads-to-the-store": false, ...all(["file-has-one-line", "pc-reaches-store", "file-names-the-store", "file-names-an-interface"])};
const OK2 = all(Object.keys(OLD2)), FILE = "/etc/backup/target", STORE = "fe80::aff:fe07:280";
const OLD3 = {...all(["pc-reaches-printer", "laptop-reaches-printer"], false), ...all(["printer-reaches-pc", "pc-reaches-laptop", "ipv4-works", "no-entry-by-hand", "laptop-has-no-entry-by-hand", "ports-on-switch"]), "printer-port-floods-groups": false};
const OK3 = all(Object.keys(OLD3));
const OLD4 = {...all(["pc-reaches-web", "whole-network-has-a-way-back"], false), ...all(["ipv4-works", "r1-reaches-web", "r1-sends-to-r2", "pc-uses-r1", "web-uses-r2", "r1-forwards", "r2-forwards"]), "r2-has-a-route": false};
const OK4 = all(Object.keys(OLD4));
const OLD5 = {...all(["pc-has-made-the-right-address", "pc-reaches-web", "r1-has-the-right-address"], false), ...all(["r1-has-one-address", "r1-announces", "r1-reaches-web", "r1-forwards", "web-is-as-it-was", "pc-has-no-address-by-hand"]), "r1-has-it-with-any-prefix": false, "r1-is-in-the-network": false};
const OK5 = all(Object.keys(OLD5));
const OLD6 = {"pc-learns-the-ipv6-address": false, "pc-learns-the-ipv4-address": true, "name-leads-to-web": false, ...all(["server-runs", "web-replies-with-ipv6", "web-has-one-address"]), "file-has-the-ipv6-address": false, "file-has-the-old-address": true, "file-has-the-ipv4-address": true};
const OK6 = but(OLD6, "pc-learns-the-ipv6-address", "name-leads-to-web", "file-has-the-ipv6-address", "file-has-the-old-address"), CONF = "/etc/dnsmasq.d/office.conf";
const OLD7 = {...all(["pc-gets-the-page", "r1-finds-the-server", "visitor-gets-the-page", "server-finds-the-pc"], false), ...all(["no-reply-to-pings", "visitor-gets-no-reply", "no-reply-with-ipv4", "ipv4-page-works", "list-is-there", "drops-all-icmpv6"]), "drops-pings": false};
const OK7 = but(OLD7, "pc-gets-the-page", "visitor-gets-the-page", "r1-finds-the-server", "server-finds-the-pc", "drops-all-icmpv6", "drops-pings");
const NO_PINGS = "icmpv6 type echo-request drop", ALL = "meta l4proto ipv6-icmp drop", DOOR = "door entry", BAKERY = page("Welcome to the bakery.");
const A = "2001:db8:70:a:", L = "2001:db8:70:c:", B = "2001:db8:70:b:";
const NEED = ["pc-a-has-made-an-address", "pc-b-has-made-an-address", "pc-a-reaches-pc-b", "offices-reach-each-other", "r1-has-its-office-address", "r1-has-its-line-address", "r2-has-its-line-address", "r2-has-its-office-address", "r1-forwards", "r2-forwards", "r1-knows-office-b", "r2-knows-office-a"];
const OLD8 = {...all(NEED, false), ...all(["r1-has-no-other-address", "r2-has-no-other-address", "r1-announces", "r2-announces", "pc-a-has-nothing-by-hand", "pc-b-has-nothing-by-hand", "ipv4-works"])};
const OK8 = all(Object.keys(OLD8));
const setUp = {
  offices: [add("r1", `${A}:1/64`), add("r2", `${B}:1/64`, "eth1")], line: [add("r1", `${L}:1/64`, "eth1"), add("r2", `${L}:2/64`)],
  forwarding: [forward("r1"), forward("r2")], routes: [route("r1", `${B}:/64`, `${L}:2`), route("r2", `${A}:/64`, `${L}:1`)],
};

export const sections = {
  "11.1": [
    up("ip6-read-address"), on("printer", "ip -6 addr", lines(...LO, ...card(0, "2001:db8:0:1::5:20/64 scope global", "fe80::aff:fe00:120/64 scope link"))),
    ping("pc", "2001:0db8:0000:0001:0000:0000:0005:0020", reply("2001:db8:0:1::5:20", 64)), ping("pc", "2001:DB8:0:1:0:0:5:20", reply("2001:db8:0:1::5:20", 64)),
    add("pc", "2001:0db8:0000:0001:0000:0000:0000:0033/64"), on("pc", "ip -6 addr", lines(...LO, ...card(0, "2001:db8:0:1::33/64 scope global", "2001:db8:0:1::10/64 scope global", "fe80::aff:fe00:110/64 scope link"))),
    // Two double colons are no address, and an address without its prefix cannot be taken away.
    ping("pc", "2001:db8::1::5:20", /^ping: 2001:db8::1::5:20: Name or service not known$/), on("pc", "ip addr del 2001:db8:0:1::33 dev eth0", /^RTNETLINK answers: Cannot assign requested address$/),
    ping("pc", "::1", reply("::1", 64)),
  ],
  "11.1-fix": [
    up("ip6-wrong-place", "wrong-place"), checks(OLD1), ping("pc", "2001:db8:7:1::3:80", unreachable("2001:db8:7:1::10", "Address unreachable")),
    on("server", "ip -6 addr", /inet6 2001:db8:7:1:3::80\/64 scope global/),
    ...everywhere(["pc", "server"], ["ip -6 addr", "ping -c 1 2001:0db8:0000:0001:0000:0000:0005:0020", "ping -c 1 2001:db8:0:1::5:20"]), checks(OLD1),
    add("server", "2001:db8:7:1::3:80/64"), checks(but(OK1, "server-has-one-address", "wrong-address-gone")), del("server", "2001:db8:7:1:3::80/64"), checks(OK1),
    ping("pc", "2001:db8:7:1::3:80", reply("2001:db8:7:1::3:80", 64)),
  ],
  "11.1-more": [
    // The wrong one only taken away; another mistake; without the prefix; and the right one typed in full.
    up("ip6-wrong-place", "wrong-place"), del("server", "2001:db8:7:1:3::80/64"), checks(but(OLD1, "server-has-one-address", "wrong-address-gone")),
    add("server", "2001:db8:7:1::3:8/64"), checks(but(OLD1, "wrong-address-gone")), del("server", "2001:db8:7:1::3:8/64"),
    add("server", "2001:db8:7:1::3:80"), checks(but(OK1, "pc-reaches-server", "prefix-is-64")), del("server", "2001:db8:7:1::3:80/128"),
    add("server", "2001:0db8:0007:0001:0000:0000:0003:0080/64"), checks(OK1), add("server", "2001:db8:7:1::99/64"), checks(but(OK1, "server-has-one-address")),
    on("server", "ip link set eth0 down", NONE), checks({...all(Object.keys(OLD1), false), "pc-has-its-address": true, "wrong-address-gone": true}),
    up("ip6-wrong-place", "wrong-place"), add("pc", "2001:db8:7:1::3:80/64"), checks(but(OLD1, "pc-reaches-server", "pc-has-its-address")),
  ],
  "11.2": [
    up("ip6-own-link"), ping("pc", "fe80::aff:fe00:280", unreachable("fe80::aff:fe00:110%eth0", "Address unreachable")), ping("pc", "fe80::aff:fe00:280%eth1", reply("fe80::aff:fe00:280%eth1", 64)),
    on("pc", "ip -6 addr", lines(...LO, ...card(0, "fe80::aff:fe00:110/64 scope link"), ...card(1, "fe80::aff:fe00:210/64 scope link"))), on("server", "ip -6 addr", lines(...LO, ...card(0, "fe80::aff:fe00:280/64 scope link"))),
    on("pc", "ip -6 route", lines("fe80::/64 dev eth0 proto kernel metric 256 pref medium", "fe80::/64 dev eth1 proto kernel metric 256 pref medium")),
    ping("pc", "fe80::aff:fe00:120%eth0", reply("fe80::aff:fe00:120%eth0", 64)), ping("pc", "fe80::aff:fe00:120%eth1", unreachable("fe80::aff:fe00:210%eth1", "Address unreachable")),
    // A host with one interface needs no name after the address.
    ping("server", "fe80::aff:fe00:210", reply("fe80::aff:fe00:210%eth0", 64)),
  ],
  "11.2-fix": [
    up("ip6-wrong-link", "other-link"), checks(OLD2), on("pc", `cat ${FILE}`, new RegExp(`^${STORE}%eth0$`)), ping("pc", `${STORE}%eth0`, unreachable("fe80::aff:fe07:110%eth0", "Address unreachable")),
    ...everywhere(["pc", "camera", "store"], ["ping -c 1 fe80::aff:fe00:280", "ping -c 1 fe80::aff:fe00:280%eth1", "ip -6 addr", "ping -c 1 fe80::aff:fe00:120%eth0"]), checks(OLD2),
    ping("pc", `${STORE}%eth1`, reply(`${STORE}%eth1`, 64)), on("pc", `'echo ${STORE}%eth1 > ${FILE}'`, NONE), checks(OK2), on("pc", `cat ${FILE}`, new RegExp(`^${STORE}%eth1$`)),
  ],
  "11.2-more": [
    // sed does it as well; and no interface, one that is not there, another host's address, two lines, an empty file.
    up("ip6-wrong-link", "other-link"), on("pc", `sed -i s/eth0/eth1/ ${FILE}`, NONE), checks(OK2), on("pc", `'echo ${STORE} > ${FILE}'`, NONE), checks(but(OLD2, "file-names-an-interface")),
    on("pc", `'echo ${STORE}%eth2 > ${FILE}'`, NONE), checks(but(OLD2, "file-names-an-interface")), on("pc", `'echo fe80::aff:fe07:130%eth0 > ${FILE}'`, NONE), checks(but(OLD2, "file-names-the-store")),
    on("pc", `'echo ${STORE}%eth1 >> ${FILE}'`, NONE), checks(but(OLD2, "file-has-one-line")), on("pc", `': > ${FILE}'`, NONE), checks({...all(Object.keys(OLD2), false), "pc-reaches-store": true}),
    on("pc", `'echo fe80:0:0:0:0:aff:fe07:280%eth1 > ${FILE}'`, NONE), checks(OK2), on("pc", "ip link set eth1 down", NONE), checks(but(OK2, "file-leads-to-the-store", "pc-reaches-store")),
  ],
  "11.3": [
    up("ip6-first-question"),
    on("pc", "tcpdump -n -c 4", packets("IP6 2001:db8:0:1::10 > ff02::1:ff00:20: ICMP6, neighbor solicitation, who has 2001:db8:0:1::20, length 32", "IP6 2001:db8:0:1::20 > 2001:db8:0:1::10: ICMP6, neighbor advertisement, tgt is 2001:db8:0:1::20, length 32",
      "IP6 2001:db8:0:1::10 > 2001:db8:0:1::20: ICMP6, echo request, id ID, seq 1, length 64", "IP6 2001:db8:0:1::20 > 2001:db8:0:1::10: ICMP6, echo reply, id ID, seq 1, length 64")),
    on("pc", "ip -6 neigh", /^2001:db8:0:1::20 dev eth0 lladdr 02:00:0a:00:01:20 REACHABLE *$/), on("pc", "tcpdump -n -e -c 1", /02:00:0a:00:01:10 > 33:33:ff:00:00:20, ethertype IPv6 \(0x86dd\), length 86: 2001:db8:0:1::10 > ff02::1:ff00:20: ICMP6, neighbor solicitation/),
    on("server", "ip -6 maddr show dev eth0", "inet6 ff02::1:ff00:20"), ping("server", "2001:db8:0:1::77", unreachable("2001:db8:0:1::20", "Address unreachable")), on("server", "ip -6 neigh", /^2001:db8:0:1::77 dev eth0 +FAILED/m),
  ],
  "11.3-fix": [
    up("ip6-unheard", "port-without-groups"), checks(OLD3), ping("pc", "10.7.1.20", "1 received"), on("pc", "ip -6 neigh flush all", NONE), ping("pc", "2001:db8:7:1::20", unreachable("2001:db8:7:1::10", "Address unreachable")),
    on("pc", "ip -6 neigh", /^2001:db8:7:1::20 dev eth0 +(FAILED|INCOMPLETE)/m), on("switch", "bridge -d link", /eth2@if\d+: [^\n]*\n[^\n]* mcast_flood off bcast_flood on /),
    ...everywhere(["pc", "laptop", "printer", "switch"], ["tcpdump -n -c 4", "ip -6 neigh", "ping -c 1 2001:db8:0:1::20", "ping -c 1 2001:db8:0:1::77"]), checks(OLD3),
    on("switch", "bridge link set dev eth2 mcast_flood on", NONE), checks(OK3), ping("pc", "2001:db8:7:1::20", reply("2001:db8:7:1::20", 64)),
  ],
  "11.3-more": [
    // Entries by hand hide the fault, bcast_flood and the wrong port change nothing, and a port off the switch.
    up("ip6-unheard", "port-without-groups"), ...["pc", "laptop"].map(h => on(h, "ip neigh replace 2001:db8:7:1::20 lladdr 02:00:0a:07:01:20 dev eth0", NONE)), checks(but(OLD3, "pc-reaches-printer", "laptop-reaches-printer", "no-entry-by-hand", "laptop-has-no-entry-by-hand")),
    ...["pc", "laptop"].map(h => on(h, "ip neigh del 2001:db8:7:1::20 dev eth0", NONE)), checks(OLD3), on("switch", "bridge link set dev eth1 mcast_flood on", NONE), checks(OLD3),
    on("switch", "ip link set eth2 nomaster", NONE), checks({...OLD3, "printer-reaches-pc": false, "ipv4-works": false, "ports-on-switch": false}),
  ],
  "11.4": [
    up("ip6-two-tables"), ping("pc", "2001:db8:0:2::80", /^ping: connect: Network is unreachable$/), on("pc", "ip route", lines("default via 10.0.1.1 dev eth0", "10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.10")),
    ping("pc", "10.0.2.80", "1 received"), on("pc", "ip -6 route", lines("2001:db8:0:1::/64 dev eth0 proto kernel metric 256 pref medium", "fe80::/64 dev eth0 proto kernel metric 256 pref medium")),
    route("pc", "default", "2001:db8:0:1::1"), ping("pc", "2001:db8:0:2::80", reply("2001:db8:0:2::80", 63)),
    on("pc", "ip -6 route", lines("2001:db8:0:1::/64 dev eth0 proto kernel metric 256 pref medium", "fe80::/64 dev eth0 proto kernel metric 256 pref medium", "default via 2001:db8:0:1::1 dev eth0 metric 1024 pref medium")),
    on("pc", "ip route", lines("default via 10.0.1.1 dev eth0", "10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.10")),
    on("pc", "traceroute -n 2001:db8:0:2::80", /\n 1  2001:db8:0:1::1 [^\n]*\n 2  2001:db8:0:2::80 [^\n]*$/), on("r1", "sysctl net.ipv6.conf.all.forwarding", /^net\.ipv6\.conf\.all\.forwarding = 1$/),
    on("r1", "sysctl -w net.ipv6.conf.all.forwarding=0", "= 0"), ping("pc", "2001:db8:0:2::80", SILENT), ping("pc", "10.0.2.80", "1 received"),
  ],
  "11.4-fix": [
    up("ip6-one-way", "r2-lost-a-route"), checks(OLD4), ping("pc", "2001:db8:7:3::80", SILENT), on("r2", "ip route", /^10\.7\.1\.0\/24 via 10\.7\.2\.1 dev eth0/),
    on("r2", "ip -6 route", lines("2001:db8:7:2::/64 dev eth0 proto kernel metric 256 pref medium", "2001:db8:7:3::/64 dev eth1 proto kernel metric 256 pref medium", "fe80::/64 dev eth0 proto kernel metric 256 pref medium", "fe80::/64 dev eth1 proto kernel metric 256 pref medium")),
    ...everywhere(["pc", "r1", "r2", "web"], ["ping -c 1 2001:db8:0:2::80", "ip route add default via 2001:db8:0:1::1", "ip -6 route", "traceroute -n 2001:db8:0:2::80"]), checks(OLD4),
    route("r2", "2001:db8:7:1::/64", "2001:db8:7:2::1"), checks(OK4), ping("pc", "2001:db8:7:3::80", reply("2001:db8:7:3::80", 62)),
  ],
  "11.4-more": [
    // A route for the pc alone, one for the wrong network, a default route, and a router that stops passing packets on.
    up("ip6-one-way", "r2-lost-a-route"), route("r2", "2001:db8:7:1::10", "2001:db8:7:2::1"), checks(but(OK4, "whole-network-has-a-way-back")), on("r2", "ip route del 2001:db8:7:1::10", NONE),
    route("r2", "2001:db8:7:9::/64", "2001:db8:7:2::1"), checks(but(OLD4, "r2-has-a-route")), route("r2", "default", "2001:db8:7:2::1"), checks(OK4), on("r2", "sysctl -w net.ipv6.conf.all.forwarding=0", "= 0"),
    checks(but(OK4, "pc-reaches-web", "whole-network-has-a-way-back", "r1-reaches-web", "r2-forwards")),
  ],
  "11.5": [
    up("ip6-new-pc"), on("pc", "ip -6 addr", lines(...LO, ...card(0, "2001:db8:0:1:0:aff:fe00:110/64 scope global dynamic mngtmpaddr", "fe80::aff:fe00:110/64 scope link"))),
    on("pc", "ip -6 route", /\ndefault via fe80::aff:fe00:101 dev eth0 proto ra metric 1024 expires \d+sec hoplimit 64 pref medium$/), ping("pc", "2001:db8:0:2::80", reply("2001:db8:0:2::80", 63)),
    on("pc", "tcpdump -n -c 1 ip6 multicast", packets("IP6 fe80::aff:fe00:101 > ff02::1: ICMP6, router advertisement, length 48")),
    // Taken away, the address is there again after the next announcement.
    del("pc", "2001:db8:0:1:0:aff:fe00:110/64"), ["sleep 5", NONE], on("pc", "ip -6 addr", "inet6 2001:db8:0:1:0:aff:fe00:110/64 scope global dynamic mngtmpaddr"),
  ],
  "11.5-fix": [
    up("ip6-wrong-network", "other-network"), checks(OLD5), on("pc", "ip -6 addr", lines(...LO, ...card(0, "2001:db8:7:9:0:aff:fe07:110/64 scope global dynamic mngtmpaddr", "fe80::aff:fe07:110/64 scope link"))), ping("pc", "2001:db8:7:2::80", SILENT),
    ...everywhere(["pc", "r1", "web"], ["ip -6 addr", "ip -6 route", "ping -c 1 2001:db8:0:2::80", "ip addr del 2001:db8:0:1:0:aff:fe00:110/64 dev eth0"]), checks(OLD5),
    on("r1", "ip -6 addr", "inet6 2001:db8:7:9::1/64 scope global"), del("r1", "2001:db8:7:9::1/64"), add("r1", "2001:db8:7:1::1/64"), checks(OK5), ping("pc", "2001:db8:7:2::80", reply("2001:db8:7:2::80", 63)),
    // The old address goes by itself.
    ["sleep 20", NONE], on("pc", "ip -6 addr", lines(...LO, ...card(0, "2001:db8:7:1:0:aff:fe07:110/64 scope global dynamic mngtmpaddr", "fe80::aff:fe07:110/64 scope link"))),
  ],
  "11.5-more": [
    // Both addresses; an address by hand on the pc; without the prefix; no address at all; the announcements stopped.
    up("ip6-wrong-network", "other-network"), add("r1", "2001:db8:7:1::1/64"), checks(but(OK5, "r1-has-one-address")), del("r1", "2001:db8:7:1::1/64"),
    ["sleep 22", NONE], add("pc", "2001:db8:7:1::10/64"), checks(but(OLD5, "pc-has-no-address-by-hand")), del("pc", "2001:db8:7:1::10/64"),
    del("r1", "2001:db8:7:9::1/64"), checks(but(OLD5, "r1-has-one-address")), add("r1", "2001:db8:7:1::1"), checks(but(OLD5, "r1-has-it-with-any-prefix")),
    on("r1", "pkill bird", NONE), checks(but(OLD5, "r1-has-it-with-any-prefix", "r1-announces")),
  ],
  "11.5-number": [
    // The right network, and another number in it.
    up("ip6-wrong-network", "other-network"), del("r1", "2001:db8:7:9::1/64"), add("r1", "2001:db8:7:1::10/64"), checks(but(OK5, "r1-has-the-right-address", "r1-has-it-with-any-prefix")),
  ],
  "11.6": [
    up("ip6-two-addresses"), ping("pc", "www.shop.test", /^PING www\.shop\.test\(www\.shop\.test \(2001:db8:0:2::80\)\) 56 data bytes\n64 bytes from www\.shop\.test \(2001:db8:0:2::80\): icmp_seq=1 ttl=63 time=/),
    on("pc", "dig www.shop.test", /\nwww\.shop\.test\.\s+300\s+IN\s+A\s+10\.0\.2\.80\n/), on("pc", "dig www.shop.test AAAA", /;www\.shop\.test\.\s+IN\s+AAAA\n[^]*\nwww\.shop\.test\.\s+300\s+IN\s+AAAA\s+2001:db8:0:2::80\n/),
    // Without a way out for IPv6, the same command goes to the IPv4 address.
    on("pc", "ip -6 route del default", NONE), ping("pc", "www.shop.test", "64 bytes from www.shop.test (10.0.2.80): icmp_seq=1 ttl=63"),
  ],
  "11.6-fix": [
    up("ip6-old-record", "old-record"), checks(OLD6), ping("pc", "www.shop.test", unreachable("2001:db8:7:1::1", "No route")), ping("pc", "10.7.2.80", "1 received"), on("pc", "dig www.shop.test AAAA", /AAAA\s+2001:db8:7:9::80\n/),
    on("server", `cat ${CONF}`, /^host-record=www\.shop\.test,10\.7\.2\.80,2001:db8:7:9::80,300\nlocal=\/shop\.test\/$/),
    ...everywhere(["pc", "server", "r1", "web"], ["ping -c 1 www.shop.test", "dig www.shop.test AAAA", "ping -c 1 2001:db8:0:2::80"]), checks(OLD6),
    on("server", `sed -i s/7:9::80/7:2::80/ ${CONF}`, NONE), checks(but(OLD6, "file-has-the-ipv6-address", "file-has-the-old-address")), on("server", "pkill dnsmasq", NONE), checks({...OLD6, ...all(["pc-learns-the-ipv4-address", "server-runs", "file-has-the-old-address"], false), "file-has-the-ipv6-address": true}),
    on("server", "dnsmasq", NONE), checks(OK6), ping("pc", "www.shop.test", reply("www.shop.test (2001:db8:7:2::80)", 63)),
  ],
  "11.6-more": [
    // The IPv6 address taken out of the list, both in it, and the old address given to web.
    up("ip6-old-record", "old-record"), on("server", `sed -i s/2001:db8:7:9::80,// ${CONF}`, NONE), on("server", "pkill dnsmasq", NONE), on("server", "dnsmasq", NONE), checks(but(OLD6, "file-has-the-old-address")), ping("pc", "www.shop.test", reply("www.shop.test (10.7.2.80)", 63)),
    on("server", `'echo host-record=www.shop.test,10.7.2.80,2001:db8:7:2::80,300 > ${CONF}'`, NONE), on("server", "pkill dnsmasq", NONE), on("server", "dnsmasq", NONE), checks(OK6),
    add("web", "2001:db8:7:9::80/64"), checks(but(OK6, "web-has-one-address")),
  ],
  "11.7": [
    up("ip6-open-office"), get("visitor", "[2001:db8:0:1::10]", page("Lunch list, for the office only.")), get("visitor", "10.0.1.10", /^wget: can't connect to remote host \(10\.0\.1\.10\): Network is unreachable$/), get("pc", "203.0.113.50", page("News from outside.")),
    on("r1", "nft list ruleset", new RegExp("^" + esc('table ip nat {\n\tchain postrouting {\n\t\ttype nat hook postrouting priority srcnat; policy accept;\n\t\toifname "eth1" masquerade\n\t}\n}\ntable inet guard {\n\tchain passing {\n\t\ttype filter hook forward priority filter; policy accept;\n\t}\n}') + "$")),
    rule("r1", "guard passing iifname eth1 ct state new drop"), get("visitor", "[2001:db8:0:1::10]", TIMED_OUT), ping("visitor", "2001:db8:0:1::10", SILENT), get("pc", "[2001:db8:0:9::50]", page("News from outside.")),
    ping("pc", "2001:db8:0:9::50", reply("2001:db8:0:9::50", 63)), get("pc", "203.0.113.50", page("News from outside.")),
    // A list of the family ip never sees IPv6, and one of the family ip6 does.
    on("r1", "nft flush chain inet guard passing", NONE), on("r1", `"nft add table ip old && nft add chain ip old passing '{ type filter hook forward priority 0; policy drop; }'"`, NONE), get("visitor", "[2001:db8:0:1::10]", page("Lunch list, for the office only.")),
    on("r1", `"nft add table ip6 new && nft add chain ip6 new passing '{ type filter hook forward priority 0; policy drop; }'"`, NONE), get("visitor", "[2001:db8:0:1::10]", TIMED_OUT),
  ],
  "11.7-fix": [
    up("ip6-no-neighbours", "drops-too-much"), checks(OLD7), get("pc", "[2001:db8:7:1::80]", TIMED_OUT), on("pc", "ip -6 neigh", /^2001:db8:7:1::80 dev eth0 +(FAILED|INCOMPLETE)/m), get("pc", "10.7.1.80", BAKERY),
    on("server", "nft -a list ruleset", /^table inet door \{ # handle \d+\n\tchain entry \{ # handle \d+\n\t\ttype filter hook input priority filter; policy accept;\n\t\ticmp type echo-request drop # handle \d+\n\t\tmeta l4proto ipv6-icmp drop # handle \d+\n\t\}\n\}$/),
    ...everywhere(["pc", "server", "r1", "visitor"], ["wget -qO - [2001:db8:0:1::10]", "wget -qO - 10.0.1.10", "nft add rule inet guard passing iifname eth1 ct state new drop", "nft list ruleset"]), checks(OLD7),
    take("server", DOOR, ALL), checks({...OK7, "no-reply-to-pings": false, "visitor-gets-no-reply": false, "drops-pings": false}), rule("server", `${DOOR} ${NO_PINGS}`), checks(OK7), get("visitor", "[2001:db8:7:1::80]", BAKERY), ping("pc", "2001:db8:7:1::80", SILENT),
  ],
  "11.7-more": [
    // The right rule beside the wrong one; questions let in, but not the answers; both let in; reject; and lost rules.
    up("ip6-no-neighbours", "drops-too-much"), rule("server", `${DOOR} ${NO_PINGS}`), checks(but(OLD7, "drops-pings")), on("server", "nft insert rule inet door entry icmpv6 type nd-neighbor-solicit accept", NONE),
    checks({...OK7, "visitor-gets-the-page": false, "server-finds-the-pc": false, "drops-all-icmpv6": true}), on("server", "nft insert rule inet door entry icmpv6 type nd-neighbor-advert accept", NONE), checks(but(OK7, "drops-all-icmpv6")),
    on("server", "nft flush chain inet door entry", NONE), checks({...OK7, ...all(["no-reply-to-pings", "visitor-gets-no-reply", "no-reply-with-ipv4", "drops-pings"], false)}),
    rule("server", `${DOOR} icmp type echo-request drop`), rule("server", `${DOOR} icmpv6 type echo-request reject`), checks(OK7), rule("server", `${DOOR} tcp dport 80 reject`), get("pc", "[2001:db8:7:1::80]", /Connection refused$/),
    on("server", "nft delete table inet door", NONE), checks({...OK7, ...all(["no-reply-to-pings", "visitor-gets-no-reply", "no-reply-with-ipv4", "drops-pings", "list-is-there"], false)}),
  ],
  "11.7-question": [
    // The question of the neighbours dropped in place of the pings, after a Check has let everybody learn the server's hardware address.
    up("ip6-no-neighbours", "drops-too-much"), take("server", DOOR, ALL), checks({...OK7, "no-reply-to-pings": false, "visitor-gets-no-reply": false, "drops-pings": false}), rule("server", `${DOOR} icmpv6 type nd-neighbor-solicit drop`), rule("server", `${DOOR} ${NO_PINGS}`),
    checks(but(OK7, "pc-gets-the-page", "visitor-gets-the-page", "r1-finds-the-server")),
  ],
  "11.task": [
    up("ip6-task", "only-ipv4"), checks(OLD8), on("pc-a", "ip -6 addr", lines(...LO, ...card(0, "fe80::aff:fe07:110/64 scope link"))),
    ...setUp.offices, ...setUp.line, ...setUp.forwarding, ...setUp.routes, checks(OK8), on("pc-b", "ip -6 addr", `inet6 ${B}0:aff:fe07:310/64 scope global dynamic mngtmpaddr`), ping("pc-a", `${B}0:aff:fe07:310`, reply(`${B}0:aff:fe07:310`, 62)), ["free -m", /Mem:/],
    // Part 2: a second address with a random half, which the pc then uses.
    on("pc-a", "sysctl -w net.ipv6.conf.eth0.use_tempaddr=2", "use_tempaddr = 2"), ["sleep 5", NONE], on("pc-a", "ip -6 addr", /inet6 2001:db8:70:a:[^ ]+\/64 scope global temporary dynamic *\n[^]*inet6 2001:db8:70:a:0:aff:fe07:110\/64 scope global dynamic mngtmpaddr/), checks(OK8),
  ],
  "11.task-order": [
    // Step by step, in the order of the hints.
    up("ip6-task", "only-ipv4"), ...setUp.offices, checks(but(OLD8, "pc-a-has-made-an-address", "pc-b-has-made-an-address", "r1-has-its-office-address", "r2-has-its-office-address")),
    ...setUp.line, checks({...OK8, ...all(["pc-a-reaches-pc-b", "offices-reach-each-other", "r1-forwards", "r2-forwards", "r1-knows-office-b", "r2-knows-office-a"], false)}),
    ...setUp.forwarding, checks({...OK8, ...all(["pc-a-reaches-pc-b", "offices-reach-each-other", "r1-knows-office-b", "r2-knows-office-a"], false)}), setUp.routes[0], checks({...OK8, ...all(["pc-a-reaches-pc-b", "offices-reach-each-other", "r2-knows-office-a"], false)}),
    // A route for the network by way of the other router's link-local address does as well, and one for a single host does not.
    route("r2", `${A}0:aff:fe07:110`, `${L}:1`), checks({...OK8, ...all(["offices-reach-each-other", "r2-knows-office-a"], false)}), route("r2", "default", `${L}:1`), checks(OK8),
  ],
  "11.task-wrong": [
    // Another number, a second address, addresses by hand on the pcs, and the announcements stopped.
    up("ip6-task", "only-ipv4"), add("r1", `${A}:5/64`), ...setUp.line, setUp.offices[1], ...setUp.forwarding, ...setUp.routes, checks({...OK8, "offices-reach-each-other": false, "r1-has-its-office-address": false, "r1-has-no-other-address": false}),
    add("r1", `${A}:1/64`), checks(but(OK8, "r1-has-no-other-address")), del("r1", `${A}:5/64`), checks(OK8), add("pc-a", `${A}:10/64`), checks(but(OK8, "pc-a-has-nothing-by-hand")), del("pc-a", `${A}:10/64`), on("r1", "pkill bird", NONE), checks(but(OK8, "pc-a-reaches-pc-b", "r1-announces")),
  ],
};
