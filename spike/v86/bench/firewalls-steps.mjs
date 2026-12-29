// The commands that chapter 10 (docs/chapters/firewalls.md) quotes, for first-network.mjs --steps.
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
const SILENT = /^PING [^\n]* 56\(84\) bytes of data\.\n\n--- [\d.]+ ping statistics ---\n1 packets transmitted, 0 received, 100% packet loss, time \d+ms$/;
const add = (host, rule) => on(host, `nft add rule ip ${rule}`, NONE), insert = (host, rule) => on(host, `nft insert rule ip ${rule}`, NONE);
const flush = (host, chain) => on(host, `nft flush chain ip ${chain}`, NONE);
const reset = (host, chain, ...rules) => [flush(host, chain), ...rules.map(r => add(host, `${chain} ${r}`))];
// Take one rule away by its handle, which is read from the list as the learner reads it.
const take = (host, chain, rule) => [`n=$(on ${host} nft -a list chain ip ${chain} | sed -n 's/^[[:space:]]*${rule.replace(/[/"]/g, "\\$&")} # handle //p' | head -n 1); on ${host} nft delete rule ip ${chain} handle $n; echo "gone: $n"`, /^gone: \d+$/];
const above = (host, chain, rule, next) => [`n=$(on ${host} nft -a list chain ip ${chain} | sed -n 's/^[[:space:]]*${next.replace(/[/"]/g, "\\$&")} # handle //p' | head -n 1); on ${host} nft insert rule ip ${chain} handle $n ${rule}; echo "above: $n"`, /^above: \d+$/];
const get = (host, address, want) => on(host, `wget -qO - ${address}`, want);
const page = text => new RegExp(`^${esc(text)}$`);
const cannot = (address, why = "timed out") => new RegExp(`^wget: can't connect to remote host \\(${esc(address)}\\): Connection ${why}$`);
// Lines of tcpdump, with the time and the numbers that change left open.
const lines = (...l) => new RegExp(l.map(x => esc(x).replace(/ID/g, "\\d+")).join("\\n[\\d:.]+ "));
// A table as nft prints it. chain(name, hook, policy, ...rules); with handles, each {...} line ends with its number.
const chain = (name, hook, policy, ...rules) => `\tchain ${name} {\n\t\ttype filter hook ${hook} priority filter; policy ${policy};\n${rules.map(r => `\t\t${r}\n`).join("")}\t}`;
const table = (name, ...chains) => new RegExp("^" + esc(`table ip ${name} {\n${chains.join("\n\n")}\n}`) + "$");
const numbered = (...parts) => new RegExp("^" + parts.map(p => esc(p).replace(/ N$/, " \\d+")).join("\\n") + "$");

const NEW = "/etc/nftables.d/new.conf", PASS = "guard passing", IN = "guard incoming", ST = "shield transit", DOOR = "door entry", ANSWERS = "ct state established,related accept", ECHO = "icmp type echo-request accept";

const OLD1 = {"visitor-gets-the-page": false, "staff-page-is-closed": false, ...all(["stranger-stays-out", "web-has-its-page", "web-has-its-staff-page", "list-is-there", "rule-drops-80"]), "rule-drops-8080": false};
const OK1 = but(OLD1, "visitor-gets-the-page", "staff-page-is-closed", "rule-drops-80", "rule-drops-8080");
const OLD2 = {"pc-gets-the-office-page": false, ...all(["laptop-stays-out", "visitor-stays-out", "visitor-gets-the-page", "web-has-both-pages", "list-is-there", "rule-for-the-laptop", "rule-for-the-office", "rule-for-the-rest"])};
const OK2 = but(OLD2, "pc-gets-the-office-page");
const LAPTOP = "ip saddr 10.7.1.66 drop", OFFICE = "ip saddr 10.7.1.0/24 tcp dport 8080 accept", REST = "tcp dport 8080 drop";
const OLD3 = {"shop-gets-the-prices": false, ...all(["customer-gets-the-page", "customer-stays-out", "supplier-stays-out", "port-80-opens-no-door", "supplier-has-its-page", "list-is-there", "no-rule-for-the-supplier"]), "rule-for-answers": false};
const OK3 = but(OLD3, "shop-gets-the-prices", "rule-for-answers");
const OLD4 = {"monitor-reaches-the-server": false, ...all(["monitor-gets-the-page", "staff-page-is-closed", "server-answers-r1", "server-has-its-staff-page", "list-is-there"]), "rule-for-pings": false};
const OK4 = but(OLD4, "monitor-reaches-the-server", "rule-for-pings");
const NEED = ["visitor-gets-the-page", "visitor-gets-the-timetable", "visitor-pings-the-server", "admin-pings-the-server", "server-gets-a-page", "admin-gets-the-page", "admin-gets-the-admin-page"];
const OLD5 = {...all(NEED, false), ...all(["only-the-admin", "nor-the-office", "test-page-is-closed", "port-80-opens-no-door", "no-rule-for-a-sender-port", "stranger-gets-no-page", "stranger-gets-no-reply", "server-reaches-itself", "server-has-its-pages", "list-is-there"]), "rule-for-the-stranger": false};
const OK5 = all(Object.keys(OLD5));
const STRANGER = "ip saddr 10.7.3.66 drop", ADMIN = "ip saddr 10.7.1.10 tcp dport 8080 accept", LO = "iifname lo accept", WEB = "tcp dport 80 accept";

export const sections = {
  "10.1": [
    up("fw-on-the-way"), get("visitor", "10.0.2.80", page("Welcome to the library.")),
    on("r1", "nft list ruleset", table("guard", chain("incoming", "input", "accept", "tcp dport 80 drop"), chain("passing", "forward", "accept"))),
    get("visitor", "10.0.1.1", cannot("10.0.1.1")), get("r1", "10.0.2.80", page("Welcome to the library.")),
    add("r1", `${PASS} tcp dport 80 drop`), get("visitor", "10.0.2.80", cannot("10.0.2.80")), ping("visitor", "10.0.2.80", reply("10.0.2.80", 63)),
    on("r1", "nft -a list ruleset", numbered("table ip guard { # handle N", "\tchain incoming { # handle N", "\t\ttype filter hook input priority filter; policy accept;", "\t\ttcp dport 80 drop # handle N", "\t}", "",
      "\tchain passing { # handle N", "\t\ttype filter hook forward priority filter; policy accept;", "\t\ttcp dport 80 drop # handle 4", "\t}", "}")),
    on("r1", "nft delete rule ip guard passing handle 9", /^Error: Could not process rule: No such file or directory\ndelete rule ip guard passing handle 9\n +\^$/),
    on("r1", "nft delete rule ip guard passing handle 4", NONE), get("visitor", "10.0.2.80", page("Welcome to the library.")),
    // A table and a list, made as the closed text shows, and a rule that says no in place of dropping.
    on("r1", "nft add table ip mine", NONE), on("r1", `"nft add chain ip mine passing '{ type filter hook forward priority filter; policy accept; }'"`, NONE),
    on("r1", "nft list table ip mine", table("mine", chain("passing", "forward", "accept"))), add("r1", "mine passing tcp dport 80 reject"), get("visitor", "10.0.2.80", cannot("10.0.2.80", "refused")),
  ],
  "10.1-fix": [
    up("fw-wrong-port", "drops-the-page"), checks(OLD1), get("visitor", "10.7.2.80", cannot("10.7.2.80")), get("visitor", "10.7.2.80:8080", page("For staff only.")),
    on("r1", "nft -a list ruleset", numbered("table ip shield { # handle N", "\tchain transit { # handle N", "\t\ttype filter hook forward priority filter; policy accept;", "\t\tip saddr 10.7.1.66 drop # handle N", "\t\ttcp dport 80 drop # handle N", "\t}", "}")),
    ...everywhere(["visitor", "stranger", "r1", "web"], ["wget -qO - 10.0.2.80", "nft add rule ip guard passing tcp dport 80 drop", "nft -a list ruleset", "nft delete rule ip guard passing handle 4"]), checks(OLD1),
    take("r1", ST, "tcp dport 80 drop"), checks(but(OLD1, "visitor-gets-the-page", "rule-drops-80")), add("r1", `${ST} tcp dport 8080 drop`), checks(OK1), get("visitor", "10.7.2.80", page("Welcome to the theatre.")),
  ],
  "10.1-more": [
    // The right rule beside the wrong one, an empty list, and only the new rule in it.
    up("fw-wrong-port", "drops-the-page"), add("r1", `${ST} tcp dport 8080 drop`), checks(but(OK1, "visitor-gets-the-page", "rule-drops-80")),
    flush("r1", ST), checks(but(OLD1, "visitor-gets-the-page", "stranger-stays-out", "rule-drops-80")), add("r1", `${ST} tcp dport 8080 drop`), checks(but(OK1, "stranger-stays-out")),
    // Other right rules: with the interface, with reject, and in another order.
    ...reset("r1", ST, "iifname eth0 tcp dport 8080 drop", LAPTOP), checks(OK1), ...reset("r1", ST, LAPTOP, "tcp dport 8080 reject"), checks(OK1), get("visitor", "10.7.2.80:8080", cannot("10.7.2.80", "refused")),
    ...reset("r1", ST, "tcp dport 80 drop", "tcp dport 8080 drop"), checks(but(OK1, "visitor-gets-the-page", "rule-drops-80")),
    on("r1", "nft delete table ip shield", NONE), checks(but(OLD1, "visitor-gets-the-page", "stranger-stays-out", "rule-drops-80", "list-is-there")),
    on("web", "pkill httpd", NONE), checks(but(OLD1, "staff-page-is-closed", "web-has-its-page", "web-has-its-staff-page", "rule-drops-80", "list-is-there")),
  ],
  "10.2": [
    up("fw-two-rules"), get("kiosk", "10.0.1.80", page("Welcome to the museum.")), get("pc", "10.0.1.80", page("Welcome to the museum.")), ping("kiosk", "10.0.1.80", SILENT),
    on("web", "nft list ruleset", table("guard", chain("incoming", "input", "accept", "tcp dport 80 accept", "ip saddr 10.0.1.66 drop"))),
    insert("web", `${IN} ip saddr 10.0.1.66 drop`), get("kiosk", "10.0.1.80", cannot("10.0.1.80")), get("pc", "10.0.1.80", page("Welcome to the museum.")),
    on("web", "nft -a list ruleset", numbered("table ip guard { # handle N", "\tchain incoming { # handle N", "\t\ttype filter hook input priority filter; policy accept;", "\t\tip saddr 10.0.1.66 drop # handle 4", "\t\ttcp dport 80 accept # handle 2", "\t\tip saddr 10.0.1.66 drop # handle 3", "\t}", "}")),
    // insert with a handle puts the rule above that one, and add with a handle below it.
    insert("web", `${IN} handle 2 tcp dport 22 accept`), add("web", `${IN} handle 2 tcp dport 23 accept`),
    on("web", "nft list ruleset", table("guard", chain("incoming", "input", "accept", "ip saddr 10.0.1.66 drop", "tcp dport 22 accept", "tcp dport 80 accept", "tcp dport 23 accept", "ip saddr 10.0.1.66 drop"))),
    // A second table with a list for the same hook: the packet has to pass both.
    on("web", `"nft add table ip other && nft add chain ip other incoming '{ type filter hook input priority 10; }'"`, NONE), add("web", "other incoming tcp dport 80 drop"), get("pc", "10.0.1.80", cannot("10.0.1.80")),
  ],
  "10.2-fix": [
    up("fw-late-rule", "office-comes-last"), checks(OLD2), get("pc", "10.7.2.80:8080", cannot("10.7.2.80")),
    on("web", "nft -a list ruleset", numbered("table ip door { # handle N", "\tchain entry { # handle N", "\t\ttype filter hook input priority filter; policy accept;", `\t\t${LAPTOP} # handle N`, `\t\t${REST} # handle N`, `\t\t${OFFICE} # handle N`, "\t}", "}")),
    ...everywhere(["pc", "laptop", "r1", "web", "visitor"], ["wget -qO - 10.0.1.80", "ping -c 1 10.0.1.80", "nft insert rule ip guard incoming ip saddr 10.0.1.66 drop", "nft -a list ruleset"]), checks(OLD2),
    take("web", DOOR, REST), checks(but(OK2, "visitor-stays-out", "rule-for-the-rest")), add("web", `${DOOR} ${REST}`), checks(OK2), get("pc", "10.7.2.80:8080", page("For the office only.")),
  ],
  "10.2-more": [
    // The rule for the office at the top lets the laptop in. Above the one that drops port 8080 it is right.
    up("fw-late-rule", "office-comes-last"), insert("web", `${DOOR} ${OFFICE}`), checks(but(OK2, "laptop-stays-out")), take("web", DOOR, OFFICE), checks(OLD2),
    above("web", DOOR, OFFICE, REST), checks(OK2),
    // The rule of the laptop moved to the top again, a list without it, and one without the office.
    ...reset("web", DOOR, OFFICE, LAPTOP, REST), checks(but(OK2, "laptop-stays-out")), insert("web", `${DOOR} ${LAPTOP}`), checks(OK2),
    ...reset("web", DOOR, OFFICE, REST), checks(but(OK2, "laptop-stays-out", "rule-for-the-laptop")), ...reset("web", DOOR, LAPTOP, REST), checks(but(OLD2, "rule-for-the-office")),
  ],
  "10.2-last": [
    up("fw-late-rule", "office-comes-last"), ...reset("web", DOOR, LAPTOP, OFFICE, "drop"), checks(but(OK2, "visitor-gets-the-page", "rule-for-the-rest")), ...reset("web", DOOR, LAPTOP, "tcp dport 8080 accept", REST), checks(but(OK2, "visitor-stays-out", "rule-for-the-office")),
    ...reset("web", DOOR, WEB, LAPTOP, REST, OFFICE), checks(but(OLD2, "laptop-stays-out")),
    on("web", "nft delete table ip door", NONE), checks(but(OK2, "laptop-stays-out", "visitor-stays-out", "list-is-there", "rule-for-the-laptop", "rule-for-the-office", "rule-for-the-rest")),
  ],
  "10.3": [
    up("fw-office-out"), get("pc", "10.0.2.80", cannot("10.0.2.80")), on("r1", "nft list ruleset", table("guard", chain("passing", "forward", "drop", 'iifname "eth0" accept'))),
    on("r1", "tcpdump -n -i any -c 3 icmp", lines("eth0  In  IP 10.0.1.10 > 10.0.2.80: ICMP echo request, id ID, seq 1, length 64", "eth1  Out IP 10.0.1.10 > 10.0.2.80: ICMP echo request, id ID, seq 1, length 64", "eth1  In  IP 10.0.2.80 > 10.0.1.10: ICMP echo reply, id ID, seq 1, length 64")),
    add("r1", `${PASS} ${ANSWERS}`), get("pc", "10.0.2.80", page("Welcome to the printing house.")), ping("web", "10.0.1.10", SILENT),
    on("r1", "nft list ruleset", table("guard", chain("passing", "forward", "drop", 'iifname "eth0" accept', ANSWERS))),
  ],
  "10.3-fix": [
    up("fw-no-answers", "no-answers"), checks(OLD3), get("shop", "10.7.1.20", cannot("10.7.1.20")),
    on("shop", "tcpdump -n -c 2 icmp", lines("IP 10.7.1.80 > 10.7.1.20: ICMP echo request, id ID, seq 1, length 64", "IP 10.7.1.20 > 10.7.1.80: ICMP echo reply, id ID, seq 1, length 64")),
    on("shop", "nft list ruleset", table("door", chain("entry", "input", "drop", "tcp dport 80 accept"))),
    ...everywhere(["shop", "supplier", "customer"], ["wget -qO - 10.0.2.80", "tcpdump -n -i any -c 3 icmp", "nft add rule ip guard passing ct state established,related accept", "ping -c 1 10.0.1.10"]), checks(OLD3),
    add("shop", `${DOOR} ${ANSWERS}`), checks(OK3), get("shop", "10.7.1.20", page("Prices: tyre 12, bell 3, lamp 9.")),
  ],
  "10.3-more": [
    // Rules that let in more than answers: the port, the supplier, both, everybody, and the state new.
    up("fw-no-answers", "no-answers"), add("shop", `${DOOR} tcp sport 80 accept`), checks(but(OLD3, "shop-gets-the-prices", "port-80-opens-no-door", "no-rule-for-the-supplier")),
    ...reset("shop", DOOR, WEB, "ip saddr 10.7.1.20 accept"), checks(but(OLD3, "shop-gets-the-prices", "supplier-stays-out", "no-rule-for-the-supplier")),
    ...reset("shop", DOOR, WEB, "ip saddr 10.7.1.20 tcp sport 80 accept"), checks(but(OLD3, "shop-gets-the-prices", "no-rule-for-the-supplier")), add("shop", `${DOOR} ${ANSWERS}`), checks(but(OK3, "no-rule-for-the-supplier")), ...reset("shop", DOOR, WEB, "ip saddr 10.7.1.20 tcp sport 80 ct state new,established accept"), checks(but(OK3, "no-rule-for-the-supplier")),
    ...reset("shop", DOOR, WEB, "ct state new,established,related accept"), checks(but(OK3, "customer-stays-out", "supplier-stays-out", "port-80-opens-no-door")),
  ],
  "10.3-last": [
    // Other right rules, one without port 80, one for pings alone, and no table.
    up("fw-no-answers", "no-answers"), ...reset("shop", DOOR, "ct state established accept", WEB), checks(OK3), ...reset("shop", DOOR, "ct state != new accept", WEB), checks(OK3), ...reset("shop", DOOR, "ct direction reply accept", WEB), checks(OK3), ...reset("shop", DOOR, WEB, "tcp dport 80 ct state established,related accept"), checks(but(OLD3, "rule-for-answers")),
    ...reset("shop", DOOR, ANSWERS), checks(but(OK3, "customer-gets-the-page")), ...reset("shop", DOOR, WEB, "ip protocol icmp accept"), checks(OLD3),
    on("shop", "nft delete table ip door", NONE), checks(but(OLD3, "shop-gets-the-prices", "customer-stays-out", "supplier-stays-out", "port-80-opens-no-door", "list-is-there")),
  ],
  "10.4": [
    up("fw-only-listed"), get("web", "127.0.0.1:8080", cannot("127.0.0.1")), get("visitor", "10.0.1.80", page("Welcome to the concert hall.")), get("visitor", "10.0.1.80:8080", cannot("10.0.1.80")), ping("web", "10.0.1.50", reply("10.0.1.50", 64)),
    on("web", "nft list ruleset", table("guard", chain("incoming", "input", "drop", ANSWERS, WEB))), ping("visitor", "10.0.1.80", SILENT), ping("web", "127.0.0.1", SILENT),
    add("web", `${IN} ${LO}`), get("web", "127.0.0.1:8080", page("All programs run.")), get("visitor", "10.0.1.80:8080", cannot("10.0.1.80")), add("web", `${IN} ${ECHO}`), ping("visitor", "10.0.1.80", reply("10.0.1.80", 64)),
    on("web", "nft list ruleset", table("guard", chain("incoming", "input", "drop", ANSWERS, WEB, 'iifname "lo" accept', ECHO))),
  ],
  "10.4-fix": [
    up("fw-no-ping", "no-pings"), checks(OLD4), ping("monitor", "10.7.2.80", SILENT), get("monitor", "10.7.2.80", page("Welcome to the station.")),
    ["on server 'timeout 7 tcpdump -n icmp 2>/dev/null'", NONE],
    on("r1", "tcpdump -n -i any -c 2 icmp", lines("eth0  In  IP 10.7.1.10 > 10.7.2.80: ICMP echo request, id ID, seq 1, length 64", "eth0  In  IP 10.7.1.10 > 10.7.2.80: ICMP echo request, id ID, seq 1, length 64")),
    on("r1", "nft list ruleset", table("shield", chain("transit", "forward", "drop", ANSWERS, WEB))), on("server", "nft list ruleset", table("door", chain("entry", "input", "drop", 'iifname "lo" accept', ANSWERS, ECHO, WEB, "tcp dport 8080 accept"))),
    ...everywhere(["monitor", "r1", "server"], ["wget -qO - 127.0.0.1:8080", "nft add rule ip guard incoming iifname lo accept", "nft add rule ip guard incoming icmp type echo-request accept", "ping -c 1 10.0.1.80"]), checks(OLD4),
    add("server", `${DOOR} ${ECHO}`), checks(OLD4), add("r1", `${ST} ${ECHO}`), checks(OK4), ping("monitor", "10.7.2.80", reply("10.7.2.80", 63)),
  ],
  "10.4-more": [
    up("fw-no-ping", "no-pings"), add("r1", `${ST} ip saddr 10.7.1.10 accept`), checks(but(OLD4, "monitor-reaches-the-server", "staff-page-is-closed")),
    ...reset("r1", ST, ANSWERS, ECHO), checks(but(OK4, "monitor-gets-the-page")), ...reset("r1", ST, ANSWERS, WEB, "ip protocol icmp accept"), checks(OK4), ...reset("r1", ST, ANSWERS, WEB, `ip saddr 10.7.1.10 ${ECHO}`), checks(OK4),
    ...reset("r1", ST, ANSWERS, WEB, "icmp type echo-reply accept"), checks(OLD4), ...reset("r1", ST, ANSWERS, WEB, `iifname eth1 ${ECHO}`), checks(but(OLD4, "rule-for-pings")),
    ...reset("r1", ST, "iifname eth0 accept", ANSWERS), checks(but(OLD4, "monitor-reaches-the-server", "staff-page-is-closed")),
    on("r1", "nft delete table ip shield", NONE), checks(but(OLD4, "monitor-reaches-the-server", "staff-page-is-closed", "list-is-there")), flush("server", DOOR), checks({...all(Object.keys(OLD4), false), "staff-page-is-closed": true}),
  ],
  "10.task": [
    up("fw-task", "only-begun"), checks(OLD5), get("visitor", "10.7.1.80", cannot("10.7.1.80")), on("server", "nft list ruleset", table("guard", chain("incoming", "input", "drop", 'iifname "lo" accept'))),
    add("server", `${IN} ${ANSWERS}`), add("server", `${IN} ${STRANGER}`), add("server", `${IN} ${ECHO}`), add("server", `${IN} ${WEB}`), add("server", `${IN} ${ADMIN}`), checks(OK5),
    get("visitor", "10.7.1.80", page("Welcome to the bus company.")), get("visitor", "10.7.1.80/times.txt", /^Buses from the market square\n[^]*\nThis is the last line\.$/), get("admin", "10.7.1.80:8080", page("For the admin only.")), get("server", "10.7.3.50", page("News of the day.")),
    ["free -m", /Mem:/],
    // Part 2: the file has a mistake, and nft says where. The rules stay as they are.
    on("server", `nft -c -f ${NEW}`, /^\/etc\/nftables\.d\/new\.conf:8:21-21: Error: syntax error, unexpected newline\n\t\ttcp dport 80 acept\n\t\t +\^$/), on("server", `nft --check -f ${NEW}`, "acept"),
    on("server", `sed -i s/acept/accept/ ${NEW}`, NONE), on("server", `nft -c -f ${NEW}`, NONE),
    on("server", "nft list ruleset", table("guard", chain("incoming", "input", "drop", 'iifname "lo" accept', ANSWERS, STRANGER, ECHO, WEB, ADMIN))),
  ],
  "10.task-more": [
    // Without related, the long page stops. This network has not heard of the narrow line yet, so it is the first check.
    up("fw-task", "only-begun"), ...["ct state established accept", STRANGER, ECHO, WEB, ADMIN].map(r => add("server", `${IN} ${r}`)), checks(but(OK5, "visitor-gets-the-timetable")),
    on("visitor", "'timeout 10 wget -qO - 10.7.1.80/times.txt; echo stopped'", /^stopped$/),
    // The stranger last: the rules above let it in.
    ...reset("server", IN, LO, ANSWERS, ECHO, WEB, ADMIN, STRANGER), checks(but(OK5, "stranger-gets-no-page", "stranger-gets-no-reply")), take("server", IN, STRANGER), insert("server", `${IN} ${STRANGER}`), checks(OK5),
  ],
  "10.task-wide": [
    // Port 8080 for everybody and for the office, everything for the admin, and everything for everybody.
    up("fw-task", "only-begun"), ...reset("server", IN, LO, ANSWERS, STRANGER, ECHO, WEB, "tcp dport 8080 accept"), checks(but(OK5, "only-the-admin", "nor-the-office", "port-80-opens-no-door")),
    ...reset("server", IN, LO, ANSWERS, STRANGER, ECHO, WEB, "ip saddr 10.7.1.0/24 tcp dport 8080 accept"), checks(but(OK5, "nor-the-office")),
    ...reset("server", IN, LO, ANSWERS, STRANGER, ECHO, WEB, "ip saddr 10.7.1.10 accept"), checks(but(OK5, "test-page-is-closed")),
    ...reset("server", IN, "accept"), checks(but(OK5, "only-the-admin", "nor-the-office", "test-page-is-closed", "port-80-opens-no-door", "stranger-gets-no-page", "stranger-gets-no-reply", "rule-for-the-stranger")),
  ],
  "10.task-less": [
    // Each rule left out, and the first one lost.
    up("fw-task", "only-begun"), ...reset("server", IN, LO, STRANGER, ECHO, WEB, ADMIN), checks(but(OK5, "server-gets-a-page", "visitor-gets-the-timetable")),
    ...reset("server", IN, LO, ANSWERS, STRANGER, WEB, ADMIN), checks(but(OK5, "visitor-pings-the-server", "admin-pings-the-server")), ...reset("server", IN, ANSWERS, STRANGER, ECHO, WEB, ADMIN), checks(but(OK5, "server-reaches-itself")),
    // Whoever sends from port 80, and pings from the visitor only.
    ...reset("server", IN, LO, STRANGER, "ip protocol icmp accept", WEB, ADMIN, "tcp sport 80 accept"), checks(but(OK5, "port-80-opens-no-door", "no-rule-for-a-sender-port")), ...reset("server", IN, LO, STRANGER, ECHO, WEB, ADMIN, "ip saddr 10.7.3.50 tcp sport 80 accept", ANSWERS), checks(but(OK5, "no-rule-for-a-sender-port")), ...reset("server", IN, LO, ANSWERS, STRANGER, `ip saddr 10.7.3.50 ${ECHO}`, WEB, ADMIN), checks(but(OK5, "admin-pings-the-server")),
    // Every ICMP message in place of pings and related does as well.
    ...reset("server", IN, LO, "ct state established accept", STRANGER, "ip protocol icmp accept", WEB, ADMIN), checks(OK5),
  ],
};
