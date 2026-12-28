// The commands of the project of Part 1 (docs/projects/small-office.md), and the checks of each step in the states that a
// learner can reach, for first-network.mjs --steps. Each step: [command, what its output must contain (text or a
// pattern; optional)]. The office is built once (before), and every section starts from there.
const sh = (...faults) => [`for f in ${faults.join(" ")}; do sh /root/scn/small-office/faults/$f.apply.sh || exit; done`, `fault '${faults.at(-1)}' applied`];
const HOSTS = ["desk", "laptop", "printer", "server"], CABLES = ["cable-1-in-office", "cable-2-in-office", "cable-1-in-meeting", "cable-2-in-meeting"];
const each = name => HOSTS.map(host => `${host}-${name}`), ADDRESSES = [...each("has-address"), ...each("has-one")];
// The checks of a step: those that must pass, those that only choose a hint, and those that run first, because they wait
// until STP has settled. While it has not, a flood can still lose the pings of the others.
const STEPS = {
  1: [ADDRESSES, [...each("has-any"), ...each("has-prefix")]],
  2: [[...ADDRESSES, ...each("port-in-office"), ...each("eth0-on"), ...each("reaches-all")], ["desk-has-old-entry"]],
  3: [[...ADDRESSES, ...each("port-in-office"), ...each("eth0-on"), ...each("reaches-all")], ["laptop-has-28", "laptop-has-any", "laptop-has-prefix"]],
  4: [[...ADDRESSES, ...each("port-in-office"), ...each("eth0-on"), ...CABLES, "screen-port-in-meeting", ...each("reaches-all"), "screen-reaches-all"],
    ["office-has-stp", "meeting-has-stp"], ["office-closes-a-cable", "meeting-closes-a-cable"]],
  5: [[...ADDRESSES, ...each("port-in-office"), ...each("eth0-on"), ...CABLES, "screen-port-in-meeting", ...each("reaches-all"), "screen-reaches-all", "port-has-note", "stranger-is-cut-off"],
    ["port-has-new-name"], ["office-closes-a-cable", "meeting-closes-a-cable"]],
};
// want: {name: false or true} for the checks that do not have their usual result (pass, and for a hint check fail); null is either.
const check = (step, want = {}) => {
  const [must, hint, first = []] = STEPS[step], names = [...first, ...must, ...hint];
  const line = names.map(name => `${name}=${want[name] === null || step === 5 && first.includes(name) ? "(pass|fail)" : (want[name] ?? must.includes(name)) ? "pass" : "fail"}`).join(" ");
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, new RegExp(`LAB-CHECK ${line}\\b`)];
};
const off = (...names) => Object.fromEntries(names.map(name => [name, false])), on = (...names) => Object.fromEntries(names.map(name => [name, true]));
const cmd = (host, ...commands) => [commands.map(command => `on ${host} "${command}"`).join("; ")];
const MAC = "([0-9a-f]{2}:){5}[0-9a-f]{2}", T = "[\\d:.]+";
const OK = "1 received, 0% packet loss", LOST = /1 packets transmitted, 0 received,/;
const ping = (host, to, want = OK) => [`on ${host} "ping -c 1 192.168.30.${to}"`, want];
const UP2 = ["done-1", "begin-2"], UP3 = [...UP2, "done-2", "begin-3"], UP4 = [...UP3, "done-3", "begin-4"], UP5 = [...UP4, "done-4", "begin-5"];
const join = cmd("switch-1", ...[0, 1, 2, 3].map(n => `ip link set eth${n} master office`));

export const before = [["lab-up small-office", "LAB-UP small-office"]];
export const sections = {
  "1 addresses": [
    check(1, off(...ADDRESSES)), ping("desk", 66, "Network is unreachable"),
    // The answer of chapter 3's task is not the answer here; then the slips that the hints name.
    cmd("desk", "ip addr add 192.168.30.65/26 dev eth0"), check(1, {...off(...ADDRESSES), ...on("desk-has-one", "desk-has-any")}),
    cmd("desk", "ip addr add 192.168.30.65/27 dev eth0"), check(1, {...off(...ADDRESSES), ...on("desk-has-address", "desk-has-any", "desk-has-prefix")}),
    cmd("desk", "ip addr del 192.168.30.65/26 dev eth0"),
    cmd("laptop", "ip addr add 192.168.30.67/27 dev eth0"), check(1, {...off(...ADDRESSES), ...on("desk-has-address", "desk-has-one", "desk-has-any", "desk-has-prefix", "laptop-has-one", "laptop-has-any", "laptop-has-prefix")}),
    cmd("laptop", "ip addr del 192.168.30.67/27 dev eth0", "ip addr add 192.168.30.66/27 dev eth0"),
    cmd("printer", "ip addr add 192.168.30.93/27 dev eth0"), cmd("server", "ip addr add 192.168.30.94/27 dev eth0"),
    check(1, on(...each("has-any"), ...each("has-prefix"))),
    // The state that step 1 leaves does not pass step 2.
    sh("begin-2"), check(2, {...off(...each("port-in-office"), ...each("reaches-all"), "printer-eth0-on"), ...on("desk-has-old-entry")}),
  ],
  "2 every pair": [
    sh(...UP2), ["on switch-1 bridge link", /^$/], join, ["on switch-1 bridge link", /^(\d: eth[0-3]@if\d+: [^\n]* master office state forwarding priority 32 cost 2 ?\n?){4}$/],
    // Which pairs fail, as the outline says: the printer with everybody, and desk with the server.
    ping("desk", 66), ping("desk", 93, LOST), ping("desk", 94, LOST), ping("laptop", 93, LOST), ping("laptop", 94), ping("server", 93, LOST), ping("server", 65, LOST),
    ping("printer", 65, "Network is unreachable"),
    check(2, {...off("printer-eth0-on", ...each("reaches-all")), ...on("desk-has-old-entry")}),
    ["on printer ip link show dev eth0", /eth0@if\d+: <BROADCAST,MULTICAST> /], cmd("printer", "ip link set eth0 up"),
    check(2, {...off("desk-reaches-all", "server-reaches-all"), ...on("desk-has-old-entry")}),
    ["on desk ip neigh", /192\.168\.30\.94 dev eth0 lladdr 5a:10:c4:3e:07:b1 PERMANENT/],
    cmd("desk", "ip neigh del 192.168.30.94 dev eth0"), ping("desk", 94), check(2),
    // The state that step 2 leaves does not pass step 3 or 4.
    sh("begin-3"), check(3, {...off("laptop-has-address", "laptop-reaches-all", "printer-reaches-all", "server-reaches-all"), ...on("laptop-has-28", "laptop-has-any")}),
  ],
  "3 the prefix": [
    sh(...UP3), ping("laptop", 65), ping("laptop", 93, "Network is unreachable"), ping("laptop", 94, "Network is unreachable"),
    ping("printer", 66, LOST), ping("server", 66, LOST), ping("desk", 66), ping("desk", 94),
    ["on laptop ip addr show dev eth0", /inet 192\.168\.30\.66\/28 scope global eth0/],
    cmd("laptop", "ip addr add 192.168.30.66/27 dev eth0"), check(3, {...off("laptop-has-one"), ...on("laptop-has-28", "laptop-has-any", "laptop-has-prefix")}),
    cmd("laptop", "ip addr del 192.168.30.66/28 dev eth0"), check(3, on("laptop-has-any", "laptop-has-prefix")),
    // /24 beside /28 reaches everybody, and is refused.
    cmd("laptop", "ip addr add 192.168.30.66/28 dev eth0", "ip addr add 192.168.30.66/24 dev eth0", "ip addr del 192.168.30.66/27 dev eth0"),
    check(3, {...off("laptop-has-address", "laptop-has-one"), ...on("laptop-has-28", "laptop-has-any")}),
    cmd("laptop", "ip addr flush dev eth0", "ip addr add 192.168.30.66/27 dev eth0"),
    // A bigger network than the others' reaches everybody, and is refused.
    cmd("laptop", "ip addr del 192.168.30.66/27 dev eth0", "ip addr add 192.168.30.66/24 dev eth0"), check(3, {...off("laptop-has-address"), ...on("laptop-has-any")}),
    cmd("laptop", "ip addr del 192.168.30.66/24 dev eth0"), check(3, off("laptop-has-address", "laptop-has-one", ...each("reaches-all"))),
  ],
  "4 the spare cable": [
    sh(...UP4), ["on switch-2 bridge link", /eth0@[^\n]* master meeting [^]*eth1@[^\n]* master meeting [^]*eth2@[^\n]* master meeting /],
    ping("desk", 90, "Destination Host Unreachable"),
    check(4, off("cable-1-in-office", "cable-2-in-office", "screen-reaches-all")),
    // One cable is enough to reach the screen, and not enough for the step.
    cmd("switch-1", "ip link set eth4 master office"), ping("desk", 90), check(4, off("cable-2-in-office")),
    cmd("switch-1", "ip link set eth5 master office"),
    [`on desk "ip neigh flush dev eth0; ping -c 1 -W 1 192.168.30.90"; on laptop "timeout 2 tcpdump -n -c 20 arp 2>/dev/null | wc -l"`, /\n(1\d|20)$/],
    check(4, {...Object.fromEntries([...each("reaches-all"), "screen-reaches-all"].map(name => [name, null]))}),
    // The other end off ends the loop, and is refused.
    cmd("switch-2", "ip link set eth1 down"), check(4, {...off("cable-2-in-meeting"), ...Object.fromEntries([...each("reaches-all"), "screen-reaches-all"].map(name => [name, null]))}),
    cmd("switch-2", "ip link set eth1 up"),
    cmd("switch-1", "ip link set office type bridge stp_state 1"), ["sleep 10"], check(4, on("office-closes-a-cable", "office-has-stp")),
    ["on switch-1 bridge link", /eth5@[^\n]* state blocking /],
  ],
  "4 the other switch": [
    // STP on switch-2 alone does it too, and with it on both one cable is closed as well.
    sh(...UP4), cmd("switch-2", "ip link set meeting type bridge stp_state 1"), cmd("switch-1", "ip link set eth4 master office", "ip link set eth5 master office"),
    ["sleep 10"], check(4, on("meeting-closes-a-cable", "meeting-has-stp")),
    cmd("switch-1", "ip link set office type bridge stp_state 1"), ["sleep 10"], check(4, {...on("office-has-stp", "meeting-has-stp"), "office-closes-a-cable": null, "meeting-closes-a-cable": null}),
    // The cable in use breaks: the other one takes over within the 15 seconds that the page says.
    [`p=$(for s in "switch-1 eth4 eth0" "switch-1 eth5 eth1"; do set -- $s; on $1 bridge link show dev $2 | grep -q forwarding && on switch-2 bridge link show dev $3 | grep -q forwarding && echo $2; done); echo "in use: $p"; on switch-1 ip link set $p down; echo $p > /tmp/p`, /in use: eth[45]$/m],
    ["sleep 15"], ping("desk", 90), ["on switch-1 ip link set $(cat /tmp/p) up; sleep 15"], check(4, {...on("office-has-stp", "meeting-has-stp"), "office-closes-a-cable": null, "meeting-closes-a-cable": null}),
    // The state that step 4 leaves does not pass step 5.
    sh("begin-5"), check(5, off("port-has-note", "stranger-is-cut-off")),
  ],
  // Check right after STP was turned on, in the middle of the flood: four fresh loops.
  "4 at once": [
    sh(...UP4), cmd("switch-1", "ip link set eth4 master office"),
    ...[1, 2, 3, 4].flatMap(() => [
      cmd("switch-1", "ip link set office type bridge stp_state 0", "ip link set eth5 nomaster", "ip link set eth5 master office"), cmd("switch-2", "ip link set meeting type bridge stp_state 0", "ip link set eth1 nomaster", "ip link set eth1 master meeting"),
      ["on desk ping -c 1 -W 1 192.168.30.77 >/dev/null; on switch-1 ip link set office type bridge stp_state 1; on switch-2 ip link set meeting type bridge stp_state 1"],
      check(4, {...on("office-has-stp", "meeting-has-stp"), "office-closes-a-cable": null, "meeting-closes-a-cable": null}),
    ]),
  ],
  "5 the stranger": [
    sh(...UP5), ["on desk timeout 20 tcpdump -n -c 3 arp", new RegExp(`Reply 192\\.168\\.30\\.94 is-at ${MAC}`)],
    ["on desk timeout 20 tcpdump -n -c 6 arp 2>/dev/null | grep -o 'is-at [^,]*' | sort -u", new RegExp(`^is-at ${MAC}\\nis-at ${MAC}$`)],
    [`m=$(on stranger cat /sys/class/net/eth0/address); s=$(on server cat /sys/class/net/eth0/address); on switch-1 bridge fdb show dynamic | sed "s/$m/STRANGER/;s/$s/SERVER/"; echo; on switch-2 bridge fdb show dynamic | sed "s/$m/STRANGER/;s/$s/SERVER/"`, /^(?=[^]*STRANGER dev eth[45] master office)(?=[^]*SERVER dev eth3 master office)[^]*\n\n[^]*STRANGER dev eth3 master meeting/],
    [`on screen ping -c 1 192.168.30.94 >/dev/null; on screen ip neigh | grep -c "$(on stranger cat /sys/class/net/eth0/address)"`, /^1$/],
    // The port's name in place of a note, then a note on a port that still works, then all of it.
    cmd("switch-2", "ip link set eth3 down", "ip link set eth3 name stranger"), check(5, {...off("port-has-note"), ...on("port-has-new-name")}),
    cmd("switch-2", "ip link set stranger name eth3"), check(5, off("port-has-note")),
    cmd("switch-2", "ip link set eth3 alias stranger", "ip link set eth3 up"), ["sleep 6"], check(5, off("stranger-is-cut-off")),
    cmd("switch-2", "ip link set eth3 down"), check(5), ["on switch-2 ip link show dev eth3", /alias stranger/],
  ],
  "5 other ways": [
    sh(...UP5), cmd("switch-2", "ip link set eth3 nomaster", "ip link property add dev eth3 altname stranger"), check(5), ["on switch-2 ip link show dev eth3", /altname stranger/],
    // The server's own port, and both cables, are not the way.
    cmd("switch-2", "ip link set eth3 master meeting"), cmd("switch-1", "ip link set eth3 down"), ["sleep 6"],
    check(5, off("server-port-in-office", "stranger-is-cut-off", "server-reaches-all")),
    cmd("switch-1", "ip link set eth3 up", "ip link set eth4 down", "ip link set eth5 down"), ["sleep 6"],
    check(5, off("cable-1-in-office", "cable-2-in-office", "screen-reaches-all")),
  ],
  // The learner goes straight on: a check of step 4 first, and an entry with the server's right address, typed in step 2.
  "4 to 5": [
    sh(...UP4, "done-4"),
    [`on desk ip neigh replace 192.168.30.94 lladdr $(on server cat /sys/class/net/eth0/address) dev eth0 nud permanent`],
    check(4, {...on("office-has-stp", "meeting-has-stp"), "office-closes-a-cable": null, "meeting-closes-a-cable": null}),
    sh("begin-5"),
    [`on screen ping -c 1 192.168.30.94 >/dev/null; on screen ip neigh show 192.168.30.94 | grep -c "$(on stranger cat /sys/class/net/eth0/address)"`, /^1$/],
    ["on desk timeout 20 tcpdump -n -c 6 arp 2>/dev/null | grep -o 'is-at [^,]*' | sort -u", new RegExp(`^is-at ${MAC}\\nis-at ${MAC}$`)],
    // A cable's port with the name stranger is not the stranger's port.
    cmd("switch-2", "ip link set eth1 down", "ip link set eth1 name stranger"), check(5, off("cable-2-in-meeting", "port-has-note", "stranger-is-cut-off")),
  ],
  // The page builds the start of a step anew after a reload or Reset network. 5 is the longest.
  "rebuild": [[`lab-up small-office ${UP5.join(" ")}`, `LAB-UP small-office ${UP5.join(" ")}`], check(5, off("port-has-note", "stranger-is-cut-off"))],
};
