// The commands that chapter 24 (docs/chapters/tunnels.md) quotes, for first-network.mjs --steps.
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
const on = (host, command, want, stop) => [`on ${host} "${command.replace(/["$\\]/g, "\\$&")}"`, want, stop];
const reply = (address, ttl) => `64 bytes from ${address}: icmp_seq=1 ttl=${ttl} time=`;
const page = text => new RegExp(`^${esc(text)}$`);
// Whole output, with ID for a number that changes and TIME for the time of tcpdump.
const lines = (...l) => new RegExp(l.map(x => esc(x).replace(/TIME/g, "[\\d:.]+").replace(/ID/g, "[\\d.]+")).join("\\s*\\n"));

const NORTH = "dWg2k6qm4GFcckFc0jiIUsMzvij92uBnHWl0/sR8ZwY=", SOUTH = "eviuLM04IIWQDfL/A41gp6RAhe9gCBEclWPBtVepOWg=";
const HALL = "6EPwArOKib9ASKI/AxbqcJR6FdKviIZPxk/qZcO3aRI=", ARCHIVE = "sMo82IJOSCdO8R1ZSrgyZTuzTKhsBTN1kf2IirEJ0nA=";
const HILL = "lJ6xK869rVLW70Elc6ng/6UMM+AqrHjuhkMcKQtbcX0=", VALLEY = "4lClGfYFh2yYSWga+cyuir4ogl2BGvZw+BEhhciuLmA=";
const allow = list => on("r1", `wg set wg0 peer ${ARCHIVE} allowed-ips ${list}`, NONE);
const UNREACHABLE = address => new RegExp(`^PING ${esc(address)} [^\\n]*\\nFrom 10\\.7\\.1\\.1 icmp_seq=1 Destination Host Unreachable\\n`);
const FORWARD = target => `ssh -f -N -o ExitOnForwardFailure=yes -L 8080:${target}:80 gate`, HERE = "wget -qO - 127.0.0.1:8080", ROTA = page("Rota: Monday is Ama's shift.");

const OLD1 = {"pc-reaches-server": false, ...all(["goes-through-a-tunnel", "provider-knows-no-library", "r1-reaches-r2", "r2-is-as-it-was", "r1-tunnel-is-there"]), "r1-sends-to-r2": false, "r1-has-the-route": true};
const OK1 = but(OLD1, "pc-reaches-server", "r1-sends-to-r2");
const OLD2 = {"pc-reaches-store": false, ...all(["pc-reaches-server", "only-these-networks", "provider-knows-no-building", "r2-is-as-it-was", "r1-has-one-peer", "r1-has-its-routes"]), "archive-is-allowed": false};
const OK2 = but(OLD2, "pc-reaches-store", "archive-is-allowed");
const OLD3 = {"pc-gets-the-long-list": false, "large-ping-both-ways": false, ...all(["pc-reaches-web", "way-is-as-it-was", "switches-as-they-were", "sw2-as-it-was"]), "pc-fits": false, "web-fits": false};
const OK3 = all(Object.keys(OLD3));
const OLD4 = {"pc-gets-the-rota": false, ...all(["gate-passes-nothing-on", "gate-has-no-web-server", "gate-gets-the-rota", "gate-takes-logins", "something-listens", "old-forward-runs", "another-forward-runs"])};
const OK4 = but(OLD4, "pc-gets-the-rota", "old-forward-runs");
const OLD5 = {"pc-gets-the-page": false, "goes-through-wireguard": false, ...all(["only-the-hill", "provider-is-as-it-was", "r1-is-as-it-was", "file-has-its-key"]),
  ...all(["r2-has-an-interface", "r2-has-its-key", "r2-knows-r1", "r2-knows-the-way", "hill-is-allowed", "r2-interface-is-on", "r2-has-the-route"], false)};
const OK5 = all(Object.keys(OLD5));
const mtu = (host, name, n) => on(host, `ip link set ${name} mtu ${n}`, NONE);
const MAKE = "ip link add wg0 type wireguard", KEY = "wg set wg0 private-key /etc/wireguard/private.key", PEER = `wg set wg0 peer ${HILL} endpoint 203.0.113.7:51820 allowed-ips 10.7.1.0/24`, ON = "ip link set wg0 up", ROUTE = "ip route add 10.7.1.0/24 dev wg0";
const r2 = (...commands) => commands.map(c => on("r2", c, NONE));

export const sections = {
  "24.1": [
    up("tun-two-offices"),
    on("isp", "tcpdump -n -c 2 ip", lines("TIME IP 203.0.113.2 > 198.51.100.2: GREv0, length 88: IP 10.0.1.10 > 10.0.2.20: ICMP echo request, id ID, seq ID, length 64", "TIME IP 198.51.100.2 > 203.0.113.2: GREv0, length 88: IP 10.0.2.20 > 10.0.1.10: ICMP echo reply, id ID, seq ID, length 64")),
    on("isp", "ip route", lines("198.51.100.0/24 dev eth1 proto kernel scope link src 198.51.100.1", "203.0.113.0/24 dev eth0 proto kernel scope link src 203.0.113.1")),
    on("pc", "traceroute -n 10.0.2.20", /\n 1  10\.0\.1\.1 [^\n]*\n 2  10\.0\.2\.1 [^\n]*\n 3  10\.0\.2\.20 [^\n]*$/), on("pc", "ping -c 1 10.0.2.20", reply("10.0.2.20", 62)),
    on("r1", "ip tunnel show", page("tun1: gre/ip remote 198.51.100.2 local 203.0.113.2 ttl 64")),
    on("r1", "ip route", "10.0.2.0/24 dev tun1 scope link"), on("r1", "ip link", /\d+: tun1@NONE: <POINTOPOINT,NOARP,UP,LOWER_UP> mtu 1476 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000\s*\n +link\/gre 203\.0\.113\.2 peer 198\.51\.100\.2$/),
    // The two commands of "to make one", as they stand in the text, after the ones of the network are gone.
    on("isp", "timeout -s INT 25 tcpdump -n ip", /^(?=[^]*ICMP echo request)(?![^]*(IP6|unreachable))/), on("r1", "ip link del tun1", NONE), on("r1", "ip link add tun1 type gre remote 198.51.100.2 local 203.0.113.2 ttl 64", NONE), on("r1", "ip link set tun1 up", NONE), on("r1", "ip route add 10.0.2.0/24 dev tun1", NONE), on("pc", "ping -c 1 10.0.2.20", reply("10.0.2.20", 62)),
  ],
  "24.1-fix": [
    up("tun-silent-office", "old-address"), checks(OLD1), on("pc", "ping -c 1 10.7.2.20", / 0 received/),
    on("r1", "ip tunnel show", page("gre7: gre/ip remote 198.51.100.50 local 203.0.113.7 ttl 64")), on("r2", "ip tunnel show", page("gre7: gre/ip remote 203.0.113.7 local 198.51.100.80 ttl 64")),
    on("r1", "tcpdump -n -i eth1 -c 6 ip", /^(?=[^]*IP 203\.0\.113\.7 > 198\.51\.100\.50: GREv0, length 88: IP 10\.7\.1\.10 > 10\.7\.2\.20: ICMP echo request)(?=[^]*IP 203\.0\.113\.1 > 203\.0\.113\.7: ICMP host 198\.51\.100\.50 unreachable, length 116)(?![^]*IP6)/),
    ...everywhere(["pc", "r1", "isp", "r2", "server"], ["tcpdump -n -c 2 ip", "traceroute -n 10.0.2.20", "ip route", "ip tunnel show"]), checks(OLD1),
    on("r1", "ip link set gre7 type gre remote 198.51.100.80", NONE), checks(OK1), on("r1", "ip tunnel show", page("gre7: gre/ip remote 198.51.100.80 local 203.0.113.7 ttl 64")),
  ],
  "24.1-more": [
    up("tun-silent-office", "old-address"), on("r1", "ip tunnel change gre7 remote 198.51.100.80"), on("r1", "ip tunnel show"), checks(OK1),
    on("r1", "ip link set gre7 down", NONE), checks(but(OK1, "pc-reaches-server", "goes-through-a-tunnel", "r1-tunnel-is-there", "r1-has-the-route")), on("r1", "ip link set gre7 up", NONE), checks(but(OK1, "pc-reaches-server", "goes-through-a-tunnel", "r1-has-the-route")), on("r1", "ip route add 10.7.2.0/24 dev gre7", NONE), checks(OK1),
    // The other end changed: r1 is right, and r2 sends somewhere else. A wrong local address on r1.
    on("r2", "ip link set gre7 type gre remote 203.0.113.9", NONE), checks(but(OK1, "pc-reaches-server", "r2-is-as-it-was")), on("r2", "ip link set gre7 type gre remote 203.0.113.7", NONE), checks(OK1),
    // A tunnel of the learner's own, with another name.
    on("r1", "ip link del gre7", NONE), on("r1", "ip link add mine type gre remote 198.51.100.80 local 203.0.113.7", NONE), on("r1", "ip link set mine up", NONE), on("r1", "ip route add 10.7.2.0/24 dev mine", NONE), checks(but(OK1, "r1-tunnel-is-there", "r1-sends-to-r2", "r1-has-the-route")),
  ],
  "24.2": [
    up("tun-wg-offices"),
    on("isp", "tcpdump -n -c 2 ip", lines("TIME IP 203.0.113.2.51820 > 198.51.100.2.51820: UDP, length 128", "TIME IP 198.51.100.2.51820 > 203.0.113.2.51820: UDP, length 128")),
    on("r1", "tcpdump -n -i wg0 -c 2", lines("listening on wg0, link-type RAW (Raw IP), snapshot length 262144 bytes", "TIME IP 10.0.1.10 > 10.0.2.20: ICMP echo request, id ID, seq ID, length 64", "TIME IP 10.0.2.20 > 10.0.1.10: ICMP echo reply, id ID, seq ID, length 64")),
    on("r1", "wg show", new RegExp(`^interface: wg0\\n  public key: ${esc(NORTH)}\\n  private key: \\(hidden\\)\\n  listening port: 51820\\n\\npeer: ${esc(SOUTH)}\\n  endpoint: 198\\.51\\.100\\.2:51820\\n  allowed ips: 10\\.0\\.2\\.0/24\\n  latest handshake: [^\\n]* ago\\n  transfer: [\\d.]+ (?:B|KiB) received, [\\d.]+ (?:B|KiB) sent$`)),
    on("r1", "ip link", /\d+: wg0: <POINTOPOINT,NOARP,UP,LOWER_UP> mtu 1420 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000\s*\n +link\/none$/),
    on("r2", "wg show", `public key: ${SOUTH}`), on("r1", "wg genkey", /^[\w+/]{43}=$/), on("r1", "wg pubkey < /etc/wireguard/private.key", page(NORTH)),
    // The tunnel by hand, as the text shows.
    on("r1", "ip link del wg0", NONE), on("r1", "ip link add wg0 type wireguard", NONE), on("r1", "wg set wg0 private-key /etc/wireguard/private.key listen-port 51820", NONE), on("r1", `wg set wg0 peer ${SOUTH} endpoint 198.51.100.2:51820 allowed-ips 10.0.2.0/24`, NONE),
    on("r1", "ip link set wg0 up", NONE), on("r1", "ip route add 10.0.2.0/24 dev wg0", NONE), on("pc", "ping -c 1 -w 12 10.0.2.20", "1 received"),
  ],
  "24.2-fix": [
    up("tun-wg-archive", "one-network-short"), checks(OLD2), on("pc", "ping -c 1 10.7.3.30", UNREACHABLE("10.7.3.30")), on("pc", "ping -c 1 10.7.2.20", reply("10.7.2.20", 62)),
    on("r1", "wg show", `peer: ${ARCHIVE}\n  endpoint: 198.51.100.80:51820\n  allowed ips: 10.7.2.0/24\n`), on("r1", "ip route", "10.7.3.0/24 dev wg0 scope link"),
    ...everywhere(["pc", "r1", "isp", "r2", "store"], ["tcpdump -n -c 2 ip", "wg show", "tcpdump -n -i wg0 -c 2"]), checks(OLD2),
    // Only the missing one: the other one is gone.
    allow("10.7.3.0/24"), checks(but(OK2, "pc-reaches-server")), allow("10.7.2.0/24,10.7.3.0/24"), checks(OK2), on("r1", "wg show", "allowed ips: 10.7.2.0/24, 10.7.3.0/24"), on("pc", "ping -c 1 10.7.3.30", reply("10.7.3.30", 62)),
  ],
  "24.2-more": [
    up("tun-wg-archive", "one-network-short"), allow("0.0.0.0/0"), checks(but(OK2, "only-these-networks", "archive-is-allowed")), allow("10.7.2.0/23"), checks(but(OK2, "archive-is-allowed")), allow("10.7.2.0/24,10.7.3.30/32"), checks(but(OK2, "archive-is-allowed")),
    allow("10.7.2.0/24,10.7.3.0"), checks(OLD2), on("r1", "ping -c 1 10.7.3.30", "ping: sendmsg: Required key not available"),
    on("r1", `wg set wg0 peer ${ARCHIVE} allowed-ips 10.7.2.0/24, 10.7.3.0/24`, "Unable to parse IP address: `'"), allow("10.7.2.0/24"), checks(OLD2),
    // Another key: a second peer, which takes the network away from the first.
    on("r1", `wg set wg0 peer ${VALLEY} allowed-ips 10.7.2.0/24,10.7.3.0/24`, NONE), checks({...but(OLD2, "pc-reaches-server", "r1-has-one-peer"), "archive-is-allowed": true}),
    on("r1", `wg set wg0 peer ${ARCHIVE.slice(1)} allowed-ips 10.7.2.0/24,10.7.3.0/24`, "Key is not the correct length or format"),
  ],
  "24.3": [
    up("tun-one-network"), on("pc", "traceroute -n 10.0.5.20", /^traceroute to 10\.0\.5\.20 \(10\.0\.5\.20\), 30 hops max, 60 byte packets\n 1  10\.0\.5\.20 [^\n]*$/), on("pc", "traceroute -n 10.0.5.99", / 1  10\.0\.5\.10  [\d.]+ ms !H/),
    on("r1", "tcpdump -n -c 1 udp", / IP 10\.0\.(1\.2|2\.2)\.\d+ > 10\.0\.(1\.2|2\.2)\.4789: VXLAN, flags \[I\] \(0x08\), vni 7\s*\n(IP 10\.0\.5\.\d+ > 10\.0\.5\.\d+: ICMP echo re|ARP, Re)/),
    on("pc", "ip neigh", /10\.0\.5\.20 dev eth0 lladdr 02:00:00:00:00:14 [A-Z]+/), on("printer", "ip link", "link/ether 02:00:00:00:00:14"),
    on("sw1", "bridge link", /^\d+: eth0@if\d+: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 master br0 state forwarding priority 32 cost 2\s*\n\d+: vxlan7: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1450 master br0 state forwarding priority 32 cost 2$/),
    on("r1", "ip route", lines("10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.1", "10.0.2.0/24 dev eth1 proto kernel scope link src 10.0.2.1")),
    // ARP goes through too, and the tunnel by hand, as the text shows.
    on("sw1", "ip link del vxlan7", NONE), on("pc", "ping -c 1 -W 1 10.0.5.20", "0 received"), on("sw1", "ip link add vxlan7 type vxlan id 7 remote 10.0.2.2 dstport 4789 dev eth1", NONE), on("sw1", "ip link set vxlan7 master br0", NONE), on("sw1", "ip link set vxlan7 up", NONE), on("pc", "ip neigh flush all", NONE), on("pc", "ping -c 1 -w 12 10.0.5.20", "1 received"),
  ],
  "24.3-fix": [
    up("tun-long-page", "too-big-for-the-tunnel"), checks(OLD3), on("pc", "wget -qO - 10.7.5.80", page("Welcome to the library.")), on("pc", "timeout 3 wget -qO - 10.7.5.80/shelves.txt", NONE),
    on("pc", "ping -c 1 -M do -s 1472 10.7.5.80", /^PING 10\.7\.5\.80 \(10\.7\.5\.80\) 1472\(1500\) bytes of data\.\n\n--- [^]* 0 received, 100% packet loss/), on("pc", "ping -c 1 -M do -s 1422 10.7.5.80", "1430 bytes from 10.7.5.80: icmp_seq=1 ttl=64 time="),
    on("sw1", "ip link", /vxlan20: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1450 /),
    ...everywhere(["pc", "sw1", "r1", "sw2", "web"], ["traceroute -n 10.0.5.20", "tcpdump -n -c 1 udp", "ip neigh", "bridge link"]), checks(OLD3),
    mtu("web", "eth0", 1450), checks(but(OK3, "large-ping-both-ways", "pc-fits")), mtu("pc", "eth0", 1450), checks(OK3), on("pc", "wget -qO - 10.7.5.80/shelves.txt", /Shelf 48: [^\n]*\nThis is the last shelf\.$/), on("pc", "ping -c 1 -s 3000 10.7.5.80", "3008 bytes from 10.7.5.80"),
  ],
  "24.3-more": [
    up("tun-long-page", "too-big-for-the-tunnel"), mtu("pc", "eth0", 1400), checks(but(OK3, "large-ping-both-ways", "web-fits")), mtu("web", "eth0", 1400), checks(OK3), mtu("web", "eth0", 1451), checks(but(OK3, "large-ping-both-ways", "web-fits")), mtu("pc", "eth0", 1500), mtu("web", "eth0", 1500), checks(OLD3),
    on("sw1", "ip link set vxlan20 mtu 1500", "RTNETLINK answers: Invalid argument"), mtu("sw1", "eth0", 1450), checks(but(OLD3, "switches-as-they-were")), mtu("sw1", "eth0", 1500),
    // The whole way made wider: the bridges between the hosts of the lab still take 1500.
    mtu("sw1", "eth1", 1600), mtu("sw2", "eth1", 1600), mtu("r1", "eth0", 1600), mtu("r1", "eth1", 1600), mtu("sw1", "vxlan20", 1500), mtu("sw2", "vxlan20", 1500), checks(but(OLD3, "way-is-as-it-was", "switches-as-they-were", "sw2-as-it-was")),
  ],
  "24.3-remembers": [
    // One byte too many: the tunnel answers, the pc remembers the size, and its large pings arrive with only web mended.
    up("tun-long-page", "too-big-for-the-tunnel"), on("pc", "ping -c 1 -M do -s 1423 10.7.5.80", "From 10.7.5.80 icmp_seq=1 Frag needed and DF set (mtu = 1450)"), mtu("web", "eth0", 1450), checks(but(OK3, "pc-fits")),
  ],
  "24.4": [
    up("tun-ssh-localhost"), on("pc", HERE, page("This page is on gate.")), on("pc", "wget -qO - 127.0.0.1", page("This page is on the pc.")), on("pc", "pgrep -a ssh", /^\d+ ssh -f -N -L 8080:localhost:80 gate$/),
    on("pc", "ss -ltn", /LISTEN[^\n]* 127\.0\.0\.1:8080 /), on("pc", FORWARD("localhost"), lines("bind [127.0.0.1]:8080: Address already in use", "channel_setup_fwd_listener_tcpip: cannot listen to port: 8080", "Could not request local forwarding.")),
    on("pc", "pkill ssh", NONE), on("pc", HERE, page("wget: can't connect to remote host (127.0.0.1): Connection refused")), on("pc", FORWARD("localhost"), NONE), on("pc", HERE, page("This page is on gate.")), on("pc", "ssh gate hostname", page("gate")), on("pc", "ssh gate", /^(?!.*# )/), on("pc", "hostname", page("pc")), on("gate", "wget -qO - 10.0.1.10:8080", page("wget: can't connect to remote host (10.0.1.10): Connection refused")),
  ],
  "24.4-fix": [
    up("tun-ssh-forward", "leads-to-gate"), checks(OLD4), on("pc", HERE, page("wget: error getting response: Connection reset by peer")), on("pc", "pgrep -a ssh", /^\d+ ssh -f -N -L 8080:localhost:80 gate$/), on("pc", "wget -qO - 10.7.2.80", page("wget: can't connect to remote host (10.7.2.80): Network is unreachable")),
    ...everywhere(["pc", "gate"], [HERE, "wget -qO - 127.0.0.1", "pgrep -a ssh", FORWARD("localhost")]), checks(OLD4),
    on("pc", FORWARD("10.7.2.80"), "Address already in use"), checks(OLD4), on("pc", "pkill ssh", NONE), checks(but(OLD4, "something-listens", "old-forward-runs", "another-forward-runs")), on("pc", FORWARD("localhost"), NONE), checks(OLD4), on("pc", "pkill ssh", NONE),
    on("pc", FORWARD("10.7.2.80"), NONE), checks(OK4), on("pc", HERE, ROTA), on("pc", "pkill ssh", NONE), on("pc", FORWARD("web"), NONE), checks(OK4),
  ],
  "24.4-more": [
    up("tun-ssh-forward", "leads-to-gate"), on("pc", "pkill ssh", NONE), on("pc", FORWARD("10.7.2.80").replace("8080", "8081"), NONE), checks(but(OK4, "pc-gets-the-rota", "something-listens")), on("pc", "pkill ssh", NONE), on("pc", FORWARD("10.7.2.88"), NONE), checks(but(OK4, "pc-gets-the-rota")),
    on("pc", "pkill ssh", NONE), on("pc", FORWARD("10.7.1.22"), NONE), checks(OLD4), on("pc", "pkill ssh", NONE), on("pc", "ssh -f -N -L 127.0.0.1:8080:10.7.2.80:80 root@10.7.1.22", NONE), checks(OK4), on("pc", "pkill ssh", NONE), on("pc", "ssh -fNL 8080:web:80 gate", NONE), checks(OK4),
  ],
  "24-task": [
    up("tun-task", "one-end-only"), checks(OLD5), on("r1", "wg show", `public key: ${HILL}`), on("r2", "wg pubkey < /etc/wireguard/private.key", page(VALLEY)),
    ...r2(MAKE), checks(but(OLD5, "r2-has-an-interface")), ...r2(KEY), checks(but(OLD5, "r2-has-an-interface", "r2-has-its-key")), ...r2(PEER), checks(but(OK5, "pc-gets-the-page", "goes-through-wireguard", "r2-interface-is-on", "r2-has-the-route")),
    ...r2(ON), checks(but(OK5, "pc-gets-the-page", "goes-through-wireguard", "r2-has-the-route")), ...r2(ROUTE), checks(OK5), on("pc", "wget -qO - 10.7.1.80", page("Milk today: 412 litres.")), on("server", "ping -c 1 10.7.2.10", reply("10.7.2.10", 62)),
    on("r1", "wg show", /endpoint: 203\.0\.113\.1:\d+\n/), ...r2(`wg set wg0 peer ${HILL} persistent-keepalive 25`), on("r2", "wg show", "persistent keepalive: every 25 seconds"), checks(OK5),
  ],
  "24-task-more": [
    // In another order, with another name, a port and an address; then each wrong value by itself.
    up("tun-task", "one-end-only"), ...r2("ip link add hill type wireguard", "ip addr add 10.7.9.2/24 dev hill", "ip link set hill up", "ip route add 10.7.1.0/24 dev hill", `wg set hill listen-port 51820 private-key /etc/wireguard/private.key peer ${HILL} allowed-ips 10.7.1.0/24 endpoint 203.0.113.7:51820`), checks(OK5),
    ...r2(`wg set hill peer ${HILL} allowed-ips 0.0.0.0/0`), checks(but(OK5, "only-the-hill", "hill-is-allowed")), ...r2(`wg set hill peer ${HILL} allowed-ips 10.7.2.0/24`), checks(but(OK5, "pc-gets-the-page", "only-the-hill", "hill-is-allowed")), ...r2("ip link del hill"), checks(OLD5),
    ...r2(MAKE, KEY, PEER.replace("51820 ", "51821 "), ON, ROUTE), checks(but(OK5, "pc-gets-the-page", "r2-knows-the-way")), ...r2(PEER), checks(OK5),
    ...r2("ip link del wg0", MAKE, PEER, ON, ROUTE), checks(but(OK5, "pc-gets-the-page", "r2-has-its-key")), ...r2(KEY), checks(OK5), ...r2(`wg set wg0 peer ${VALLEY.replace("4l", "5l")}`), checks(but(OK5, "r2-knows-r1")),
    // A new key, as 24.2 makes one.
    on("r2", "wg genkey > /etc/wireguard/private.key"), checks(but(OK5, "r2-knows-r1", "file-has-its-key")),
  ],
};
