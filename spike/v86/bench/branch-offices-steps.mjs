// The commands of the project of Part 2 (docs/projects/branch-offices.md), and the checks of each step in the states that a
// learner can reach, for first-network.mjs --steps. Each step: [command, what its output must contain (text or a
// pattern; optional)]. The network is built once (before), and every section starts from there.
const sh = (...faults) => [`for f in ${faults.join(" ")}; do sh /root/scn/branch-offices/faults/$f.apply.sh || exit; done`, `fault '${faults.at(-1)}' applied`];
const PLACES = ["r1-line", "r2-line", "r2-depot", "desk", "stock"], each = name => PLACES.map(place => `${place}-${name}`);
const ADDRESSES = [...each("has-address"), ...each("has-one"), "r1-keeps-its-addresses"];
// What is right from the end of step 2 on, and has to stay right.
const TO_SHOP = ["desk", "stock", "r2"].map(host => `${host}-knows-the-way-to-the-shop`), OUT = ["desk", "stock", "r2"].map(host => `${host}-knows-the-way-out`);
const OFFICES = [...ADDRESSES, ...TO_SHOP, "r1-passes-packets-on", "r2-passes-packets-on", "r1-knows-the-way-out", "r1-sends-the-depot-to-r2", "stock-has-both-pages", "stock-keeps-its-rules",
  "r1-translates-only-outwards", "r2-translates-nothing", "till-gets-the-internet", "till-reaches-desk", "desk-reaches-till", "till-gets-the-parts", "till-gets-the-orders"];
const INTERNET = [...OFFICES, ...OUT, "internet-as-it-was", "tablet-gets-the-internet", "desk-gets-the-internet", "stock-gets-the-internet"];
const COUNT = ["r1-notes-its-count", "r2-notes-its-count", "tablet-gets-no-reply", "r1-counts-the-pings", "r2-counts-the-pings", "tablet-gets-no-page", "r1-counts-the-pages", "r2-counts-the-pages"];
// The checks of a step in their order: those that run first, those that must pass, and those that only choose a hint.
const STEPS = {
  1: [[], ADDRESSES, [...each("has-any"), ...each("has-prefix"), "r2-other-way-round"]],
  2: [[], OFFICES, ["r1-sends-half-to-r2", "r1-has-the-old-route"]],
  3: [[], INTERNET, []],
  4: [COUNT, [...INTERNET, "desk-reads-the-tablet"], ["r1-counts-others", "r2-counts-others", "r1-rule-for-itself", "r2-rule-for-itself"]],
  5: [COUNT, [...INTERNET, "desk-reads-the-tablet"], []],
};
// What the other checks say when a step is done as the answer does it.
const TRIES = ["tablet-gets-no-reply", "tablet-gets-no-page"];
const STOPPED = ["r1-notes-its-count", "r2-notes-its-count", "tablet-gets-no-reply", "tablet-gets-no-page"], COUNTED = ["r1-counts-the-pings", "r1-counts-the-pages"];
const DONE = {1: [...each("has-any"), ...each("has-prefix")], 2: ["r1-sends-half-to-r2"], 3: [], 4: [...STOPPED, ...COUNTED], 5: [...STOPPED, ...COUNTED]};
const all = step => STEPS[step].flat();
// want: {name: false or true} for the checks that do not have the result of a step that is done; null is either.
const check = (step, want = {}) => {
  const names = all(step), usual = name => STEPS[step][1].includes(name) || DONE[step].includes(name);
  for (const name of Object.keys(want)) if (!names.includes(name)) throw new Error(`step ${step} has no check ${name}`);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, new RegExp(`LAB-CHECK ${names.map(name => `${name}=${want[name] === null ? "(pass|fail)" : want[name] ?? usual(name) ? "pass" : "fail"}`).join(" ")}(\\s|$)`)];
};
const off = (...names) => Object.fromEntries(names.map(name => [name, false])), on = (...names) => Object.fromEntries(names.map(name => [name, true]));
const cmd = (host, ...commands) => [commands.map(command => `on ${host} "${command}"`).join("; ")];
const OK = "1 received, 0% packet loss", LOST = /1 packets transmitted, 0 received,/;
const ping = (host, to, want = OK) => [`on ${host} "ping -c 1 ${to}"`, want], get = (host, to, want) => [`on ${host} "wget -qO - ${to}"`, want];
const PARTS = "Parts: 40 chains, 12 saddles, 7 bells.", ORDERS = "Orders for today: 3 bells, 1 saddle.", NET = "Hello from the internet.", TIMED = "Connection timed out";
const UP2 = ["done-1", "begin-2"], UP3 = [...UP2, "done-2", "begin-3"], UP4 = [...UP3, "done-3", "begin-4"], UP5 = [...UP4, "done-4", "begin-5"];
const add = {r1: ["ip addr add 10.30.4.65/30 dev eth2"], r2: ["ip addr add 10.30.4.66/30 dev eth0", "ip addr add 10.30.4.129/25 dev eth1"],
  desk: ["ip addr add 10.30.4.130/25 dev eth0"], stock: ["ip addr add 10.30.4.254/25 dev eth0"]};
const MEETS = ["till-reaches-desk", "desk-reaches-till", "till-gets-the-parts", "till-gets-the-orders"];
const rule = (router, text) => cmd(router, `nft add rule ip guard passing ${text}`), empty = router => cmd(router, "nft flush chain ip guard passing");
const T = "ip saddr 10.30.4.20";

export const before = [["lab-up branch-offices", "LAB-UP branch-offices"]];
export const sections = {
  "1 the plan": [
    ["on r1 ip route", /^default via 203\.0\.113\.1 dev eth1 *\n10\.30\.4\.0\/26 dev eth0 [^\n]*\n203\.0\.113\.0\/24 dev eth1 [^\n]*$/], ["on r2 ip route", /^$/], get("till", "203.0.113.1", NET),
    check(1, off(...ADDRESSES.slice(0, -1), ...DONE[1])),
    // The depot's network at the first free address: /25 cannot begin at 64, so Linux takes it for the shop's.
    cmd("r1", "ip addr add 10.30.4.65/25 dev eth2"), check(1, {...off(...ADDRESSES.slice(0, -1), ...DONE[1]), ...on("r1-line-has-one", "r1-line-has-any")}),
    cmd("r1", "ip addr del 10.30.4.65/25 dev eth2", ...add.r1),
    // r2 the other way round.
    cmd("r2", "ip addr add 10.30.4.129/25 dev eth0", "ip addr add 10.30.4.66/30 dev eth1"),
    check(1, {...off(...["r2-line", "r2-depot"].flatMap(place => [`${place}-has-address`, `${place}-has-prefix`]), ...["desk", "stock"].flatMap(host => ["has-address", "has-one", "has-any", "has-prefix"].map(name => `${host}-${name}`))), ...on("r2-other-way-round")}),
    cmd("r2", "ip addr flush dev eth0", "ip addr flush dev eth1", ...add.r2), cmd("desk", ...add.desk),
    cmd("stock", "ip addr add 10.30.4.255/25 dev eth0"), check(1, off("stock-has-address")),
    cmd("stock", ...add.stock), check(1, off("stock-has-one")), cmd("stock", "ip addr del 10.30.4.255/25 dev eth0"), check(1),
    ping("r2", "10.30.4.65"), ping("r2", "10.30.4.130"), ping("r2", "10.30.4.254"),
    // The state that step 1 leaves does not pass step 2.
    sh("begin-2"), check(2, {...off("r1-sends-the-depot-to-r2", ...MEETS, ...TO_SHOP, ...DONE[2]), ...on("r1-has-the-old-route")}),
  ],
  "2 the way there and back": [
    sh(...UP2), ["on r1 ip route", /10\.30\.4\.192\/26 via 10\.30\.4\.2 dev eth0/], ping("till", "10.30.4.130", LOST), ping("till", "10.30.4.254", "From 10.30.4.1 icmp_seq=1 Destination Host Unreachable"),
    ping("desk", "10.30.4.10", "Network is unreachable"),
    check(2, {...off("r1-sends-the-depot-to-r2", ...MEETS, ...TO_SHOP, ...DONE[2]), ...on("r1-has-the-old-route")}),
    cmd("r1", "ip route add 10.30.4.128/25 via 10.30.4.66"), check(2, {...off("r1-sends-the-depot-to-r2", ...MEETS, ...TO_SHOP), ...on("r1-has-the-old-route")}),
    cmd("desk", "ip route add default via 10.30.4.129"), cmd("stock", "ip route add default via 10.30.4.129"),
    ping("desk", "10.30.4.10", "From 10.30.4.129 icmp_seq=1 Destination Net Unreachable"),
    check(2, {...off("r1-sends-the-depot-to-r2", ...MEETS, "r2-knows-the-way-to-the-shop"), ...on("r1-has-the-old-route")}),
    cmd("r2", "ip route add default via 10.30.4.65"), ping("till", "10.30.4.130"), ping("till", "10.30.4.254", "From 10.30.4.1 icmp_seq=1 Destination Host Unreachable"),
    check(2, {...off("r1-sends-the-depot-to-r2", "till-gets-the-parts", "till-gets-the-orders"), ...on("r1-has-the-old-route")}),
    // A route for stock alone reaches both hosts, and leaves the rest of the depot out.
    cmd("r1", "ip route add 10.30.4.254 via 10.30.4.66"), check(2, {...off("r1-sends-the-depot-to-r2"), ...on("r1-has-the-old-route")}), cmd("r1", "ip route del 10.30.4.254"),
    // A route for the till alone brings every answer of the till, and leaves the other hosts of the shop out.
    cmd("r1", "ip route del 10.30.4.192/26"), cmd("desk", "ip route del default", "ip route add 10.30.4.10 via 10.30.4.129"), check(2, off("desk-knows-the-way-to-the-shop")), cmd("desk", "ip route del 10.30.4.10", "ip route add default via 10.30.4.129"),
    get("till", "10.30.4.254", PARTS), get("till", "10.30.4.254:8080", ORDERS), check(2),
    get("desk", "10.30.4.254:8080", TIMED),
  ],
  "2 other ways": [
    // The old route now leads to r2, and there is one for the first half. In the depot, routes for the shop only.
    sh(...UP2), cmd("r1", "ip route replace 10.30.4.192/26 via 10.30.4.66", "ip route add 10.30.4.128/26 via 10.30.4.66"),
    cmd("r2", "ip route add 10.30.4.0/26 via 10.30.4.65"), cmd("desk", "ip route add 10.30.4.0/24 via 10.30.4.129"), cmd("stock", "ip route add 10.30.4.0/26 via 10.30.4.129"), check(2),
    // Then step 3 begins with no way out of the depot.
    sh("begin-3"), check(3, off("desk-gets-the-internet", "stock-gets-the-internet", ...OUT)),
    // Address translation between the offices is refused: stock would give the orders to r1.
    cmd("r1", "nft add rule ip nat postrouting oifname eth2 masquerade"), check(2, {...off("r1-translates-only-outwards", "till-gets-the-orders"), "till-gets-the-parts": null}),
    cmd("r1", "ip route replace default via 10.30.4.66"), check(2, {...off("r1-translates-only-outwards", "till-gets-the-orders", "r1-knows-the-way-out"), "till-gets-the-parts": null}),
  ],
  "2 and 3 what was right": [
    sh(...UP3, "done-3"), check(3), cmd("r1", "sysctl -qw net.ipv4.ip_forward=0"), check(3, off("r1-passes-packets-on", ...MEETS, ...["till", "tablet", "desk", "stock"].map(host => `${host}-gets-the-internet`))),
    cmd("r1", "sysctl -qw net.ipv4.ip_forward=1"), cmd("stock", "nft flush chain ip guard incoming"), check(3, off("stock-keeps-its-rules")),
    cmd("internet", "ip route add 10.30.4.0/24 via 203.0.113.2"), check(3, off("stock-keeps-its-rules", "internet-as-it-was")),
  ],
  "3 the internet": [
    sh(...UP3), check(3, off("desk-gets-the-internet", "stock-gets-the-internet")),
    ["on r1 nft list ruleset", /^table ip nat \{\n\tchain postrouting \{\n\t\ttype nat hook postrouting priority srcnat; policy accept;\n\t\tip saddr 10\.30\.4\.0\/26 oifname "eth1" masquerade\n\t\}\n\}$/],
    ["on r1 timeout 20 tcpdump -n -i any -c 2 icmp", /eth2 +In +IP 10\.30\.4\.130 > 203\.0\.113\.1: ICMP echo request[^\n]*\n[^\n]*eth1 +Out +IP 10\.30\.4\.130 > 203\.0\.113\.1: ICMP echo request/],
    // The prefix is forgotten, and a rule that excepts only the depot: the first gives nobody there an answer, the second translates what goes to the shop.
    cmd("r1", "nft add rule ip nat postrouting ip saddr 10.30.4.128 oifname eth1 masquerade"), check(3, off("desk-gets-the-internet", "stock-gets-the-internet")),
    cmd("r1", "nft add rule ip nat postrouting ip daddr != 10.30.4.128/25 masquerade"), check(3, off("r1-translates-only-outwards")),
    cmd("r1", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting ip saddr 10.30.4.0/26 oifname eth1 masquerade", "nft add rule ip nat postrouting ip saddr 10.30.4.128/25 masquerade"), check(3, off("r1-translates-only-outwards")),
    cmd("r1", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting ip saddr 10.30.4.0/26 oifname eth1 masquerade"),
    // The internet asked to know the depot is not the way.
    cmd("internet", "ip route add 10.30.4.128/25 via 203.0.113.2"), check(3, off("internet-as-it-was")), cmd("internet", "ip route del 10.30.4.128/25"),
    // A rule that names no interface, for all: stock takes the till for r1. Then for the depot alone.
    cmd("r1", "nft add rule ip nat postrouting ip saddr 10.30.4.0/24 masquerade"), check(3, {...off("r1-translates-only-outwards", "till-gets-the-orders")}),
    cmd("r1", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting ip saddr 10.30.4.128/25 masquerade"),
    check(3, off("r1-translates-only-outwards", "till-gets-the-internet", "tablet-gets-the-internet")),
    // Only the depot, and the shop is forgotten; then only desk.
    cmd("r1", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting ip saddr 10.30.4.128/25 oifname eth1 masquerade"), check(3, off("till-gets-the-internet", "tablet-gets-the-internet")),
    cmd("r1", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting ip saddr 10.30.4.0/26 oifname eth1 masquerade", "nft add rule ip nat postrouting ip saddr 10.30.4.130 oifname eth1 masquerade"), check(3, off("stock-gets-the-internet")),
    // r2 translates too. Then the depot's packets still do not fit the rule of r1.
    cmd("r1", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting ip saddr 10.30.4.0/26 oifname eth1 masquerade"),
    cmd("r2", "nft add table ip nat", "nft add chain ip nat postrouting '{ type nat hook postrouting priority 100; }'", "nft add rule ip nat postrouting oifname eth0 masquerade"),
    check(3, off("r2-translates-nothing", "desk-gets-the-internet", "stock-gets-the-internet")),
  ],
  "3 right ways": [
    sh(...UP3), ...["oifname eth1 masquerade", "ip saddr 10.30.4.128/25 oifname eth1 masquerade", "ip saddr 10.30.4.0/24 oif eth1 masquerade", "oifname eth1 snat to 203.0.113.2", "ip saddr 10.30.4.128/25 ip daddr 203.0.113.1 masquerade", "ip daddr != 10.30.4.0/24 masquerade"].flatMap(text =>
      [cmd("r1", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting ip saddr 10.30.4.0/26 oifname eth1 masquerade", `nft add rule ip nat postrouting ${text}`), check(3)]),
    cmd("r1", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting oifname eth1 masquerade"), check(3),
    sh("begin-4"), check(4, off(...TRIES, ...COUNTED)),
  ],
  "4 the tablet": [
    sh(...UP4), ["on r1 nft list table ip guard", /chain incoming \{[^}]*hook input[^}]*\}[^}]*chain passing \{[^}]*hook forward/], get("tablet", "10.30.4.254", PARTS), get("tablet", "203.0.113.1", NET), get("desk", "10.30.4.20", "Tablet: the sound is off."),
    // In the list for the router itself: nothing changes.
    cmd("r1", `nft add rule ip guard incoming ${T} counter drop`), check(4, {...off(...TRIES, ...COUNTED), ...on("r1-rule-for-itself")}), cmd("r1", "nft flush chain ip guard incoming"),
    // Everything from the tablet; then the answers to desk as well.
    rule("r1", `${T} counter drop`), check(4, {...off("tablet-gets-the-internet", "desk-reads-the-tablet"), ...on("r1-counts-others")}), empty("r1"),
    rule("r1", `${T} oifname eth2 counter drop`), check(4, {...off("desk-reads-the-tablet"), ...on("r1-counts-others")}), empty("r1"),
    // Right, and not counted; then counted too early.
    rule("r1", `${T} oifname eth2 ct state new drop`), check(4, off(...COUNTED)), get("tablet", "10.30.4.254", TIMED), empty("r1"),
    rule("r1", `counter ${T} oifname eth2 ct state new drop`), check(4, on("r1-counts-others")), empty("r1"),
    rule("r1", `${T} counter oifname eth2 ct state new drop`), check(4, on("r1-counts-others")), empty("r1"),
    ["on r1 nft add rule ip guard passing ip saddr 10.30.4.20 oifname eth2 ct state new drop counter", "Error"],
    // The rule of step 3 emptied by mistake.
    cmd("r1", "nft flush chain ip nat postrouting"), check(4, off(...TRIES, ...COUNTED, ...["till", "tablet", "desk", "stock"].map(host => `${host}-gets-the-internet`))), cmd("r1", "nft add rule ip nat postrouting oifname eth1 masquerade"),
    // Only pings; and the whole shop.
    rule("r1", `${T} oifname eth2 icmp type echo-request counter drop`), check(4, off("tablet-gets-no-page", "r1-counts-the-pages")),
    // A second rule for the rest: the pages are stopped, and not counted.
    rule("r1", `${T} oifname eth2 ct state new drop`), check(4, off("r1-counts-the-pages")), empty("r1"),
    rule("r1", "iifname eth0 oifname eth2 ct state new counter drop"), check(4, {...off("till-reaches-desk", "till-gets-the-parts", "till-gets-the-orders"), "r1-counts-others": true}), empty("r1"),
    // A rule on stock is refused.
    cmd("stock", `nft insert rule ip guard incoming ${T} counter drop`), check(4, off("stock-keeps-its-rules", ...TRIES, ...COUNTED)),
  ],
  "4 right ways": [
    sh(...UP4),
    rule("r1", `${T} oifname eth2 ct state new counter drop`), check(4), ["on r1 nft list chain ip guard passing", /ip saddr 10\.30\.4\.20 oifname "eth2" ct state new counter packets [1-9]\d* bytes \d+ drop/], empty("r1"),
    rule("r1", `${T} ip daddr 10.30.4.128/25 ct state new counter reject`), check(4), empty("r1"),
    rule("r1", "ct state established,related accept"), rule("r1", `${T} oifname eth2 counter drop`), check(4), empty("r1"),
    rule("r1", `${T} oifname eth2 ct state new counter`), rule("r1", `${T} oifname eth2 ct state new drop`), check(4), empty("r1"),
    rule("r1", `iifname eth0 ${T} oifname eth2 ct state != established counter packets 0 bytes 0 drop`), check(4), empty("r1"),
    // On r2, which sees nothing else of the tablet.
    rule("r2", `${T} ct state new counter drop`), check(4, {...off(...COUNTED), ...on("r2-counts-the-pings", "r2-counts-the-pages")}),
    sh("begin-5"), check(5, {...off(...COUNTED, "r2-translates-nothing", "till-gets-the-orders"), ...on("r2-counts-the-pings", "r2-counts-the-pages")}),
  ],
  "5 no orders": [
    sh(...UP5), check(5, off("r2-translates-nothing", "till-gets-the-orders")), get("till", "10.30.4.254", PARTS), get("till", "10.30.4.254:8080", TIMED), ping("till", "10.30.4.254"), get("desk", "10.30.4.20", "Tablet: the sound is off."),
    ["on stock nft list ruleset", /ip saddr 10\.30\.4\.10 tcp dport 8080 accept\n\t\ttcp dport 8080 drop/], ["on stock timeout 20 tcpdump -n -c 2 icmp", /IP 10\.30\.4\.129 > 10\.30\.4\.254: ICMP echo request/],
    ["on r2 timeout 20 tcpdump -n -i any -c 4 icmp", /eth0 +In +IP 10\.30\.4\.10 > 10\.30\.4\.254: ICMP echo request[^\n]*\n[^\n]*eth1 +Out +IP 10\.30\.4\.129 > 10\.30\.4\.254: ICMP echo request/],
    // r2 let in on stock: the till gets its orders, and everybody else in the shop could too.
    cmd("stock", "nft insert rule ip guard incoming ip saddr 10.30.4.129 tcp dport 8080 accept"), get("till", "10.30.4.254:8080", ORDERS), check(5, off("stock-keeps-its-rules", "r2-translates-nothing")),
    cmd("stock", "nft flush chain ip guard incoming", "nft add rule ip guard incoming ip saddr 10.30.4.10 tcp dport 8080 accept", "nft add rule ip guard incoming tcp dport 8080 drop"),
    // The mend of lesson 9.1, on r2: the interface on the other side.
    cmd("r2", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting oifname eth0 masquerade"), get("till", "10.30.4.254:8080", ORDERS), check(5, off("r2-translates-nothing")),
    cmd("r2", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting oifname eth1 masquerade"),
    // An exception for the till only, on r2.
    cmd("r2", "nft insert rule ip nat postrouting ip saddr 10.30.4.10 accept"), check(5, off("r2-translates-nothing")),
    // The rules of r1 emptied by mistake.
    cmd("r1", "nft flush chain ip nat postrouting"), check(5, off("r2-translates-nothing", ...["till", "tablet", "desk", "stock"].map(host => `${host}-gets-the-internet`))),
  ],
  "5 right ways": [
    sh(...UP5), cmd("r2", "nft flush chain ip nat postrouting"), check(5), ["on stock timeout 20 tcpdump -n -c 1 icmp", /IP 10\.30\.4\.10 > 10\.30\.4\.254: ICMP echo request/],
    cmd("r2", "nft add rule ip nat postrouting oifname eth1 masquerade"), check(5, off("r2-translates-nothing", "till-gets-the-orders")), cmd("r2", "nft delete table ip nat"), check(5),
    cmd("r2", "nft add table ip nat", "nft add chain ip nat postrouting '{ type nat hook postrouting priority 100; }'", "nft add rule ip nat postrouting oifname eth1 masquerade"),
    [`on r2 "nft delete rule ip nat postrouting handle $(on r2 nft -a list chain ip nat postrouting | sed -n 's/.*masquerade # handle //p')"`], check(5),
    // A learner who counted packets on the way to the fault.
    rule("r2", "counter"), check(5, {"r2-counts-the-pings": null, "r2-counts-the-pages": null}),
    // Everything of nft on r2 goes. The rule for the tablet is on r1, so nothing is lost.
    cmd("r2", "nft flush ruleset"), check(5),
  ],
  // The page builds the start of a step anew after a reload or Reset network. 5 is the longest.
  "rebuild": [[`lab-up branch-offices ${UP5.join(" ")}`, `LAB-UP branch-offices ${UP5.join(" ")}`], check(5, off("r2-translates-nothing", "till-gets-the-orders"))],
};
