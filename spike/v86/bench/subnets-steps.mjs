// The commands that chapter 3 (docs/chapters/subnets.md) quotes, for first-network.mjs --steps.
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
const everywhere = (hosts, commands) => hosts.map(h => [`${commands.map(c => `on ${h} 'timeout -s INT 5 ${c}' >/dev/null 2>&1`).join("; ")}; echo tried`, "tried"]);
const MAC = "([0-9a-f]{2}:){5}[0-9a-f]{2}", T = "[\\d:.]+";
const NONET = /^ping: connect: Network is unreachable$/, REPLY = "1 received, 0% packet loss";
const SILENT = /^PING [^\n]*\n\n--- [^\n]*\n1 packets transmitted, 0 received, 100% packet loss/;
const BROADCAST = /^ping: Do you want to ping broadcast\? Then -b\. If not, check your local firewall rules$/;
const hostDown = from => `From ${from} icmp_seq=1 Destination Host Unreachable`;

const F1 = ["camera-has-prefix", "laptop-reaches-camera", "camera-reaches-printer", "laptop-address-unchanged", "printer-address-unchanged"];
const B1 = {...all(F1), "camera-has-prefix": false, "laptop-reaches-camera": false, "camera-reaches-printer": false, "camera-still-24": true};
const F2 = ["printer-in-network", "printer-address-is-free", "printer-reaches-laptop", "printer-reaches-camera", "laptop-address-unchanged", "camera-address-unchanged"];
const H2 = ["printer-number-is-right", "printer-still-outside"];
const B2 = {...all(F2), "printer-in-network": false, "printer-reaches-laptop": false, "printer-reaches-camera": false, "printer-number-is-right": false, "printer-still-outside": true};
const F3 = ["printer-not-broadcast", "printer-not-network-address", "printer-in-network", "printer-address-is-free", "printer-reaches-laptop", "printer-reaches-camera", "laptop-address-unchanged", "camera-address-unchanged"];
const B3 = {...all(F3), "printer-not-broadcast": false, "printer-in-network": false, "printer-number-is-right": false};
const F4 = ["laptop-has-prefix", "laptop-wrong-prefix-gone", "laptop-reaches-server", "laptop-reaches-printer", "printer-address-unchanged", "router-addresses-unchanged", "server-address-unchanged", "laptop-knows-router"];
const B4 = {...all(F4), "laptop-has-prefix": false, "laptop-wrong-prefix-gone": false, "laptop-reaches-server": false};
const T3 = ["desk", "till", "provider"];
const host = (h, ok) => all([`${h}-has-address`, `${h}-has-one`, `${h}-reaches-router`, `${h}-has-any`, `${h}-has-prefix`], ok);

export const sections = {
  "3.1": [
    up("first-loopback", "pc-b-other-network"),
    ["on pc-a ping -c 1 10.0.2.20", NONET],
    ["on pc-b ping -c 1 10.0.1.10", NONET],
    // Nothing leaves pc-a: no question, no ping.
    ["on pc-a '(timeout -s INT 4 tcpdump -n arp or icmp & sleep 2; ping -c 1 10.0.2.20; wait) 2>&1'", "0 packets captured"],
    ["on pc-a ip addr add 10.0.2.10/24 dev eth0"], ["on pc-a ping -c 1 10.0.2.20", REPLY],
    // The plan's fault, /16 among /24, breaks nothing on one network.
    up("first-loopback"), ["on pc-b 'ip addr flush dev eth0 scope global; ip addr add 10.0.1.20/16 dev eth0'"],
    ["on pc-a ping -c 1 10.0.1.20", REPLY], ["on pc-b ping -c 1 10.0.1.10", REPLY],
  ],
  "3.1-fix": [
    up("subnets-short-prefix", "camera-prefix-24"),
    ["on laptop ping -c 1 10.2.9.30", SILENT], ["on laptop ping -c 1 10.2.5.20", REPLY], ["on camera ping -c 1 10.2.1.10", NONET],
    ["on laptop ip addr", "inet 10.2.1.10/16"], ["on printer ip addr", "inet 10.2.5.20/16"], ["on camera ip addr", "inet 10.2.9.30/24"],
    checks(B1),
    ...everywhere(["laptop", "printer", "camera"], ["ping -c 1 10.0.2.20", "ping -c 1 10.0.1.10", "ip addr", "ip addr add 10.0.2.10/24 dev eth0"]),
    checks({...B1, "laptop-address-unchanged": false, "printer-address-unchanged": false}),
    up("subnets-short-prefix", "camera-prefix-24"),
    ["on camera ip addr del 10.2.9.30/24 dev eth0"], checks({...B1, "camera-still-24": false}),
    ["on camera ip addr add 10.2.9.30 dev eth0"], checks({...B1, "camera-still-24": false}),
    ["on camera ip addr add 10.2.9.30/16 dev eth0"], checks({...all(F1), "camera-still-24": false}),
    ["on laptop ping -c 1 10.2.9.30", REPLY],
  ],
  "3.1-more": [
    up("subnets-short-prefix", "camera-prefix-24"),
    // The right address beside the wrong one mends it too.
    ["on camera ip addr add 10.2.9.30/16 dev eth0"], checks({...all(F1), "camera-still-24": true}),
    ["on camera ip link set eth0 down"], checks({...all(F1), "laptop-reaches-camera": false, "camera-reaches-printer": false}),
    up("subnets-short-prefix", "camera-prefix-24"),
    ["on camera ip addr add 10.2.9.31/16 dev eth0"], checks({"camera-has-prefix": false, "camera-still-24": true}),
    // The other two hosts with /24 in place of the camera with /16.
    ["on laptop 'ip addr flush dev eth0 scope global; ip addr add 10.2.1.10/24 dev eth0'"], checks({"camera-has-prefix": false, "laptop-address-unchanged": false}),
  ],
  "3.2": [
    up("subnets-small-networks", "prefix-26"),
    ["on pc-a 'ping -c 1 10.0.1.60\nping -c 1 10.0.1.70'", /^PING 10\.0\.1\.60 [^\n]*\n64 bytes from 10\.0\.1\.60: icmp_seq=1 ttl=64 [^]*1 received[^]*\nping: connect: Network is unreachable$/],
    ["on pc-c ping -c 1 10.0.1.10", NONET],
    ["on pc-c ip addr add 10.0.1.50/26 dev eth0"], ["on pc-a ping -c 1 10.0.1.50", REPLY],
  ],
  "3.2-fix": [
    up("subnets-wrong-half", "printer-outside"),
    ["on laptop ping -c 1 10.0.12.120", REPLY], ["on laptop ping -c 1 10.0.12.130", NONET], ["on printer ping -c 1 10.0.12.10", NONET],
    checks(B2),
    ...everywhere(["laptop", "printer", "camera"], ["ping -c 1 10.0.1.60", "ping -c 1 10.0.1.70", "ping -c 1 10.0.1.10", "ip addr add 10.0.1.50/26 dev eth0"]),
    checks({...B2, "laptop-address-unchanged": false, "camera-address-unchanged": false}),
    up("subnets-wrong-half", "printer-outside"),
    ["on printer ip addr del 10.0.12.130/25 dev eth0"], checks({...B2, "printer-still-outside": false}),
    ["on printer ip addr add 10.0.12.20/25 dev eth0"], checks({...all(F2), "printer-number-is-right": true, "printer-still-outside": false}),
    ["on printer ip link set eth0 down"], checks({...all(F2), "printer-reaches-laptop": false, "printer-reaches-camera": false}),
  ],
  "3.2-more": [
    up("subnets-wrong-half", "printer-outside"),
    ["on printer ip addr add 10.0.12.126/25 dev eth0"], checks({...all(F2), "printer-still-outside": true}),
    ["on printer 'ip addr flush dev eth0 scope global; ip addr add 10.0.12.10/25 dev eth0'"], checks({"printer-in-network": true, "printer-address-is-free": false}),
    ["on printer 'ip addr flush dev eth0 scope global; ip addr add 10.0.12.127/25 dev eth0'"], checks({"printer-in-network": false, "printer-address-is-free": true, "printer-number-is-right": false, "printer-still-outside": false}),
    ["on printer 'ip addr flush dev eth0 scope global; ip addr add 10.0.12.20 dev eth0'"], checks({"printer-in-network": false, "printer-number-is-right": true}),
    ["on printer 'ip addr flush dev eth0 scope global; ip addr add 10.0.12.130/24 dev eth0'"], checks({"printer-in-network": false, "printer-reaches-laptop": false, "printer-still-outside": true}),
  ],
  "3.3": [
    up("first-loopback", "prefix-26"),
    ["on pc-a ping -c 1 10.0.1.63", BROADCAST],
    ["on pc-a ping -c 1 10.0.1.62", hostDown("10.0.1.10")], ["on pc-a ping -c 1 10.0.1.64", NONET],
    // With -b it goes out, in a frame to every host. Linux hosts do not reply to such a ping.
    ["on pc-a '(tcpdump -e -n -c 1 icmp & sleep 2; ping -b -c 1 -W 1 10.0.1.63; sleep 1) 2>&1'", new RegExp(`${MAC} > ff:ff:ff:ff:ff:ff, [^\\n]* 10\\.0\\.1\\.10 > 10\\.0\\.1\\.63: ICMP echo request`)],
    ["on pc-a ip addr add 10.0.1.63/26 dev eth0", /^$/], ["on pc-b ip addr add 10.0.1.0/26 dev eth0", /^$/],
  ],
  "3.3-fix": [
    up("subnets-last-address", "printer-has-broadcast"),
    ["on laptop ping -c 1 10.0.13.95", BROADCAST], ["on laptop ping -c 1 10.0.13.80", REPLY], ["on printer ping -c 1 10.0.13.70", REPLY],
    checks(B3),
    ...everywhere(["laptop", "printer", "camera"], ["ping -c 1 10.0.1.63", "ping -c 1 10.0.1.62", "ping -c 1 10.0.1.64", "ip addr"]),
    checks(B3),
    ["on printer ip addr add 10.0.13.90/27 dev eth0"], checks({...all(F3), "printer-not-broadcast": false, "printer-number-is-right": true}),
    ["on printer ip addr del 10.0.13.95/27 dev eth0"], checks(all(F3)), ["on laptop ping -c 1 10.0.13.90", REPLY],
    ["on printer ip link set eth0 down"], checks({...all(F3), "printer-reaches-laptop": false, "printer-reaches-camera": false}),
  ],
  "3.3-more": [
    up("subnets-last-address", "printer-has-broadcast"),
    ["on printer ip addr del 10.0.13.95/27 dev eth0"], checks({"printer-not-broadcast": true, "printer-in-network": false, "printer-number-is-right": false}),
    ["on printer ip addr add 10.0.13.64/27 dev eth0"], checks({"printer-not-broadcast": true, "printer-in-network": false, "printer-number-is-right": false}),
    ["on printer ip addr add 10.0.13.90/27 dev eth0"], checks({...all(F3), "printer-not-network-address": false}),
    ["on printer 'ip addr flush dev eth0 scope global; ip addr add 10.0.13.94 dev eth0'"], checks({"printer-in-network": false, "printer-number-is-right": true}),
    ["on printer 'ip addr flush dev eth0 scope global; ip addr add 10.0.13.80/27 dev eth0'"], checks({"printer-in-network": true, "printer-address-is-free": false}),
    ["on printer 'ip addr flush dev eth0 scope global; ip addr add 10.0.13.94/27 dev eth0'"], checks(all(F3)),
  ],
  "3.4": [
    up("two-lans", "pc-a-pings"),
    ["on pc-a tcpdump -n -c 1 arp", new RegExp(`\\n${T} ARP, Request who-has 10\\.0\\.1\\.1 tell 10\\.0\\.1\\.10, length 28\\n1 packet captured`)],
    // The hardware address that the request goes to is the router's eth0.
    ["r=$(on router cat /sys/class/net/eth0/address); on pc-a tcpdump -e -n -c 2 icmp 2>/dev/null | grep -c \"> $r, .* 10.0.1.10 > 10.0.2.10: ICMP echo request\"", /^1$/],
    ["on pc-a tcpdump -e -n -c 2 icmp", new RegExp(`${MAC} > ${MAC}, ethertype IPv4 [^\\n]* 10\\.0\\.1\\.10 > 10\\.0\\.2\\.10: ICMP echo request`)],
    ["on router ip link", /eth0[^]*eth1/], ["on pc-b ip link", /link\/ether/],
    ["on pc-a ping -c 1 10.0.2.10", /64 bytes from 10\.0\.2\.10: icmp_seq=1 ttl=63 /],
    // Six runs, each begun at another moment: always the question for the router.
    ["for i in $(seq 6); do on pc-a tcpdump -n -c 1 arp 2>/dev/null | cut -d' ' -f3-5; sleep 0.3; done | sort | uniq -c", /^\s*6 Request who-has 10\.0\.1\.1$/],
  ],
  "3.4-fix": [
    up("subnets-looks-local", "laptop-prefix-16"),
    ["on laptop ping -c 1 10.3.2.30", hostDown("10.3.1.10")], ["on laptop ping -c 1 10.3.1.20", REPLY], ["on printer ping -c 1 10.3.2.30", REPLY],
    ["on laptop ip addr", "inet 10.3.1.10/16"], ["on printer ip addr", "inet 10.3.1.20/24"],
    ["on laptop ip neigh", "10.3.2.30 dev eth0 FAILED"],
    checks(B4),
    ...everywhere(["laptop", "printer", "router", "server"], ["tcpdump -n -c 1 arp", "tcpdump -e -n -c 2 icmp", "ip link", "ping -c 1 10.0.2.10"]),
    checks(B4),
    ["on laptop ip addr add 10.3.1.10/24 dev eth0"], checks({...B4, "laptop-has-prefix": true}),
    ["on laptop ip addr del 10.3.1.10/16 dev eth0"], checks(all(F4)), ["on laptop ping -c 1 10.3.2.30", /ttl=63/],
  ],
  "3.4-more": [
    // The other order: for a moment the laptop has no address, and Linux forgets the router.
    up("subnets-looks-local", "laptop-prefix-16"),
    ["on laptop ip addr del 10.3.1.10/16 dev eth0"], ["on laptop ip addr add 10.3.1.10/24 dev eth0"],
    ["on laptop ping -c 1 10.3.2.30", NONET], checks({...all(F4), "laptop-reaches-server": false, "laptop-knows-router": false}),
    up("subnets-looks-local", "laptop-prefix-16"),
    ["on laptop 'ip link set eth0 down; ip link set eth0 up; sleep 1'"], checks({"laptop-knows-router": false}),
    up("subnets-looks-local", "laptop-prefix-16"),
    ["on laptop 'ip addr add 10.3.1.10/20 dev eth0; ip addr del 10.3.1.10/16 dev eth0'"], checks({...B4, "laptop-wrong-prefix-gone": true}),
    // A wrong guess left beside the right prefix: the server still looks local.
    ["on laptop ip addr add 10.3.1.10/24 dev eth0"], checks({...all(F4), "laptop-reaches-server": false, "laptop-has-one": false}),
    ["on laptop ip addr del 10.3.1.10/20 dev eth0"], checks({...all(F4), "laptop-has-one": true}),
  ],
  "3-task": [
    up("subnets-task", "no-addresses"),
    checks({...host("desk", false), ...host("till", false), ...host("provider", false), "router-addresses-unchanged": true}),
    ["on desk ip addr add 192.168.20.126/25 dev eth0"], checks(host("desk", true)),
    ["on till ip addr add 192.168.20.190/26 dev eth0"], checks(host("till", true)),
    ["on provider ip addr add 192.168.20.194/30 dev eth0"],
    checks({...host("desk", true), ...host("till", true), ...host("provider", true), "router-addresses-unchanged": true}),
    ...T3.map(h => [`on ${h} ip addr show dev eth0`, /inet 192\.168\.20\.\d+\/\d+ scope global eth0/]),
  ],
  "3-task-more": [
    up("subnets-task", "no-addresses"),
    ["on desk ip addr add 192.168.20.126/24 dev eth0"], checks({...host("desk", true), "desk-has-address": false, "desk-has-prefix": false}),
    ["on desk ip addr add 192.168.20.126/25 dev eth0"], checks({...host("desk", true), "desk-has-one": false}),
    ["on till ip addr add 192.168.20.191/26 dev eth0"], checks({"till-has-address": false, "till-has-prefix": true, "till-has-one": true}),
    ["on provider ip addr add 192.168.20.194/31 dev eth0"], checks({"provider-has-address": false, "provider-has-prefix": false, "provider-has-any": true}),
    // Part 2: the sign from the manual, and the other one that stands beside it.
    ["on desk 'ip addr flush dev eth0 scope global; ip addr add 192.168.20.126/25 brd + dev eth0; ip addr show dev eth0'", "inet 192.168.20.126/25 brd 192.168.20.127 scope global eth0"],
    ["on till 'ip addr flush dev eth0 scope global; ip addr add 192.168.20.190/26 brd - dev eth0; ip addr show dev eth0'", "inet 192.168.20.190/26 brd 192.168.20.128 scope global eth0"],
    up("first-loopback"), ["on pc-a 'ip addr flush dev eth0 scope global; ip addr add 10.0.1.10/26 brd 10.0.1.63 dev eth0; ip addr show dev eth0'", "inet 10.0.1.10/26 brd 10.0.1.63 scope global eth0"],
    ["free -m | sed -n 2p"],
  ],
};
