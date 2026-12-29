// The commands that chapter 9 (docs/chapters/nat.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the network must still be broken (issue #20).
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const all = (names, result = true) => Object.fromEntries(names.map(n => [n, result]));
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 3 ${c}'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/;
const on = (host, command, want) => [`on ${host} ${command}`, want];
const ping = (host, address, want) => on(host, `ping -c 1 ${address}`, want);
const reply = (address, ttl) => `64 bytes from ${address}: icmp_seq=1 ttl=${ttl} time=`;
const SILENT = /^PING [^\n]* 56\(84\) bytes of data\.\n\n--- [\d.]+ ping statistics ---\n1 packets transmitted, 0 received, 100% packet loss, time \d+ms$/;
const add = (host, rule) => on(host, `nft add rule ip ${rule}`, NONE);
const flush = (host, chain) => on(host, `nft flush chain ip ${chain}`, NONE);
const reset = (host, chain, ...rules) => [flush(host, chain), ...rules.map(r => add(host, `${chain} ${r}`))];
const get = (host, address, want) => on(host, `wget -qO - ${address}`, want);
const cannot = (address, why) => new RegExp(`^wget: can't connect to remote host \\(${esc(address)}\\): Connection ${why}$`);
// Lines of tcpdump, with the time and the numbers that change left open.
const lines = (...l) => new RegExp(l.map(x => esc(x).replace(/ID/g, "\\d+").replace(/PORT/g, "\\d+")).join("\\n[\\d:.]+ "));
const chain = (name, ...rules) => `\tchain ${name} {\n\t\ttype nat hook ${name} priority ${name === "prerouting" ? "dstnat" : "srcnat"}; policy accept;\n${rules.map(r => `\t\t${r}\n`).join("")}\t}`;
const nat = (...chains) => new RegExp("^" + esc(`table ip nat {\n${chains.join("\n\n")}\n}`) + "$");
const guard = (table, policy, ...rules) => new RegExp("^" + esc(`table ip ${table} {\n\tchain incoming {\n\t\ttype filter hook input priority filter; policy ${policy};\n${rules.map(r => `\t\t${r}\n`).join("")}\t}\n}`) + "$");
const POST = "nat postrouting", PRE = "nat prerouting", IN = "guests incoming";

const S1 = ["isp-knows-no-office", "web-as-it-was", "list-is-there", "a-rule-is-there"];
const OLD1 = {"pc-reaches-web": false, "only-outside-changed": false, ...all(S1), "rule-for-outside": false}, OK1 = all(Object.keys(OLD1));
const EMPTY1 = {...OLD1, "only-outside-changed": true, "a-rule-is-there": false};
const S2 = ["stranger-stays-out", "list-is-there", "r1-translates", "r2-translates"];
const OLD2 = {"pc-gets-in": false, ...all(S2), "list-has-r2": false, "list-has-r1": false}, OK2 = {...OLD2, "pc-gets-in": true, "list-has-r2": true};
const S3 = ["only-visitors-forwarded", "web-has-its-page", "printer-has-its-page", "still-shares-address"];
const OLD3 = {"visitor-gets-the-page": false, ...all([...S3, "visitor-gets-the-printer", "list-is-there"]), ...all(["a-rule-names-web", "rule-is-for-8080", "rule-names-port-80"], false)};
const OK3 = {...all(Object.keys(OLD3)), "visitor-gets-the-printer": false};
const EMPTY3 = {...OLD3, "visitor-gets-the-printer": false};
const S4 = ["only-outside-changed", "isp-knows-no-office", "visitor-as-it-was", "visitor-has-its-page", "web-has-its-page", "lists-are-there"];
const OLD4 = {...all(["pc-reaches-visitor", "pc-gets-a-page", "visitor-gets-the-page"], false), ...all(S4), ...all(["r1-knows-the-way-out", "rule-for-outside", "web-knows-the-way-back", "a-rule-names-web", "rule-is-for-80", "rule-names-port-8080"], false)};
const OK4 = all(Object.keys(OLD4));
const OUT = [on("r1", "ip route add default via 203.0.113.1", NONE), add("r1", `${POST} oifname eth1 masquerade`)];
const OUTOK = {...OLD4, "pc-reaches-visitor": true, "pc-gets-a-page": true, "r1-knows-the-way-out": true, "rule-for-outside": true};
const RULE = "iifname eth1 tcp dport 80 dnat to 10.7.1.80:8080", ALLRULES = ["a-rule-names-web", "rule-is-for-80", "rule-names-port-8080"];

export const sections = {
  "9.1": [
    up("nat-no-way-back"),
    ping("pc", "198.51.100.80", SILENT), ping("r1", "198.51.100.80", reply("198.51.100.80", 63)),
    ["on web 'timeout 6 tcpdump -n -c 3 icmp 2>/dev/null & sleep 3; true'; on pc ping -c 1 -W 1 198.51.100.80 >/dev/null; sleep 4",
      lines("IP 10.0.1.10 > 198.51.100.80: ICMP echo request, id ID, seq 1, length 64", "IP 198.51.100.80 > 10.0.1.10: ICMP echo reply, id ID, seq 1, length 64", "IP 198.51.100.1 > 198.51.100.80: ICMP net 10.0.1.10 unreachable, length 92")],
    on("r1", "nft list ruleset", nat(chain("postrouting"))),
    add("r1", `${POST} oifname eth1 masquerade`), ping("pc", "198.51.100.80", reply("198.51.100.80", 62)),
    on("r1", "nft list ruleset", nat(chain("postrouting", 'oifname "eth1" masquerade'))),
    flush("r1", POST), ping("pc", "198.51.100.80", SILENT), on("r1", "nft list ruleset", nat(chain("postrouting"))),
    // A wrong interface: nft takes it without a word.
    add("r1", `${POST} oifname eth7 masquerade`), ping("pc", "198.51.100.80", SILENT),
  ],
  "9.1-fix": [
    up("nat-other-side", "rule-names-the-office"), checks(OLD1), ping("pc", "198.51.100.80", SILENT),
    on("r1", "ip route", /^default via 192\.0\.2\.1 dev eth0 \n10\.7\.1\.0\/24 dev eth1 .*\n192\.0\.2\.0\/24 dev eth0 /), on("r1", "nft list ruleset", nat(chain("postrouting", 'oifname "eth1" masquerade'))),
    ...everywhere(["pc", "r1", "isp", "web"], ["ping -c 1 198.51.100.80", "nft add rule ip nat postrouting oifname eth1 masquerade", "nft list ruleset"]), checks(OLD1),
    ...everywhere(["pc", "r1", "isp", "web"], ["nft flush chain ip nat postrouting"]), checks(EMPTY1),
    ...reset("r1", POST, "oifname eth0 masquerade"), checks(OK1), ping("pc", "198.51.100.80", reply("198.51.100.80", 62)),
  ],
  "9.1-more": [
    // The right rule below the wrong one, a rule for all interfaces, and one for an interface that is not there.
    up("nat-other-side", "rule-names-the-office"), add("r1", `${POST} oifname eth0 masquerade`), checks({...OK1, "only-outside-changed": false}),
    ...reset("r1", POST, "masquerade"), checks({...OK1, "only-outside-changed": false, "rule-for-outside": false}),
    ...reset("r1", POST, "oifname eth9 masquerade"), checks(OLD1),
    // Other right rules.
    ...reset("r1", POST, "oifname eth0 snat to 192.0.2.2"), checks(OK1), ...reset("r1", POST, "ip saddr 10.7.1.0/24 masquerade"), checks({...OK1, "rule-for-outside": false}),
    ...reset("r1", POST, "oif eth0 masquerade"), checks(OK1), ...reset("r1", POST, "oifname != eth1 masquerade"), checks({...OK1, "rule-for-outside": false}),
    // The table gone, and a route on isp in place of the rule.
    on("r1", "nft delete table ip nat", NONE), checks({...EMPTY1, "list-is-there": false}),
    on("isp", "ip route add 10.7.1.0/24 via 192.0.2.2", NONE), checks({...EMPTY1, "pc-reaches-web": true, "list-is-there": false, "isp-knows-no-office": false}),
  ],
  "9.2": [
    up("nat-one-blocked"), ping("pc-2", "203.0.113.80", SILENT), ping("r1", "203.0.113.80", SILENT),
    on("web", "nft list ruleset", guard("guard", "accept", "ip saddr 203.0.113.2 drop")),
    on("web", "nft delete table ip guard", NONE), ["sleep 2"],
    on("r1", "tcpdump -n -i any -c 4 icmp", lines("eth0  In  IP 10.0.1.10 > 203.0.113.80: ICMP echo request, id ID, seq 1, length 64", "eth1  Out IP 203.0.113.2 > 203.0.113.80: ICMP echo request, id ID, seq 1, length 64",
      "eth1  In  IP 203.0.113.80 > 203.0.113.2: ICMP echo reply, id ID, seq 1, length 64", "eth0  Out IP 203.0.113.80 > 10.0.1.10: ICMP echo reply, id ID, seq 1, length 64")),
    ping("pc-2", "203.0.113.80", reply("203.0.113.80", 63)),
    // The list of guests that the text shows, made as the scenarios make theirs.
    on("web", `"nft add table ip club && nft add chain ip club incoming '{ type filter hook input priority 0; policy drop; }'"`, NONE), add("web", "club incoming ip saddr 192.0.2.44 accept"),
    on("web", "nft list ruleset", guard("club", "drop", "ip saddr 192.0.2.44 accept")), ping("pc-2", "203.0.113.80", SILENT),
    add("web", "club incoming ip saddr 203.0.113.2 accept"), ping("pc-2", "203.0.113.80", reply("203.0.113.80", 63)),
    // Two pcs that use the same number: r1 changes one of them, and both get their reply.
    ["for p in pc-1 pc-2; do on $p ping -e 77 -c 3 203.0.113.80 & done | grep received; wait", /3 received[^\n]*\n[^\n]*3 received/],
  ],
  "9.2-fix": [
    up("nat-guest-list", "list-has-the-pc"), checks(OLD2), ping("pc", "203.0.113.80", SILENT), ping("stranger", "203.0.113.80", SILENT),
    on("web", "tcpdump -n -c 2 icmp", lines("IP 203.0.113.7 > 203.0.113.80: ICMP echo request, id ID, seq 1, length 64", "IP 203.0.113.7 > 203.0.113.80: ICMP echo request, id ID, seq 1, length 64")),
    on("web", "nft list ruleset", guard("guests", "drop", "ip saddr 10.7.1.10 accept")),
    ...everywhere(["pc", "r1", "r2", "web", "stranger"], ["ping -c 1 203.0.113.80", "nft delete table ip guard", "tcpdump -n -i any -c 4 icmp", "nft add rule ip club incoming ip saddr 192.0.2.44 accept"]), checks(OLD2),
    // r1's address, as the example would have it.
    add("web", `${IN} ip saddr 100.64.0.2 accept`), checks({...OLD2, "list-has-r1": true}),
    add("web", `${IN} ip saddr 203.0.113.7 accept`), checks({...OK2, "list-has-r1": true}), ping("pc", "203.0.113.80", reply("203.0.113.80", 62)),
  ],
  "9.2-more": [
    up("nat-guest-list", "list-has-the-pc"), add("web", `${IN} ip saddr 203.0.113.7 accept`), checks(OK2),
    // Everybody, the whole network, no table, and one of the routers changed.
    ...reset("web", IN, "accept"), checks({...OK2, "stranger-stays-out": false, "list-has-r2": false}), ...reset("web", IN, "ip saddr 203.0.113.0/24 accept"), checks({...OK2, "stranger-stays-out": false, "list-has-r2": false}),
    ...reset("web", IN, "ip saddr 203.0.113.7 accept"), checks(OK2),
    flush("r2", POST), checks({...OK2, "pc-gets-in": false, "r2-translates": false}), add("r2", `${POST} oifname eth1 masquerade`),
    on("web", "nft delete table ip guests", NONE), checks({...OLD2, "pc-gets-in": true, "stranger-stays-out": false, "list-is-there": false}),
  ],
  "9.3": [
    up("nat-visitor"), get("visitor", "203.0.113.2", cannot("203.0.113.2", "refused")),
    add("r1", `${PRE} iifname eth1 tcp dport 80 dnat to 10.0.1.80`), get("visitor", "203.0.113.2", /^Welcome to the bakery\.$/), ["sleep 4"],
    on("r1", "tcpdump -n -q -i any -c 4 tcp", lines("eth1  In  IP 203.0.113.50.PORT > 203.0.113.2.80: tcp 0", "eth0  Out IP 203.0.113.50.PORT > 10.0.1.80.80: tcp 0", "eth0  In  IP 10.0.1.80.80 > 203.0.113.50.PORT: tcp 0", "eth1  Out IP 203.0.113.2.80 > 203.0.113.50.PORT: tcp 0")),
    on("r1", "nft list ruleset", nat(chain("prerouting", 'iifname "eth1" tcp dport 80 dnat to 10.0.1.80'), chain("postrouting", 'oifname "eth1" masquerade'))),
    // Another port outside, with and without the port inside.
    add("r1", `${PRE} iifname eth1 tcp dport 8080 dnat to 10.0.1.80:80`), get("visitor", "203.0.113.2:8080", /^Welcome to the bakery\.$/),
    add("r1", `${PRE} iifname eth1 tcp dport 8081 dnat to 10.0.1.80`), get("visitor", "203.0.113.2:8081", cannot("203.0.113.2:8081".split(":")[0], "refused")),
    // Without a gateway, web cannot answer; and from the office the forward does not fit.
    on("web", "ip route del default", NONE), get("visitor", "203.0.113.2", cannot("203.0.113.2", "timed out")), on("web", "ip route add default via 10.0.1.1", NONE),
    get("web", "203.0.113.2", cannot("203.0.113.2", "refused")), get("web", "10.0.1.80", /^Welcome to the bakery\.$/),
    // A firewall that drops: nobody answers.
    flush("r1", PRE), on("r1", `"nft add table ip f && nft add chain ip f i '{ type filter hook input priority 0; policy drop; }'"`, NONE), get("visitor", "203.0.113.2", cannot("203.0.113.2", "timed out")),
  ],
  "9.3-fix": [
    up("nat-wrong-page", "forward-to-printer"), checks(OLD3), get("visitor", "203.0.113.7:8080", /^Printer: 3 jobs are waiting\.$/),
    on("r1", "nft list ruleset", nat(chain("prerouting", 'iifname "eth1" tcp dport 8080 dnat to 10.7.1.30:80'), chain("postrouting", 'oifname "eth1" masquerade'))),
    ...everywhere(["web", "printer", "r1", "visitor"], ["nft add rule ip nat prerouting iifname eth1 tcp dport 80 dnat to 10.0.1.80", "wget -qO - 203.0.113.2", "tcpdump -n -q -i any -c 4 tcp", "nft add rule ip nat prerouting iifname eth1 tcp dport 8080 dnat to 10.0.1.80:80"]), checks(OLD3),
    ...reset("r1", PRE, "iifname eth1 tcp dport 8080 dnat to 10.7.1.80:80"), checks(OK3), get("visitor", "203.0.113.7:8080", /^Welcome to the flower shop\.$/),
    // The right rule below the wrong one.
    ...reset("r1", PRE, "iifname eth1 tcp dport 8080 dnat to 10.7.1.30:80", "iifname eth1 tcp dport 8080 dnat to 10.7.1.80:80"), checks({...OK3, "visitor-gets-the-page": false, "visitor-gets-the-printer": true}),
  ],
  "9.3-more": [
    up("nat-wrong-page", "forward-to-printer"), flush("r1", PRE), checks(EMPTY3),
    add("r1", `${PRE} iifname eth1 tcp dport 80 dnat to 10.7.1.80:80`), checks({...EMPTY3, "a-rule-names-web": true}),
    ...reset("r1", PRE, "iifname eth1 tcp dport 8080 dnat to 10.7.1.80"), checks({...EMPTY3, "a-rule-names-web": true, "rule-is-for-8080": true}),
    ...reset("r1", PRE, "iifname eth1 tcp dport 8080 dnat to 10.7.1.80:8080"), checks({...EMPTY3, "a-rule-names-web": true, "rule-is-for-8080": true}),
    ...reset("r1", PRE, "ip daddr 203.0.113.7 tcp dport 8080 dnat to 10.7.1.80:80"), checks(OK3),
    ...reset("r1", PRE, "tcp dport 8080 dnat to 10.7.1.80:80"), checks({...OK3, "only-visitors-forwarded": false}),
    ...reset("r1", PRE, "iifname eth0 tcp dport 8080 dnat to 10.7.1.80:80"), checks({...OK3, "visitor-gets-the-page": false, "only-visitors-forwarded": false}),
    // No port, and the right rule below it: the first one fits.
    ...reset("r1", PRE, "iifname eth1 tcp dport 8080 dnat to 10.7.1.80", "iifname eth1 tcp dport 8080 dnat to 10.7.1.80:80"), checks({...OK3, "visitor-gets-the-page": false}),
    ...reset("r1", PRE, "iifname eth1 tcp dport 8080 dnat to 10.7.1.80:80"), flush("r1", POST), checks({...OK3, "still-shares-address": false}), add("r1", `${POST} oifname eth1 masquerade`),
    on("web", "ip route del default", NONE), checks({...OK3, "visitor-gets-the-page": false}), on("web", "pkill httpd", NONE), checks({...OK3, "visitor-gets-the-page": false, "web-has-its-page": false}),
    on("r1", "nft delete table ip nat", NONE), checks({...EMPTY3, "web-has-its-page": false, "still-shares-address": false, "list-is-there": false}),
  ],
  "9.task": [
    up("nat-task", "not-set-up"), checks(OLD4), ping("pc", "198.51.100.50", "From 10.7.1.1 icmp_seq=1 Destination Net Unreachable"), get("visitor", "203.0.113.2", cannot("203.0.113.2", "timed out")),
    OUT[0], checks({...OLD4, "r1-knows-the-way-out": true}), get("visitor", "203.0.113.2", cannot("203.0.113.2", "refused")), OUT[1], checks(OUTOK), ping("pc", "198.51.100.50", reply("198.51.100.50", 62)),
    add("r1", `${PRE} ${RULE}`), checks({...OUTOK, ...all(ALLRULES)}), get("visitor", "203.0.113.2", cannot("203.0.113.2", "timed out")),
    on("web", "ip route add default via 10.7.1.1", NONE), checks(OK4), get("visitor", "203.0.113.2", /^Welcome to the bookshop\.$/),
    // Part 2.
    add("r1", `${PRE} iifname eth1 tcp dport 81 redirect to :8000`), get("visitor", "203.0.113.2:81", /^Router r1: all is well\.$/), checks(OK4), ["free -m", /Mem:/],
  ],
  "9.task-more": [
    up("nat-task", "not-set-up"), ...OUT, on("web", "ip route add default via 10.7.1.1", NONE),
    // web's port left out, the wrong port outside, the pc in place of web, and the wrong rule above the right one.
    ...reset("r1", PRE, "iifname eth1 tcp dport 80 dnat to 10.7.1.80"), checks({...OK4, "visitor-gets-the-page": false, "rule-names-port-8080": false}),
    ...reset("r1", PRE, "iifname eth1 tcp dport 8080 dnat to 10.7.1.80:8080"), checks({...OK4, "visitor-gets-the-page": false, "rule-is-for-80": false, "rule-names-port-8080": false}),
    ...reset("r1", PRE, "iifname eth1 tcp dport 80 dnat to 10.7.1.10:8080"), checks({...OK4, "visitor-gets-the-page": false, ...all(ALLRULES, false)}),
    add("r1", `${PRE} ${RULE}`), checks({...OK4, "visitor-gets-the-page": false}), ...reset("r1", PRE, RULE), checks(OK4),
    // A forward that does not name the interface catches the pc's own requests.
    ...reset("r1", PRE, "tcp dport 80 dnat to 10.7.1.80:8080"), checks({...OK4, "pc-gets-a-page": false}), get("pc", "198.51.100.50", cannot("198.51.100.50", "timed out")),
    ...reset("r1", PRE, "ip daddr 203.0.113.2 tcp dport 80 dnat to 10.7.1.80:8080"), checks(OK4), ...reset("r1", PRE, RULE),
    // The other side as well, in place of web's gateway: web then sees only r1.
    add("r1", `${POST} oifname eth0 masquerade`), on("web", "ip route del default", NONE), checks({...OK4, "only-outside-changed": false, "web-knows-the-way-back": false}),
    // The wrong side alone, and another right rule.
    ...reset("r1", POST, "oifname eth0 masquerade"), checks({...OK4, "pc-reaches-visitor": false, "pc-gets-a-page": false, "only-outside-changed": false, "rule-for-outside": false, "web-knows-the-way-back": false}),
    on("web", "ip route add default via 10.7.1.1", NONE), ...reset("r1", POST, "ip saddr 10.7.1.0/24 masquerade"), checks({...OK4, "rule-for-outside": false}),
    // Routes on the hosts of others.
    flush("r1", POST), on("isp", "ip route add 10.7.1.0/24 via 203.0.113.2", NONE), checks({...OK4, "isp-knows-no-office": false, "rule-for-outside": false}),
  ],
};
