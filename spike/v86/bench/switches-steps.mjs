// The commands that chapter 4 (docs/chapters/switches.md) quotes, for first-network.mjs --steps.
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
const MAC = "([0-9a-f]{2}:){5}[0-9a-f]{2}", T = "[\\d:.]+";
const REPLY = "1 received, 0% packet loss", SILENT = /1 packets transmitted, 0 received, 100% packet loss/;
const hostDown = from => `From ${from} icmp_seq=1 Destination Host Unreachable`;
const port = (n, name, master, state = "forwarding", at = "if\\d+") => `\\d+: ${name}@${at}: <[^>]*> mtu 1500 master ${master} state ${state} priority 32 cost 2 ?`;
const ports = (...lines) => new RegExp("^" + lines.join("\\n") + "$");

const F1 = ["laptop-reaches-printer", "laptop-port-on-office", "printer-port-on-office", "visitor-port-on-guests", "laptop-address-unchanged", "printer-address-unchanged"];
const B1 = {...all(F1), "laptop-reaches-printer": false, "printer-port-on-office": false, "printer-port-on-guests": true};
const F2 = ["stranger-is-cut-off", "laptop-reaches-printer", "laptop-reaches-camera", "laptop-address-unchanged"];
// The ping comes first: when the printer asks the laptop, the laptop learns its address.
const F3 = ["laptop-reaches-printer", "laptop-asks-printer", "camera-asks-printer", "printer-asks-laptop", "printer-asks-camera"];
const H3 = ["ports-on-switch", "printer-port-gets-broadcasts", "laptop-port-gets-broadcasts", "camera-port-gets-broadcasts"];
const B3 = {...all([...F3, ...H3]), "laptop-asks-printer": false, "camera-asks-printer": false, "laptop-reaches-printer": false, "printer-port-gets-broadcasts": false};
const F4 = ["loop-is-open", "laptop-reaches-all", "printer-reaches-all"], H4 = ["laptop-port-works", "camera-port-works", "printer-port-works"];
const T4 = ["laptop", "printer", "camera", "server"];

export const sections = {
  "4.1": [
    up("switch-three-hosts"),
    ["on pc-a ping -c 1 10.0.1.20", /64 bytes from 10\.0\.1\.20: icmp_seq=1 ttl=64 /],
    ["on switch bridge link", ports(port(2, "eth0", "br0"), port(3, "eth1", "br0"), port(4, "eth2", "br0"))],
    ["on switch ip addr show dev br0", /^\d+: br0: (?![^]*inet )/], ["on switch ip addr | grep -c 'inet 10'", /^0$/],
    ["on switch ip link set eth1 nomaster", /^$/], ["on switch bridge link", ports(port(2, "eth0", "br0"), port(4, "eth2", "br0"))],
    ["on pc-a ping -c 1 10.0.1.20", SILENT], ["on switch ip link set eth1 master br0", /^$/], ["on pc-a ping -c 1 10.0.1.20", REPLY],
  ],
  "4.1-fix": [
    up("switch-wrong-one", "printer-on-guests"),
    ["on laptop ping -c 1 10.4.1.20", hostDown("10.4.1.10")],
    ["on switch bridge link", ports(port(2, "eth0", "office"), port(3, "eth1", "guests"), port(4, "eth2", "guests"))],
    checks(B1),
    ...everywhere(["laptop", "printer", "visitor", "switch"], ["ping -c 1 10.0.1.20", "bridge link", "ip addr", "ip link set eth1 nomaster", "ip link set eth1 master br0"]),
    checks({...B1, "printer-port-on-guests": false}), up("switch-wrong-one", "printer-on-guests"),
    ["on switch ip link set eth1 nomaster"], checks({...B1, "printer-port-on-guests": false}),
    ["on switch ip link set eth1 master office"], checks({...all(F1), "printer-port-on-guests": false}),
    ["on laptop ping -c 1 10.4.1.20", REPLY],
    ["on switch ip link set eth0 master guests"], checks({"laptop-reaches-printer": false, "laptop-port-on-office": false}),
  ],
  "4.2": [
    up("switch-three-hosts"),
    ["on switch 'ip link set br0 type bridge fdb_flush'; on pc-a ping -c 1 10.0.1.20 >/dev/null; on switch bridge fdb show dynamic",
      /^02:00:00:00:00:0a dev eth0 master br0 ?\n02:00:00:00:00:0b dev eth1 master br0 ?$|^02:00:00:00:00:0b dev eth1 master br0 ?\n02:00:00:00:00:0a dev eth0 master br0 ?$/],
    ["on pc-c ip link", /link\/ether 02:00:00:00:00:0c /],
    ["on pc-c ping -c 1 10.0.1.10", REPLY], ["on switch bridge fdb show dynamic", /02:00:00:00:00:0c dev eth2 master br0/],
    ["on switch bridge fdb"],
    // A frame for an address that is not in the table goes to every port.
    ["(on pc-c 'timeout -s INT 15 tcpdump -n -c 1 icmp' & sleep 6; on switch 'ip link set br0 type bridge fdb_flush'; on pc-a ping -c 1 10.0.1.20 >/dev/null; wait) 2>&1", "10.0.1.10 > 10.0.1.20: ICMP echo request"],
  ],
  "4.2-fix": [
    up("switch-unknown-host", "table-is-empty"),
    ["on switch bridge fdb show dynamic"],
    ["on laptop ping -c 1 10.4.2.66", REPLY],
    ["m=$(on laptop ip neigh show 10.4.2.66 | cut -d' ' -f5); on switch bridge fdb show dynamic | grep -c \"$m dev eth2 master office\"", /^1$/],
    ["on laptop ip neigh", new RegExp(`10\\.4\\.2\\.66 dev eth0 lladdr ${MAC} (REACHABLE|DELAY|STALE)`)], ["on switch bridge fdb show dynamic", new RegExp(`${MAC} dev eth2 master office`)],
    checks({...all(F2), "stranger-is-cut-off": false, "laptop-link-up": true}),
    ...everywhere(["laptop", "camera", "stranger", "printer", "switch"], ["ping -c 1 10.0.1.20", "bridge fdb show dynamic", "ping -c 1 10.0.1.10", "ip link"]),
    checks({...all(F2), "stranger-is-cut-off": false, "laptop-link-up": true}),
    ["on switch ip link set eth1 down"], checks({...all(F2), "stranger-is-cut-off": false, "laptop-reaches-camera": false}),
    ["on switch ip link set eth1 up"], ["on switch ip link set eth2 down"], checks({...all(F2), "laptop-link-up": true}),
    ["on laptop ping -c 1 10.4.2.66", SILENT],
    ["on switch 'ip link set eth2 up; ip link set eth2 nomaster'"], checks(all(F2)),
  ],
  "4.3": [
    up("switch-three-hosts", "pc-a-asks"),
    ["on pc-c tcpdump -n -c 2 arp", new RegExp(`\\n${T} ARP, Request who-has 10\\.0\\.1\\.20 tell 10\\.0\\.1\\.10, length 28\\n${T} ARP, Request who-has 10\\.0\\.1\\.20 tell 10\\.0\\.1\\.10, length 28\\n2 packets captured`)],
    ["on pc-b tcpdump -n -c 2 arp", new RegExp(`Request who-has 10\\.0\\.1\\.20 [^\\n]*\\n${T} ARP, Reply 10\\.0\\.1\\.20 is-at 02:00:00:00:00:0b`)],
    ["on pc-c tcpdump -e -n -c 1 arp", "02:00:00:00:00:0a > ff:ff:ff:ff:ff:ff"],
    // Nothing else reaches pc-c in 9 seconds: no reply, no ping.
    ["on pc-c 'timeout -s INT 9 tcpdump -n not arp' 2>&1", /\n0 packets captured/], ["on switch bridge -d link show dev eth2", /bcast_flood on /],
  ],
  "4.3-fix": [
    up("switch-no-questions", "printer-port-no-broadcasts"),
    ["on laptop ping -c 1 10.4.3.20", hostDown("10.4.3.10")], ["on laptop ping -c 1 10.4.3.30", REPLY],
    checks(B3),
    // The printer's own question goes out, and the answer comes back. After that the laptop knows it, for a while.
    ["on printer ping -c 1 10.4.3.10", REPLY], ["on laptop ping -c 1 10.4.3.20", REPLY],
    ["on switch bridge -d link", /eth0@[^]*bcast_flood on [^]*eth1@[^]*bcast_flood on [^]*eth2@[^]*bcast_flood off /],
    ...everywhere(["laptop", "camera", "printer", "switch"], ["tcpdump -n -c 2 arp", "tcpdump -e -n -c 1 arp", "tcpdump -n icmp", "bridge -d link", "ping -c 1 10.0.1.20"]),
    checks({"laptop-asks-printer": false, "camera-asks-printer": false, "printer-port-gets-broadcasts": false}),
    ["on switch bridge link set dev eth2 bcast_flood on", /^$/], checks(all([...F3, ...H3])),
    ["on switch bridge link set dev eth0 bcast_flood off"], checks({...all([...F3, ...H3]), "printer-asks-laptop": false, "laptop-port-gets-broadcasts": false}),
    // A port that is taken out and plugged in again gets broadcasts too, so this is another way to mend it.
    up("switch-no-questions", "printer-port-no-broadcasts"),
    ["on switch ip link set eth2 nomaster"], checks({"laptop-asks-printer": false, "ports-on-switch": false}),
    ["on switch ip link set eth2 master office"], checks(all([...F3, ...H3])),
  ],
  "4.4": [
    up("switch-two-cables", "second-cable"),
    ["on pc-a ping -c 1 -W 1 10.0.1.99 >/dev/null; on pc-b tcpdump -n -c 5 arp", new RegExp(`(\\n${T} ARP, Request who-has 10\\.0\\.1\\.99 tell 10\\.0\\.1\\.10, length 28){5}\\n5 packets captured`)],
    ["on pc-a ping -c 3 10.0.1.20", "0 received"],
    ["on switch-1 bridge link", ports(port(2, "eth0", "br0"), port(3, "eth1", "br0"), port(4, "eth2", "br0"))],
    ["on switch-1 ip link set br0 type bridge stp_state 1", /^$/], ["on switch-2 ip link set br0 type bridge stp_state 1", /^$/],
    ["sleep 15; on switch-1 bridge link; on switch-2 bridge link", /^(?!([^]*blocking){2})[^]*state blocking/],
    ["on pc-b timeout 3 tcpdump -n arp", "0 packets captured"], ["on pc-a ping -c 1 10.0.1.20", REPLY],
    // Cut the cable in use: the spare one opens. The tables need about 10 seconds to forget.
    ["on switch-1 ip link set eth1 down; sleep 14; on switch-2 bridge link", /^(?![^]*blocking)/], ["on pc-a ping -c 1 10.0.1.20", REPLY],
  ],
  "4.4-fix": [
    up("switch-cable-loop", "cable-in-twice"),
    ["on laptop ping -c 5 10.4.4.20"], ["on printer ping -c 3 10.4.4.10"], ["on laptop timeout 5 tcpdump -n -c 6 arp", "6 packets captured"],
    ["on switch bridge link", ports(port(2, "eth0", "office"), port(3, "eth1", "office"), port(4, "eth2", "office"), port(901, "eth3", "office", "forwarding", "eth4"), port(902, "eth4", "office", "forwarding", "eth3"))],
    checks({"loop-is-open": false, "stp-is-on": false, ...all(H4)}), ["LAB_TIMEOUT_SCALE=2 lab-check laptop-reaches-all printer-reaches-all"],
    ...everywhere(["laptop", "camera", "printer", "switch"], ["tcpdump -n -c 5 arp", "ip link set br0 type bridge stp_state 1", "bridge link", "ping -c 3 10.0.1.20", "ip link set eth1 down"]),
    // The last command turned off the camera's port. The loop is still there.
    checks({"loop-is-open": false, "stp-is-on": false, "camera-port-works": false}), ["on switch ip link set eth1 up"],
    ["on switch ip link set office type bridge stp_state 1"], checks({...all(F4), "stp-is-on": true}),
    ["on switch bridge link", /eth[34]@eth[34][^\n]*state blocking/], ["on laptop ping -c 3 10.4.4.20", "3 received"],
  ],
  "4.4-more": [
    up("switch-cable-loop", "cable-in-twice"),
    ["on switch ip link set eth4 down"], checks({...all(F4), "stp-is-on": false, ...all(H4)}), ["on laptop ping -c 3 10.4.4.20", "3 received"],
    ["on switch ip link set eth4 up"], checks({"loop-is-open": false}), ["on switch ip link set eth3 nomaster"], checks(all(F4)),
    ["on switch ip link set eth2 down"], checks({"loop-is-open": true, "laptop-reaches-all": false, "printer-port-works": false}),
  ],
  "4-task": [
    up("switch-task", "three-faults"),
    ["on switch bridge -d link"], ["LAB_TIMEOUT_SCALE=2 lab-check laptop-reaches-all printer-reaches-all camera-reaches-all server-reaches-all"],
    checks({"loop-is-open": false, "camera-port-on-office": false, "server-port-gets-broadcasts": false, "laptop-port-on-office": true, "stp-is-on": false}),
    ["on switch ip link set eth5 down"], checks({"loop-is-open": true, "laptop-reaches-all": false}),
    ["on switch ip link set eth2 master office"], ["on switch bridge link set dev eth3 bcast_flood on"],
    checks({"loop-is-open": true, ...all(T4.flatMap(h => [`${h}-port-on-office`, `${h}-port-gets-broadcasts`, `${h}-reaches-all`]))}),
    // The cable from office to guests makes no loop; with both ends on guests it does.
    ["on switch 'ip link set eth5 up; ip link set eth4 master guests'"], checks({"loop-is-open": true, ...all(T4.map(h => `${h}-reaches-all`))}),
    ["on switch 'ip link set eth5 master guests; ip link set office type bridge stp_state 1'"], checks({"loop-is-open": false, "stp-is-on": false}),
    ["on switch ip link set office type bridge stp_state 0"], ["on switch ip link set eth5 down"],
    // Part 2: two isolated ports reach the others, and not each other.
    ["on switch bridge link set dev eth0 isolated on; on switch bridge link set dev eth1 isolated on"],
    ["on laptop ping -c 1 10.4.5.20", SILENT], ["on laptop ping -c 1 10.4.5.40", REPLY], ["on printer ping -c 1 10.4.5.40", REPLY],
    ["free -m | sed -n 2p"],
  ],
};
