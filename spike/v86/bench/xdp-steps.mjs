// The commands that chapter 31 (docs/chapters/xdp.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the network must still be broken (issue #20).
export const tools = "bpf-tools";            // the guest gets bpftool and the programs of guest/bpf/, as on the pages
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const but = (state, ...names) => ({...state, ...Object.fromEntries(names.map(n => [n, !state[n]]))});   // the same, with these the other way round
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 4 ${c}'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const NONE = /^$/, on = (host, command, want, stop) => [`on ${host} '${command}'`, want, ...(stop ? [stop] : [])];
const n = value => value instanceof RegExp ? value.source : String(value);
// The map as bpftool prints it, with these entries in any order.
const entry = (address, dropped) => `\\{\\s+"key": \\{\\s+"address": \\[${address.split(".").join(",")}\\s+\\]\\s+\\},\\s+"value": \\{\\s+"dropped": ${n(dropped)}\\s+\\}\\s+\\}`;
const map = (...entries) => new RegExp(`^\\[(?:${entries.map(e => `(?=[^]*${e})`).join("")})${Array(entries.length).fill(`\\{\\s+"key": \\{[^{}]*\\},\\s+"value": \\{[^{}]*\\}\\s+\\}`).join(",")}\\n\\]$`);
const EMPTY = /^\[\]$/, DUMP = "bpftool map dump name blocked", four = address => address.split(".").join(" ");
const UPDATE = address => `bpftool map update name blocked key ${four(address)} value 0 0 0 0`, DELETE = address => `bpftool map delete name blocked key ${four(address)}`;
const load = (dev, file, hook = "xdp") => `ip link set dev ${dev} ${hook} obj /srv/${file}.o sec xdp`, off = (dev, hook = "xdp") => `ip link set dev ${dev} ${hook} off`;
const ping = (count, address) => `ping -c ${count} -W 1 ${address}`, got = (sent, received) => `${sent} packets transmitted, ${received} received`;
const LINE = "\\d+: DEV@if\\d+: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 HOOKqdisc noqueue state UP mode DEFAULT group default qlen 1000 *\\n\\s+link/ether \\S+ brd ff:ff:ff:ff:ff:ff link-netnsid 0";
const link = (dev, name, hook = "xdp") => LINE.replace("DEV", dev).replace("HOOK", name ? hook + " " : "") + (name ? `\\n\\s+prog/xdp id \\d+ name ${name} tag [0-9a-f]{16}` : "");
const only = text => new RegExp(`^${text}\\s*$`);
const LO = "1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000 *\\n\\s+link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00\\s*\\n";
const request = (from, to) => `[\\d:.]{15} IP ${from.replaceAll(".", "\\.")} > ${to.replaceAll(".", "\\.")}: ICMP echo request, id \\d+, seq \\d+, length 64\\n`;
const HEARD = "tcpdump: verbose output suppressed, use -v\\[v\\]... for full protocol decode\\nlistening on eth0, link-type EN10MB \\(Ethernet\\), snapshot length 262144 bytes\\n";
const heard = (packets, count) => new RegExp(`^${HEARD}(?:${packets}){${count}}${count} packets captured\\n\\d+ packets received by filter\\n0 packets dropped by kernel$`);
// What the pages run before the command of the example. The program goes back when Try it has taken it away.
const BACK = `ip link show dev eth0 | grep -q drop_blocked || { ${off("eth0")}; ${off("eth0", "xdpgeneric")}; sleep 1; ${load("eth0", "blocked")}; }; `;
export const BEFORE = {
  "31-1": `on cafe '${off("eth0")}; ${off("eth0", "xdpgeneric")}; ${load("eth0", "no-icmp")}'`,
  "31-2": `on cafe '${BACK}${UPDATE("10.0.1.66")}'; on guest 'ping -c 3 -i 0.2 -W 1 10.0.1.80' >/dev/null 2>&1`,
  "31-3": `on cafe '${BACK}${UPDATE("10.0.1.11")}'`,
};
const before = lesson => [BEFORE[lesson]];

const OLD1 = {"staff-gets-answers": false, "street-gets-none": false, "street-gets-the-page": true, "nothing-at-the-passer": true, "program-at-the-street": false, "program-at-the-staff": true, "other-at-the-street": false, "other-at-the-staff": false}, OK1 = but(OLD1, "staff-gets-answers", "street-gets-none", "program-at-the-street", "program-at-the-staff");
const OLD2 = {"noisy-gets-none": false, "customer-gets-answers": true, "only-noisy-in-the-map": false, "noisy-in-the-map": false, "old-entry-in-the-map": true, "program-at-eth0": true, "other-at-eth0": false, "noise-goes-on": true}, OK2 = but(OLD2, "noisy-gets-none", "only-noisy-in-the-map", "noisy-in-the-map", "old-entry-in-the-map");
const OLD3 = {"customer-gets-answers": false, "noisy-gets-none": true, "noisy-as-before": true, "other-at-eth0": false, "customer-in-the-map": true, "program-at-eth0": true}, OK3 = but(OLD3, "customer-gets-answers", "customer-in-the-map");
const OLD4 = {"tcpdump-sees-none": false, "desk-gets-answers": true, "ann-gets-answers": true, "cleo-gets-answers": true, "program-at-eth0": false, "program-at-eth1": false, "other-at-eth0": false, "other-at-eth1": false, "ben-in-the-map": false, "ben-gets-none": false, "flood-goes-on": true};
const LOADED4 = but(OLD4, "program-at-eth1"), OK4 = but(LOADED4, "tcpdump-sees-none", "ben-in-the-map", "ben-gets-none");
const TRY1 = ["ip link show dev eth0", ping(3, "10.0.1.10"), off("eth0"), load("eth0", "no-icmp"), ping(3, "10.0.1.80")];
const TRY2 = [UPDATE("10.0.1.66"), DUMP, ping(2, "10.0.1.80"), DELETE("10.0.1.66")], TRY3 = ["tcpdump -n -c 4 icmp", DUMP, "nft list ruleset", DELETE("10.0.1.11"), UPDATE("10.0.1.11")];
const RULES = (address, packets, verdict) => new RegExp(`^table ip guard \\{\\n\\tchain incoming \\{\\n\\t\\ttype filter hook input priority filter; policy accept;\\n\\t\\tip saddr ${address.replaceAll(".", "\\.")} counter packets ${n(packets)} bytes ${n(packets) === "0" ? 0 : "\\d+"} ${verdict}\\n\\t\\}\\n\\}$`);
const NONE_IN_3 = (host, dev) => [`on ${host} 'timeout -s INT 3 tcpdump -n -i ${dev} -c 1 icmp 2>/dev/null'`, NONE];

export const sections = {
  "31.1": [
    up("xdp-no-pings"), before("31-1"), on("cafe", ping(3, "10.0.1.10"), /^PING 10\.0\.1\.10 \(10\.0\.1\.10\) 56\(84\) bytes of data\.\n\n--- 10\.0\.1\.10 ping statistics ---\n3 packets transmitted, 0 received, 100% packet loss, time \d+ms$/),
    on("cafe", "ip link show dev eth0", only(link("eth0", "no_icmp"))), on("cafe", off("eth0"), NONE), on("cafe", "ip link show dev eth0", only(link("eth0"))), on("cafe", ping(3, "10.0.1.10"), got(3, 3)), on("cafe", load("eth0", "no-icmp"), NONE), on("pc", ping(3, "10.0.1.80"), got(3, 0)),
    on("cafe", load("eth0", "blocked"), "Error: XDP program already attached."), on("cafe", off("eth0"), NONE), on("cafe", off("eth0"), NONE), before("31-1"), on("cafe", ping(3, "10.0.1.10"), got(3, 0)),
    // The answers did come as far as the cafe: the pc has sent them.
    on("pc", "tcpdump -n -c 2 icmp > /run/seen 2>/dev/null & sleep 1", NONE), on("cafe", ping(1, "10.0.1.10"), got(1, 0)), on("pc", "sleep 1; cat /run/seen", /10\.0\.1\.80 > 10\.0\.1\.10: ICMP echo request[^]*10\.0\.1\.10 > 10\.0\.1\.80: ICMP echo reply/),
  ],
  "31.1-ways": [
    // The driver runs the program with xdp, and the kernel itself with xdpgeneric. Both drop before tcpdump.
    up("xdp-no-pings"), on("cafe", "bpftool net show dev eth0", /xdp:\neth0\(\d+\) driver id \d+/), on("pc", ping(4, "10.0.1.80") + " >/dev/null &", NONE), NONE_IN_3("cafe", "eth0"), on("cafe", "ethtool -S eth0", /rx_queue_0_xdp_drops: [1-9]/),
    on("cafe", load("eth0", "no-icmp", "xdpgeneric"), "Error: Native and generic XDP can"), on("cafe", off("eth0"), NONE), on("cafe", load("eth0", "no-icmp", "xdpgeneric"), NONE), on("cafe", "ip link show dev eth0", only(link("eth0", "no_icmp", "xdpgeneric"))), on("cafe", "bpftool net show dev eth0", /xdp:\neth0\(\d+\) generic id \d+/),
    on("pc", ping(4, "10.0.1.80") + " >/dev/null &", NONE), NONE_IN_3("cafe", "eth0"), on("cafe", ping(2, "10.0.1.10"), got(2, 0)),
    // Each kind goes only with its own word, and ip says nothing when it does not go.
    on("cafe", off("eth0"), NONE), on("cafe", ping(2, "10.0.1.10"), got(2, 0)), on("cafe", load("eth0", "no-icmp"), "Error: Native and generic XDP can"), on("cafe", off("eth0", "xdpgeneric"), NONE), on("cafe", ping(2, "10.0.1.10"), got(2, 2)),
    // With xdp, a missing driver is no matter: the loopback interface has none.
    on("cafe", load("lo", "no-icmp"), NONE), on("cafe", "ip link show dev lo", /mtu 65536 xdpgeneric qdisc[^]*prog\/xdp id \d+ name no_icmp/),
  ],
  "31.1-fix": [
    up("xdp-wrong-side", "at-the-staff-side"), checks(OLD1), on("desk", ping(2, "10.7.2.1"), got(2, 0)), on("passer", ping(2, "10.7.1.1"), got(2, 2)), on("library", "ip link show", only(LO + link("eth0") + "\\s*\\n" + link("eth1", "no_icmp"))),
    ...everywhere(["library", "desk", "passer"], TRY1), checks(but(OLD1, "street-gets-none", "program-at-the-street", "nothing-at-the-passer")), on("library", off("eth1"), NONE), on("passer", off("eth0"), NONE),
    // The program is on the desk too, and drops the answers there.
    checks(but(OK1, "staff-gets-answers")), on("desk", off("eth0"), NONE), checks(OK1),
  ],
  "31.1-more": [
    // At neither side; the other program; the generic way; and nft for the street alone.
    up("xdp-wrong-side", "at-the-staff-side"), on("library", off("eth1"), NONE), checks(but(OLD1, "staff-gets-answers", "program-at-the-staff")), on("library", load("eth0", "blocked"), NONE), checks(but(OLD1, "staff-gets-answers", "program-at-the-staff", "other-at-the-street")),
    on("library", off("eth0"), NONE),
    // Loaded on the passer in place of the library: no ping of the street gets an answer, and nothing is mended.
    on("passer", load("eth0", "no-icmp"), NONE), checks(but(OLD1, "staff-gets-answers", "street-gets-none", "program-at-the-staff", "nothing-at-the-passer")), on("passer", off("eth0"), NONE),
    on("library", load("eth0", "no-icmp", "xdpgeneric"), NONE), checks(OK1), on("library", "ip link set dev eth0 down", NONE), checks(but(OK1, "street-gets-the-page")),
  ],
  "31.2": [
    up("xdp-one-address"), on("cafe", DUMP, EMPTY), on("guest", ping(2, "10.0.1.80"), got(2, 2)), before("31-2"), on("cafe", DUMP, map(entry("10.0.1.66", 3))), on("guest", ping(2, "10.0.1.80"), got(2, 0)), on("cafe", DUMP, map(entry("10.0.1.66", 5))), on("pc", ping(2, "10.0.1.80"), got(2, 2)),
    on("cafe", DELETE("10.0.1.66"), NONE), on("cafe", DUMP, EMPTY), on("guest", ping(2, "10.0.1.80"), got(2, 2)), before("31-2"), on("cafe", DUMP, map(entry("10.0.1.66", 3))),
    on("cafe", "bpftool map update name blocked key 10.0.1.66 value 0 0 0 0", "Error: error parsing byte: 10.0.1.66"), on("cafe", "bpftool map update name blocked key 10 0 1 value 0 0 0 0", "Error: error parsing byte: value"), on("cafe", "bpftool map update name blocked key 10 0 1 66 value 0", "Error: value expected 4 bytes got 1"),
    on("cafe", "bpftool map delete name blocked key 10 0 1", "Error: key expected 4 bytes got 3"), on("cafe", "bpftool map delete name blocked 10 0 1 66", "Error: expected key or value, got: 10"), on("cafe", "bpftool map update name blocked key 10 0 1 66 1 value 0 0 0 0", "Error: expected key or value, got: 1"), on("cafe", "bpftool map update name blocked key 10 0 1 300 value 0 0 0 0", NONE), on("cafe", DUMP, /"address": \[10,0,1,44\s/),
    on("cafe", DELETE("10.0.1.67"), "Error: delete failed: No such file or directory"), on("cafe", "bpftool map update name blokced key 10 0 1 66 value 0 0 0 0", NONE),
    // Not only pings, and the program that is taken away takes its map with it.
    on("guest", "echo tea | busybox nc -w 1 10.0.1.80 9 2>&1", /timed out|^$/), on("pc", "echo tea | busybox nc -w 1 10.0.1.80 9 2>&1", "refused"), on("cafe", off("eth0"), NONE), on("cafe", "sleep 1; " + DUMP, NONE), on("cafe", load("eth0", "blocked"), NONE), on("cafe", DUMP, EMPTY), on("cafe", "bpftool map dump name blocked; " + load("lo", "blocked") + "; " + UPDATE("10.0.1.66"), "Error: several maps match this handle"),
  ],
  "31.2-fix": [
    up("xdp-back-to-front", "back-to-front"), checks(OLD2), on("shop", "tcpdump -n -c 6 icmp", heard(request("10.7.1.66", "10.7.1.80") + "|[\\d:.]{15} IP 10\\.7\\.1\\.80 > 10\\.7\\.1\\.66: ICMP echo reply, id \\d+, seq \\d+, length 64\\n", 6)), on("shop", DUMP, map(entry("66.1.7.10", 0))),
    ...everywhere(["shop", "customer", "noisy"], TRY2), checks(OLD2), on("shop", DELETE("66.1.7.10"), NONE), checks(but(OLD2, "old-entry-in-the-map")), on("shop", UPDATE("10.7.1.66"), NONE), checks(OK2), on("shop", DUMP, map(entry("10.7.1.66", /[1-9]\d*/))),
  ],
  "31.2-more": [
    // The right one beside the wrong one; the customer too; another one too; a rule of nft in its place; and the program taken away.
    up("xdp-back-to-front", "back-to-front"), on("shop", UPDATE("10.7.1.66"), NONE), checks(but(OK2, "only-noisy-in-the-map", "old-entry-in-the-map")), on("shop", DELETE("66.1.7.10"), NONE), on("shop", UPDATE("10.7.1.20"), NONE), checks(but(OK2, "only-noisy-in-the-map", "customer-gets-answers")),
    on("shop", DELETE("10.7.1.20"), NONE), on("shop", UPDATE("10.7.1.67"), NONE), checks(but(OK2, "only-noisy-in-the-map")), up("xdp-back-to-front", "back-to-front"), on("shop", "nft add table ip t; nft add chain ip t c \"{ type filter hook input priority 0; }\"; nft add rule ip t c ip saddr 10.7.1.66 drop", NONE), checks(but(OLD2, "noisy-gets-none")),
    on("shop", off("eth0"), NONE), checks(but(OLD2, "noisy-gets-none", "old-entry-in-the-map", "program-at-eth0")), on("shop", load("eth0", "no-icmp"), NONE), checks(but(OLD2, "noisy-gets-none", "old-entry-in-the-map", "program-at-eth0", "other-at-eth0", "customer-gets-answers")),
  ],
  "31.3": [
    up("xdp-two-visitors"), before("31-3"), on("cafe", "tcpdump -n -c 4 icmp", heard(request("10.0.1.12", "10.0.1.80"), 4)), on("cafe", DUMP, map(entry("10.0.1.11", /[1-9]\d*/))), on("cafe", "nft list ruleset", RULES("10.0.1.12", /[1-9]\d*/, "drop")), on("ann", ping(2, "10.0.1.80"), got(2, 0)), on("ben", ping(2, "10.0.1.80"), got(2, 0)),
    on("cafe", DELETE("10.0.1.11"), NONE), on("cafe", "sleep 1; tcpdump -n -c 6 icmp", /(?=[^]*10\.0\.1\.11 > 10\.0\.1\.80: ICMP echo request)(?=[^]*10\.0\.1\.80 > 10\.0\.1\.11: ICMP echo reply)(?=[^]*10\.0\.1\.12 > 10\.0\.1\.80: ICMP echo request)/), on("cafe", UPDATE("10.0.1.11"), NONE), before("31-3"), on("cafe", "tcpdump -n -c 4 icmp", heard(request("10.0.1.12", "10.0.1.80"), 4)),
  ],
  "31.3-fix": [
    up("xdp-silent-customer", "customer-in-the-map"), checks(OLD3), on("customer", "tcpdump -n -c 2 icmp", heard(request("10.7.1.20", "10.7.1.80"), 2)), NONE_IN_3("shop", "eth0"), on("shop", "nft list ruleset", RULES("10.7.1.20", 0, "accept")), ...everywhere(["shop", "customer", "noisy"], TRY3), checks(OLD3), on("shop", DELETE("10.0.1.11")),
    on("shop", "ip link show dev eth0", only(link("eth0", "drop_blocked"))), on("shop", DUMP, map(entry("10.7.1.20", /[1-9]\d*/), entry("10.7.1.66", /[1-9]\d*/))), on("shop", DELETE("10.7.1.20"), NONE), checks(OK3), on("shop", "nft list ruleset", RULES("10.7.1.20", /[1-9]\d*/, "accept")),
  ],
  "31.3-more": [
    // The wrong one taken out; the program taken away; and the program again with noisy alone.
    up("xdp-silent-customer", "customer-in-the-map"), on("shop", DELETE("10.7.1.66"), NONE), checks(but(OLD3, "noisy-gets-none")), on("shop", off("eth0"), NONE), checks(but(OK3, "noisy-gets-none", "program-at-eth0")),
    on("shop", load("eth0", "blocked"), NONE), on("shop", "sleep 1; " + UPDATE("10.7.1.66"), NONE), checks(OK3),
    // No program, and a rule of nft for noisy: that is right too.
    on("shop", off("eth0"), NONE), on("shop", "nft add rule ip guard incoming ip saddr 10.7.1.66 drop", NONE), checks(but(OK3, "program-at-eth0")),
    on("shop", load("eth0", "no-icmp"), NONE), checks(but(OK3, "program-at-eth0", "customer-gets-answers", "other-at-eth0")), on("shop", off("eth0"), NONE), on("noisy", "ip link set dev eth0 down", NONE), checks(but(OK3, "program-at-eth0", "noisy-as-before")),
  ],
  "31-task": [
    up("xdp-busy-shop", "no-program"), checks(OLD4), on("shop", "tcpdump -n -i any -c 30 icmp", /(?:eth1  In  IP 10\.7\.2\.32 > 10\.7\.2\.80: ICMP echo request[^]*){8}/), ...everywhere(["shop", "desk", "ann", "ben", "cleo"], [ping(3, "10.0.1.10"), ...TRY2, ...TRY3]), checks(OLD4),
    on("shop", load("eth1", "blocked"), NONE), checks(LOADED4), on("shop", UPDATE("10.7.2.32"), NONE), checks(OK4), on("shop", DUMP, map(entry("10.7.2.32", /[1-9]\d*/))),
    on("shop", load("eth1", "blocked").replace("ip ", "ip -force "), NONE), on("shop", "sleep 1; " + DUMP, EMPTY), on("shop", UPDATE("10.7.2.32"), NONE), checks(OK4),
  ],
  "31-task-more": [
    // At the office's side; at both; one of the others in the map; nft; no_icmp; and the way with -force from there.
    up("xdp-busy-shop", "no-program"), on("shop", load("eth0", "blocked"), NONE), checks(but(OLD4, "program-at-eth0")), on("shop", load("eth1", "blocked"), NONE), on("shop", UPDATE("10.7.2.32"), "several maps match"), checks(but(LOADED4, "program-at-eth0")), on("shop", off("eth0"), NONE), on("shop", "sleep 1; " + UPDATE("10.7.2.31"), NONE), checks(but(LOADED4, "ann-gets-answers")),
    on("shop", off("eth1"), NONE), on("shop", "nft add table ip t; nft add chain ip t c \"{ type filter hook input priority 0; }\"; nft add rule ip t c ip saddr 10.7.2.32 drop", NONE), checks(but(OLD4, "ben-gets-none")),
    on("shop", load("eth0", "no-icmp"), NONE), checks(but(OLD4, "ben-gets-none", "desk-gets-answers", "other-at-eth0")), on("shop", off("eth0"), NONE),
    on("shop", load("eth1", "no-icmp"), NONE), checks(but(OLD4, "tcpdump-sees-none", "ann-gets-answers", "cleo-gets-answers", "other-at-eth1", "ben-gets-none")), on("shop", load("eth1", "blocked").replace("ip ", "ip -force "), NONE), on("shop", UPDATE("10.7.2.32"), NONE), checks(OK4), on("ben", "ip link set dev eth0 down", NONE), on("shop", off("eth1"), NONE), checks(but(OLD4, "tcpdump-sees-none", "ben-gets-none")), on("ben", "ip link set dev eth0 up", NONE), on("shop", load("eth1", "blocked"), NONE), on("shop", "sleep 1; " + UPDATE("10.7.2.32"), NONE), on("ben", "pkill ping", NONE), checks(but(OK4, "flood-goes-on")), on("shop", off("eth1"), NONE), checks(but(OLD4, "tcpdump-sees-none", "ben-gets-none", "flood-goes-on")),   // nft still drops ben here
  ],
};
