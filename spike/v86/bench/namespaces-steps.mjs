// The commands that chapter 22 (docs/chapters/namespaces.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" runs the commands of the example and of Try it on the network to fix: afterwards the network must still be
// broken (issue #20).
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const all = (names, result = true) => Object.fromEntries(names.map(n => [n, result]));
const but = (state, ...names) => ({...state, ...Object.fromEntries(names.map(n => [n, !state[n]]))});   // the same, with these the other way round
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/;
// Every command of this chapter runs on box. quiet is one that prints nothing.
const box = (command, want, stop) => [`on box '${command}'`, want, stop];
const quiet = (...commands) => commands.map(c => box(c, NONE));
const inside = (name, command, want) => box(`ip netns exec ${name} ${command}`, want);
const everywhere = commands => [[`(${commands.map(c => `on box 'timeout -s INT 4 ${c}'`).join("; ")}) >/dev/null 2>&1; echo tried`, "tried"]];
const reply = address => `64 bytes from ${address}: icmp_seq=1 ttl=64 time=`;
const NO_WAY = /^ping: connect: Network is unreachable$/, NOBODY = "Destination Host Unreachable";
// Lines of a command's output, whole and in order: HW is a hardware address, and N a number that changes.
const lines = (...l) => new RegExp("^" + l.map(x => esc(x).replace(/HW/g, "[0-9a-f:]{17}").replace(/NUM/g, "\\d+")).join(" *\\n") + "$");
const LO_OFF = ["1: lo: <LOOPBACK> mtu 65536 qdisc noop state DOWN group default qlen 1000", "    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00"];
const mode = l => l.replace(" group default", " mode DEFAULT group default");
const LO_ON = ["1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000", LO_OFF[1]];
const ETH0 = ["2: eth0@ifNUM: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP mode DEFAULT group default qlen 1000", "    link/ether HW brd ff:ff:ff:ff:ff:ff link-netnsid 0"];
const RED = ["10: red@if11: <BROADCAST,MULTICAST> mtu 1500 qdisc noop state DOWN mode DEFAULT group default qlen 1000", "    link/ether HW brd ff:ff:ff:ff:ff:ff link-netns web"];
const BLUE = ["11: blue@if10: <BROADCAST,MULTICAST> mtu 1500 qdisc noop state DOWN mode DEFAULT group default qlen 1000", "    link/ether HW brd ff:ff:ff:ff:ff:ff link-netnsid 0"];
const port = (n, name, sw, state = "forwarding", flags = "BROADCAST,MULTICAST,UP,LOWER_UP") => `${n}: ${name}@if2: <${flags}> mtu 1500 master ${sw} state ${state} priority 32 cost 2`;

const OLD1 = {"shop-gets-its-page": false, ...all(["library-gets-its-page", "box-reaches-itself", "programs-are-there"]), "shop-loopback-on": false}, OK1 = all(Object.keys(OLD1));
const OLD2 = {"shop-reaches-store": false, "store-has-its-address": false, "guests-has-no-cable": false, ...all(["hosts-are-there", "shop-has-its-address"]), "end-is-in-store": false, "store-address-has-no-24": false, "store-end-is-off": true};
const OK2 = but(OLD2, "shop-reaches-store", "store-has-its-address", "guests-has-no-cable", "end-is-in-store", "store-end-is-off");
const MOVED = but(OLD2, "guests-has-no-cable", "end-is-in-store");
const OLD3 = {"laptop-reaches-printer": true, "laptop-reaches-camera": false, ...all(["hosts-are-as-before", "switch-is-on", "other-ports-on-home"]), "camera-port-on-home": false, "camera-port-is-on": false};
const OK3 = all(Object.keys(OLD3));
const OLD4 = {"all-hosts-reply": false, "file-is-right": false, "file-has-its-mistake": true}, OK4 = all(["all-hosts-reply", "file-is-right"]), MENDED = {"all-hosts-reply": false, "file-is-right": true, "file-has-its-mistake": false};
const REBUILD = quiet("sh /lab/down.sh", "sh /lab/up.sh");
const each = h => ["is-there", "has-an-end", "is-plugged-in", "has-its-address", "reaches-itself", `reaches-${h === "studio" ? "office" : "studio"}`].map(c => `${h}-${c}`);
const NEED = ["switch-is-there", ...each("studio"), ...each("office")], OK5 = all(NEED);
const HOST = (n, a) => [`ip netns add ${n}`, `ip link add v-${n} type veth peer name eth0 netns ${n}`, `ip link set v-${n} master home`, `ip link set v-${n} up`, `ip -n ${n} addr add ${a}/24 dev eth0`, `ip -n ${n} link set eth0 up`, `ip -n ${n} link set lo up`];
const STUDIO = HOST("studio", "192.168.7.10"), OFFICE = HOST("office", "192.168.7.20"), HOME = ["ip link add home type bridge", "ip link set home up"];

const SHORT = (n, a) => [`ip netns add ${n}`, `ip -n ${n} link set lo up`, `ip link add v-${n} type veth peer name eth0 netns ${n}`, `ip link set v-${n} master home up`, `ip -n ${n} addr add ${a}/24 dev eth0`, `ip -n ${n} link set eth0 up`];

export const sections = {
  "22.1": [
    up("ns-new"), box("ip netns", /^web$/), inside("web", "ip addr", lines(...LO_OFF)), box("ip addr", /inet 127\.0\.0\.1\/8[^]*inet 10\.0\.1\.10\/24/),
    inside("web", "ip route", NONE), inside("web", "ping -c 1 127.0.0.1", NO_WAY), box("ping -c 1 127.0.0.1", reply("127.0.0.1")), inside("web", "hostname", /^box$/),
    // Files are the same in the namespace as outside.
    inside("web", "cat /etc/hosts", "10.0.1.10 box"),
    ...quiet("ip netns add db"), box("ip netns", /^db\nweb$/), box("ip netns add db", /^Cannot create namespace file "\/run\/netns\/db": File exists$/), ...quiet("ip netns del db"), box("ip netns", /^web$/),
    box("ip netns exec db ip addr", /^Cannot open network namespace "db": No such file or directory$/), inside("web", "ip addr", lines(...LO_OFF)),
  ],
  "22.1-fix": [
    up("ns-two-pages", "shop-loopback-off"), checks(OLD1), inside("shop", "wget -qO - 127.0.0.1", /^wget: can.t connect to remote host \(127\.0\.0\.1\): Network is unreachable$/), inside("library", "wget -qO - 127.0.0.1", /^Closed on Mondays\.$/),
    inside("shop", "ip link", lines(...LO_OFF.map(mode))), inside("library", "ip link", lines(...LO_ON)),
    ...everywhere(["ip netns exec web ip addr", "ip netns", "ip netns exec web ping -c 1 127.0.0.1", "ip netns add db", "ip netns del db"]), checks(OLD1),
    ...quiet("ip netns exec shop ip link set lo up"), checks(OK1), inside("shop", "wget -qO - 127.0.0.1", /^Open from 8 to 6\.$/), inside("library", "wget -qO - 127.0.0.1", /^Closed on Mondays\.$/),
  ],
  "22.1-more": [
    up("ns-two-pages"), checks(OK1), up("ns-two-pages", "shop-loopback-off"),
    // On box, in the other namespace, and an address without the interface on.
    ...quiet("ip link set lo up", "ip netns exec library ip link set lo up"), checks(OLD1), ...quiet("ip netns exec shop ip addr add 127.0.0.1/8 dev lo"), checks(OLD1), ...quiet("ip -n shop link set dev lo up"), checks(OK1),
    ...quiet("ip netns exec library ip link set lo down"), checks(but(OK1, "library-gets-its-page")), ...quiet("ip netns exec library ip link set lo up", "ip link set lo down"), checks(but(OK1, "box-reaches-itself")), ...quiet("ip link set lo up"), checks(OK1),
    ...quiet("ip netns del shop"), checks(but(OLD1, "programs-are-there")), ...quiet("ip netns add shop", "ip -n shop link set lo up"), checks(but(OK1, "shop-gets-its-page", "programs-are-there")),
    up("ns-two-pages", "shop-loopback-off"), ...quiet("pkill httpd"), checks(but(OLD1, "library-gets-its-page", "programs-are-there")),
  ],
  "22.2": [
    up("ns-cable"), box("ip link", lines(...LO_ON, ...ETH0, ...RED)), inside("web", "ip link", lines(...LO_OFF.map(mode), ...BLUE)), box("ip netns", /^web \(id: \d\)$/),
    ...quiet("ip addr add 10.0.5.1/24 dev red", "ip link set red up"), box("ip link show dev red", /^10: red@if11: <NO-CARRIER,BROADCAST,MULTICAST,UP> .* state LOWERLAYERDOWN /),
    ...quiet("ip netns exec web ip addr add 10.0.5.2/24 dev blue", "ip netns exec web ip link set blue up"), box("ping -c 1 10.0.5.2", reply("10.0.5.2")), box("ip link", /red@if11: <BROADCAST,MULTICAST,UP,LOWER_UP>/),
    // A pair with both ends on box shows names, and an end that moves loses its address and is off.
    ...quiet("ip link add green type veth peer name yellow"), box("ip link", /yellow@green: <BROADCAST,MULTICAST,M-DOWN>[^]*green@yellow: <BROADCAST,MULTICAST,M-DOWN>/),
    ...quiet("ip addr add 10.0.6.1/24 dev green", "ip link set green up", "ip link set green netns web"), inside("web", "ip addr show dev green", /^\d+: green@if\d+: <BROADCAST,MULTICAST> .* state DOWN [^\n]*\n[^\n]*$/), box("ip link show dev green", /^Device "green" does not exist\.$/),
    ...quiet("ip link del red"), box("ip link show dev red", /does not exist/), inside("web", "ip link show dev blue", /does not exist/),
  ],
  "22.2-fix": [
    up("ns-wrong-end", "end-in-guests"), checks(OLD2), inside("shop", "ping -c 1 10.7.2.20", NOBODY), inside("shop", "ip link", /10: to-store@if11: <NO-CARRIER,BROADCAST,MULTICAST,UP>/), inside("store", "ip link", lines(...LO_ON)), inside("guests", "ip link", /11: to-shop@if10: <BROADCAST,MULTICAST> /), box("ip link", lines(...LO_ON)),
    ...everywhere(["ip link", "ip netns exec web ip link", "ip addr add 10.0.5.1/24 dev red", "ip link set red up", "ip netns exec web ip addr add 10.0.5.2/24 dev blue", "ip netns exec web ip link set blue up", "ping -c 1 10.0.5.2", "ip link add green type veth peer name yellow", "ip link"]), checks(OLD2),
    ...quiet("ip netns exec guests ip link set to-shop netns store"), checks(MOVED), ...quiet("ip netns exec store ip addr add 10.7.2.20/24 dev to-shop"), checks(but(OK2, "shop-reaches-store", "store-end-is-off")), ...quiet("ip netns exec store ip link set to-shop up"), checks(OK2), inside("shop", "ping -c 1 10.7.2.20", reply("10.7.2.20")),
  ],
  "22.2-more": [
    up("ns-wrong-end"), checks(OK2), up("ns-wrong-end", "end-in-guests"),
    // From box, the end is not there to be moved.
    box("ip link set to-shop netns store", /^Cannot find device "to-shop"$/),
    // The end put to work where it is, in guests: the address replies, and it is still the wrong place.
    ...quiet("ip -n guests addr add 10.7.2.20/24 dev to-shop", "ip -n guests link set to-shop up"), checks(but(OLD2, "shop-reaches-store")), ...quiet("ip -n guests link set to-shop netns store"), checks(MOVED),
    ...quiet("ip -n store addr add 10.7.2.20 dev to-shop", "ip -n store link set to-shop up"), checks(but(MOVED, "store-address-has-no-24", "store-end-is-off")), ...quiet("ip -n store addr add 10.7.2.20/24 dev to-shop"), checks(but(OK2, "store-address-has-no-24")),
    // A new cable in place of the old one, with names of its own.
    up("ns-wrong-end", "end-in-guests"), ...quiet("ip -n guests link del to-shop"), checks(but(OLD2, "guests-has-no-cable", "shop-has-its-address")), ...quiet("ip link add one type veth peer name two", "ip link set one netns shop", "ip link set two netns store", "ip -n shop addr add 10.7.2.10/24 dev one", "ip -n shop link set one up", "ip -n store addr add 10.7.2.20/24 dev two", "ip -n store link set two up"), checks(OK2),
    // The end left on box: a namespace has the number of a program in it as well.
    up("ns-wrong-end", "end-in-guests"), ...quiet("ip netns exec guests ip link set to-shop netns 1"), checks(but(OLD2, "guests-has-no-cable")), ...quiet("ip link set to-shop netns store"), checks(MOVED),
    ...quiet("ip -n store addr add 10.7.2.20/24 dev lo"), checks(MOVED), ...quiet("ip netns del guests"), checks(but(MOVED, "hosts-are-there")),
    up("ns-wrong-end", "end-in-guests"), ...quiet("ip -n shop link set to-store netns store"), checks(but(OLD2, "shop-has-its-address", "end-is-in-store")),
  ],
  "22.3": [
    up("ns-switch"), box("ping -c 1 10.0.3.10", NO_WAY), box("ip route", NONE), inside("mail", "ping -c 1 10.0.3.10", reply("10.0.3.10")), box("ip addr", /^1: lo:[^]*sw: [^]*v-web@if2: [^]*v-mail@if2: /),
    box("bridge link", lines(port("NUM", "v-web", "sw"), port("NUM", "v-mail", "sw"))),
    ...quiet("ip addr add 10.0.3.1/24 dev sw"), box("ping -c 1 10.0.3.10", reply("10.0.3.10")), box("ip route", /^10\.0\.3\.0\/24 dev sw proto kernel scope link src 10\.0\.3\.1/), inside("web", "ping -c 1 10.0.3.1", reply("10.0.3.1")),
    ...quiet("ip link set sw down"), box("bridge link", lines(port("NUM", "v-web", "sw", "disabled"), port("NUM", "v-mail", "sw", "disabled"))), inside("mail", "ping -c 1 -W 2 10.0.3.10", "0 received"), ...quiet("ip link set sw up"), inside("mail", "ping -c 1 10.0.3.10", reply("10.0.3.10")),
    // The end in a namespace off, and then a port off: the line that the text quotes.
    ...quiet("ip -n web link set eth0 down"), box("bridge link show dev v-web", /^4: v-web@if2: <NO-CARRIER,BROADCAST,MULTICAST,UP> .* state disabled /), ...quiet("ip -n web link set eth0 up", "ip link set v-web down"), box("bridge link show dev v-web", /^4: v-web@if2: <BROADCAST,MULTICAST> mtu 1500 master sw state disabled priority 32 cost 2$/),
    // What the text says about a new switch and a new port: both are off.
    ...quiet("ip link add sw2 type bridge"), box("ip link show dev sw2", /^\d+: sw2: <BROADCAST,MULTICAST> .* state DOWN /), ...quiet("ip link add x type veth peer name y", "ip link set x master sw2"), box("bridge link show dev x", /x@y: <BROADCAST,MULTICAST,M-DOWN> .* master sw2 state disabled/),
  ],
  "22.3-fix": [
    up("ns-not-plugged-in", "camera-not-plugged-in"), checks(OLD3), inside("laptop", "ping -c 1 10.7.3.20", reply("10.7.3.20")), inside("laptop", "ping -c 1 10.7.3.30", NOBODY), box("bridge link", lines(port("NUM", "v-laptop", "home"), port("NUM", "v-printer", "home"))), box("ip link show dev v-camera", /v-camera@if2: <BROADCAST,MULTICAST> .* state DOWN /),
    ...everywhere(["ping -c 1 10.0.3.10", "ip addr add 10.0.3.1/24 dev sw", "bridge link", "ip link set sw down", "ip netns exec mail ping -c 1 10.0.3.10", "ip link set sw up"]), checks(OLD3),
    ...quiet("ip link set v-camera master home"), checks(but(OLD3, "camera-port-on-home")), box("bridge link", /v-camera@if2: <BROADCAST,MULTICAST> mtu 1500 master home state disabled/), ...quiet("ip link set v-camera up"), checks(OK3), inside("laptop", "ping -c 1 10.7.3.30", reply("10.7.3.30")),
  ],
  "22.3-more": [
    up("ns-not-plugged-in"), checks(OK3), up("ns-not-plugged-in", "camera-not-plugged-in"),
    ...quiet("ip link set v-camera up"), checks(but(OLD3, "camera-port-is-on")), ...quiet("ip addr add 10.7.3.1/24 dev v-camera"), checks(but(OLD3, "camera-port-is-on")), ...quiet("ip link set v-camera master home"), checks(OK3),
    ...quiet("ip link set v-printer nomaster"), checks(but(OK3, "laptop-reaches-printer", "other-ports-on-home")), ...quiet("ip link set v-printer master home", "ip link set home down"), checks(but(OK3, "laptop-reaches-printer", "laptop-reaches-camera", "switch-is-on")),
    up("ns-not-plugged-in", "camera-not-plugged-in"), ...quiet("ip link set v-camera master home up"), checks(OK3), ...quiet("ip netns exec camera ip link set eth0 down"), checks(but(OK3, "laptop-reaches-camera", "hosts-are-as-before")),
    // A switch of its own for the camera, and a cable that is gone.
    up("ns-not-plugged-in", "camera-not-plugged-in"), ...quiet("ip link add sw type bridge", "ip link set sw up", "ip link set v-camera master sw up"), checks(but(OLD3, "camera-port-is-on")), ...quiet("ip link del v-camera"), checks(but(OLD3, "hosts-are-as-before")),
  ],
  "22.4": [
    up("ns-script"), box("ip link", new RegExp("^1: lo: [^\\n]*\\n[^\\n]*\\n\\d+: br-net1: <BROADCAST,MULTICAST,UP,LOWER_UP> [^\\n]*\\n[^\\n]*\\n\\d+: v-pc-a-0@if2: [^\\n]* master br-net1 state UP [^\\n]*\\n[^\\n]* link-netns pc-a\\n\\d+: v-pc-b-0@if2: [^\\n]* master br-net1 state UP [^\\n]*\\n[^\\n]* link-netns pc-b$")),
    // The lines of the file are those of the real one, in their order, but for its notes.
    ["on box cat /lab/up.sh | grep -v '#' > /tmp/a; grep '^ip ' /root/scn/first-ping/up.sh | diff - /tmp/a && echo same", /^same$/],
    ["on box cat /lab/down.sh > /tmp/a; grep '^ip ' /root/scn/first-ping/down.sh | sed 's# 2>/dev/null##' | diff - /tmp/a && echo same", /^same$/],
    inside("pc-a", "ping -c 1 10.0.1.20", reply("10.0.1.20")), box("cat -n /lab/up.sh", /^ +1\s# The network net1[^]*\n +17\sip -n pc-b link set eth0 up$/), inside("pc-a", "ip link", /2: eth0@if\d+: <BROADCAST,MULTICAST,UP,LOWER_UP>/), box("ip -n pc-a link", /2: eth0@if\d+: /),
    box("sh /lab/up.sh", /RTNETLINK answers: File exists\n/), ...quiet("sh /lab/down.sh"), box("ip link", lines(...LO_ON)), box("ip netns", NONE), ...quiet("sh /lab/up.sh"), inside("pc-a", "ping -c 1 10.0.1.20", reply("10.0.1.20")),
  ],
  "22.4-fix": [
    up("ns-wrong-line", "one-wrong-line"), checks(OLD4), inside("server", "ping -c 1 10.7.4.20", reply("10.7.4.20")), inside("server", "ping -c 1 10.7.4.30", NOBODY), box("ip -n till-2 link", /2: eth0@if\d+: <BROADCAST,MULTICAST> .* state DOWN /), box("cat -n /lab/up.sh", / 24\sip -n till-1 link set eth0 up$/),
    ...everywhere(["ip link", "cat -n /lab/up.sh", "ip netns exec pc-a ip link", "sh /lab/down.sh", "sh /lab/up.sh"]), checks(OLD4),
    ...quiet("sed -i 24s/till-1/till-2/ /lab/up.sh"), checks(MENDED), ...REBUILD, checks({...OK4, "file-has-its-mistake": false}), inside("server", "ping -c 1 10.7.4.30", reply("10.7.4.30")),
  ],
  "22.4-more": [
    up("ns-wrong-line"), checks(OK4), up("ns-wrong-line", "one-wrong-line"),
    // Mended by hand, and not in the file. Then another line changed, and all lines changed.
    ...quiet("ip -n till-2 link set eth0 up"), checks(but(OLD4, "all-hosts-reply")), ...REBUILD, checks(OLD4), ...quiet("sed -i 20s/till-2/till-1/ /lab/up.sh"), checks(but(OLD4, "file-has-its-mistake")),
    up("ns-wrong-line", "one-wrong-line"), ...quiet("sed -i s/till-1/till-2/ /lab/up.sh"), checks(but(OLD4, "file-has-its-mistake")),
    up("ns-wrong-line", "one-wrong-line"), box("echo ip -n till-2 link set eth0 up >> /lab/up.sh", NONE), checks(MENDED), ...quiet("sh /lab/down.sh"), checks(MENDED), ...quiet("sh /lab/up.sh"), checks({...OK4, "file-has-its-mistake": false}),
  ],
  "task": [
    up("ns-task", "nothing-built"), checks(all(NEED, false)), box("ip link", lines(...LO_ON)), box("ip netns", NONE), ...quiet(...HOME, ...STUDIO), checks({...all(NEED, false), "switch-is-there": true, ...all(each("studio")), "studio-reaches-office": false}), ...quiet(...OFFICE), checks({...OK5, ...all(["switch-is-on", "ports-are-on", "studio-end-is-on", "office-end-is-on"]), "studio-address-has-no-24": false}),
    inside("studio", "ping -c 1 192.168.7.20", reply("192.168.7.20")),
    // Part 2: a program keeps its namespace, and ip netns pids finds it.
    box("ip netns pids studio", NONE), box("ip netns exec studio sleep 600 &", NONE), box("ip netns pids studio", /^\d+$/), box("pgrep -a sleep", /^\d+ sleep 600$/), ...quiet("ip netns del studio"), box("ip netns", /^office/), box("ip link show dev v-studio", /state UP /), ...quiet("pkill sleep"), box("sleep 1; ip link show dev v-studio", /does not exist/),
  ],
  "task-more": [
    // In another order, with names of its own for the ends, and with the ends moved in.
    up("ns-task", "nothing-built"), ...quiet("ip netns add office", "ip netns add studio", "ip link add p1 type veth peer name in1", "ip link add p2 type veth peer name in2", "ip link set in1 netns studio", "ip link set in2 netns office"), checks({"studio-has-an-end": true, "studio-is-plugged-in": false, "switch-is-there": false}),
    ...quiet("ip -n studio addr add 192.168.7.10 dev in1"), checks({"studio-has-its-address": false, "studio-address-has-no-24": true, "studio-end-is-on": false}), ...quiet("ip -n studio addr add 192.168.7.10/24 dev in1", "ip -n studio link set in1 up", "ip -n office addr add 192.168.7.20/24 dev in2", "ip -n office link set in2 up", "ip link add home type bridge", "ip link set p1 master home", "ip link set p2 master home"),
    checks({"studio-is-plugged-in": true, "office-is-plugged-in": true, "switch-is-on": false, "ports-are-on": false, "studio-end-is-on": true, "studio-reaches-itself": false, "studio-reaches-office": false}), ...quiet("ip link set home up", "ip link set p1 up", "ip link set p2 up"), checks({"switch-is-on": true, "ports-are-on": true, "studio-reaches-office": true, "office-reaches-studio": true, "studio-reaches-itself": false}),
    ...quiet("ip -n studio link set lo up", "ip -n office link set lo up"), checks(OK5),
    // One cable between the two, without a switch.
    up("ns-task", "nothing-built"), ...quiet("ip netns add studio", "ip netns add office", "ip link add eth0 netns studio type veth peer name eth0 netns office", "ip -n studio addr add 192.168.7.10/24 dev eth0", "ip -n office addr add 192.168.7.20/24 dev eth0", "ip -n studio link set eth0 up", "ip -n office link set eth0 up", "ip -n studio link set lo up", "ip -n office link set lo up"),
    checks(but(OK5, "switch-is-there", "studio-is-plugged-in", "office-is-plugged-in")),
    // The two addresses the wrong way round.
    up("ns-task", "nothing-built"), ...quiet(...HOME, ...HOST("studio", "192.168.7.20"), ...HOST("office", "192.168.7.10")), checks({"studio-has-its-address": false, "office-has-its-address": false, "studio-is-plugged-in": true}),
  ],
  // The answer as it stands, with a check after each command. Only the last one is enough.
  "task-answer": [
    up("ns-task", "nothing-built"), ...["ip link add home type bridge", "ip link set home up", ...SHORT("studio", "192.168.7.10"), ...SHORT("office", "192.168.7.20")].flatMap((c, i, l) => [box(c, NONE), [`LAB_TIMEOUT_SCALE=1 lab-check ${NEED.join(" ")}`, i === l.length - 1 ? /^(?!.*=fail)LAB-CHECK / : /=fail/]]),
  ],
  "task-long": [
    up("ns-task", "nothing-built"), ...quiet(...HOME, ...[...STUDIO, ...OFFICE].map(c => c.replace(/^ip -n (\w+) /, "ip netns exec $1 ip "))), checks(OK5),
    // An address on the loopback in place of the cable's end.
    ...quiet("ip -n studio addr del 192.168.7.10/24 dev eth0", "ip -n studio addr add 192.168.7.10/24 dev lo"), checks({"studio-has-its-address": false, "studio-end-is-on": false}),
  ],
  // What the learner made is gone with the next network, also while programs run in it.
  "gone": [
    ...[1, 2, 3, 4].flatMap(() => [up("ns-task", "nothing-built"), box("ip netns", NONE), box("ip link", lines(...LO_ON)),
      ["for i in 1 2 3 4 5 6 7 8 9 10 11 12; do on box ip netns add x$i; done; on box 'ip link add home type bridge; ip link add one type veth peer name two netns x1; ip netns exec x1 sleep 600 & ip netns exec x2 sh -c \"sleep 700 &\"'; on box 'ip netns | wc -l'; ls /sys/class/net; ls /run/netns", /^12\nbr-cable +lo\nbox$/]]),
    // Four times twelve namespaces, and the kernel has room for no more than those of one time: the others are gone.
    up("first-ping"), ["sleep 1; ls /sys/class/net; ls /run/netns; pgrep sleep; set -- $(grep ^net_namespace /proc/slabinfo); [ $3 -le 30 ] && echo gone", /^br-net1 +lo +v-pc-a-0 +v-pc-b-0\npc-a +pc-b\ngone$/], ["free | sed -n 2p", /^Mem: /],
  ],
};
