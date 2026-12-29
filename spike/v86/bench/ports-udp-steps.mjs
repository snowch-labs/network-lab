// The commands that chapter 12 (docs/chapters/ports-udp.md) quotes, for first-network.mjs --steps.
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
const q = command => `'${command}'`;
const send = (host, text, address, port, want = NONE) => on(host, q(`echo ${text} | nc -u -w 1 ${address} ${port}`), want);
const exactly = text => new RegExp(`^${esc(text)}$`);
// Lines of tcpdump, with the time and a sender's own port left open.
const lines = (...l) => new RegExp(l.map(x => esc(x).replace(/PORT/g, "\\d+")).join("\\n[\\d:.]+ "));
// Lines of ss: the words, with any number of spaces between them, and a number for each ~.
const table = (...rows) => new RegExp("^" + rows.map(r => r.split(" ").map(w => esc(w).replace(/~/g, "\\d+")).join(" +")).join(" *\\n") + " *$");
const HEAD = "State Recv-Q Send-Q Local Address:Port Peer Address:Port Process";
const waits = (at, program) => `UNCONN 0 0 ${at} 0.0.0.0:*${program ? ` users:(("${program}",pid=~,fd=~))` : ""}`;
const row = (at, program) => new RegExp(`UNCONN +0 +0 +${esc(at)} +0\\.0\\.0\\.0:\\*${program ? ` +users:\\(\\("${program}",pid=\\d+,fd=\\d+\\)\\)` : " *(?:\\n|$)"}`);
const file = (...l) => new RegExp("^" + l.map(x => `\\d\\d:\\d\\d:\\d\\d ${esc(x)}`).join("\\n") + "$");
const refused = address => new RegExp(`^(?:;; communications error to ${esc(address)}#53: connection refused\\n){3};; no servers could be reached$`);
const sed = (host, from, to, f) => on(host, `sed -i s/${from}/${to}/ ${f}`, NONE);
const add = (host, rule) => on(host, `nft add rule ip ${rule}`, NONE), flush = (host, chain) => on(host, `nft flush chain ip ${chain}`, NONE);
const list = (name, chain, policy, ...rules) => exactly(`table ip ${name} {\n\tchain ${chain} {\n\t\ttype filter hook forward priority filter; policy ${policy};\n${rules.map(r => `\t\t${r}\n`).join("")}\t}\n}`);

const THERMO = "/etc/sensor/thermometer.conf", DOORCONF = "/etc/sensor/door.conf", NS = "/etc/dnsmasq.d/office.conf", GATE = "/etc/gate/gate.conf", ST = "shield transit";
const EST = "ct state established,related accept", ECHO = "icmp type echo-request accept";
const again = host => on(host, q("pkill dnsmasq; dnsmasq"), NONE);

const OLD1 = {"climate-gets-temperatures": false, "doors-gets-the-door": true, "both-programs-wait": true, "thermometer-sends-to-6002": true, "thermometer-sends-to-6001": false};
const OK1 = but(OLD1, "climate-gets-temperatures", "thermometer-sends-to-6002", "thermometer-sends-to-6001");
const OLD2 = {"pc-gets-the-address": false, "ns-gets-the-address": true, "dnsmasq-runs": true, "file-has-the-name": true, "file-has-the-office": false, "file-has-itself": true};
const OK2 = but(OLD2, "pc-gets-the-address", "file-has-the-office");
const OLD3 = {"readings-arrive": false, "setup-is-closed": true, "setup-is-closed-to-the-freezer": true, "logger-has-both-programs": true, "freezer-reaches-the-logger": true, "r1-is-as-it-was": true, "r2-drops-the-rest": true, "rule-for-udp": false};
const OK3 = but(OLD3, "readings-arrive", "rule-for-udp");
const OLD4 = {"lilies-arrive": false, "roses-arrive": true, "sales-waits-at-6001": true, "server-has-names-and-prices": true, "file-has-a-port": false, "file-has-the-tills-port": false};
const OK4 = all(Object.keys(OLD4));
const OLD5 = {"gate-waits-at-all": true, "desk-gets-an-answer": false, "desk-has-opened-the-gate": false, "camera-is-closed": true, "depot-has-its-programs": true, "r1-drops-the-rest": true, "gate-waits-in-the-yard": false, "file-has-the-yard": false, "rule-for-the-gate": false, "opened-from-elsewhere": false};
const OK5 = but(OLD5, "desk-gets-an-answer", "desk-has-opened-the-gate", "gate-waits-in-the-yard", "file-has-the-yard", "rule-for-the-gate");
const FILTER = "tcpdump -n -q -c 3 udp and not port 6001 and not port 53", LILIES = "IP 10.7.1.30.PORT > 10.7.1.80.6014: UDP, length 12";

export const sections = {
  "12.1": [
    ["stty cols 80", NONE], up("ports-two-programs"), send("pc", "soup for the kitchen", "10.0.1.80", 5002, exactly("Bar: I have it.")), send("pc", "tea", "10.0.1.80", 5001, exactly("Kitchen: I have it.")),
    on("cafe", "cat /srv/bar.txt", file("10.0.1.10: soup for the kitchen")), on("cafe", "cat /srv/kitchen.txt", file("10.0.1.10: tea")),
    on("pc", "wget -qO - 10.0.1.80:5002", exactly("wget: can't connect to remote host (10.0.1.80): Connection refused")),
    [`(sleep 2; on pc 'echo soup for the kitchen | nc -u -w 1 10.0.1.80 5002' >/dev/null) & on cafe timeout 15 tcpdump -n -c 2 udp`, lines("IP 10.0.1.10.PORT > 10.0.1.80.5002: UDP, length 21", "IP 10.0.1.80.5002 > 10.0.1.10.PORT: UDP, length 16")],
    // The numbers that Linux takes a sender's port from, and who may wait below 1024.
    on("pc", "sysctl net.ipv4.ip_local_port_range net.ipv4.ip_unprivileged_port_start", /= 32768\s60999\n.*= 1024$/),
  ],
  "12.1-fix": [
    up("ports-wrong-program", "wrong-port"), checks(OLD1), on("server", "tcpdump -n -c 4 udp", lines("IP 10.7.1.30.PORT > 10.7.1.80.6002: UDP, length 12", "IP 10.7.1.20.PORT > 10.7.1.80.6002: UDP, length 15")), on("server", "cat /srv/doors.txt", /10\.7\.1\.20: temperature 21/),
    on("server", "cat /srv/climate.txt", NONE), on("thermometer", `cat ${THERMO}`, exactly("# The port on the server where the thermometer sends its messages\nport=6002")),
    ...everywhere(["thermometer", "door", "server"], ["echo soup for the kitchen | nc -u -w 1 10.0.1.80 5002", "echo tea | nc -u -w 1 10.0.1.80 5001", "cat /srv/bar.txt", "wget -qO - 10.0.1.80:5002"]), checks(OLD1),
    sed("thermometer", "6002", "6001", THERMO), checks(OK1), on("server", "cat /srv/climate.txt", file("10.7.1.20: temperature 21").source.slice(0, -1)),
  ].map(s => typeof s[1] === "string" && s[1].startsWith("^") ? [s[0], new RegExp(s[1])] : s),
  "12.1-more": [
    // Another wrong port, no port at all, the door's file, a temperature sent by hand, and a program stopped.
    up("ports-wrong-program", "wrong-port"), send("thermometer", "temperature 21", "10.7.1.80", 6001), ["sleep 1", NONE], checks(OLD1),
    sed("thermometer", "6002", "6003", THERMO), checks(but(OLD1, "thermometer-sends-to-6002")), sed("thermometer", "port", "PORT", THERMO), checks(but(OLD1, "thermometer-sends-to-6002")),
    sed("door", "6002", "6001", DOORCONF), checks(but(OLD1, "thermometer-sends-to-6002", "doors-gets-the-door")), on("server", "pkill climate", NONE), checks({...all(Object.keys(OLD1), false)}),
  ],
  "12.2": [
    ["stty cols 80", NONE], up("ports-one-address"), on("ns", "ss -lun", table(HEAD, waits("10.0.1.53:53"))), on("ns", "dig +short @127.0.0.1 www.shop.test", refused("127.0.0.1")),
    on("pc", "dig +short @10.0.1.53 www.shop.test", exactly("10.0.1.80")), on("ns", "dig +short @10.0.1.53 www.shop.test", exactly("10.0.1.80")), on("ns", "ss -lunp", table(HEAD, waits("10.0.1.53:53", "dnsmasq"))),
    on("ns", "ss -ltn", /LISTEN +0 +\d+ +10\.0\.1\.53:53 +0\.0\.0\.0:\* *\nLISTEN +0 +\d+ +\*:80 +\*:\* *$/), on("pc", "wget -qO - 10.0.1.53", exactly("This is ns.")), on("ns", "wget -qO - 127.0.0.1", exactly("This is ns.")),
    // The message that dig calls "connection refused".
    [`(sleep 2; on pc dig +short +tries=1 @10.0.1.53 -p 5353 www.shop.test >/dev/null) & on ns timeout 15 tcpdump -n -c 1 icmp`, "IP 10.0.1.53 > 10.0.1.10: ICMP 10.0.1.53 udp port 5353 unreachable, length"],
  ],
  "12.2-fix": [
    up("ports-only-itself", "only-itself"), checks(OLD2), on("pc", "dig +short @10.7.1.53 www.office.test", refused("10.7.1.53")), on("ns", "dig +short @127.0.0.1 www.office.test", exactly("10.7.1.80")),
    on("ns", "ss -lunp", row("127.0.0.1:53", "dnsmasq")), on("ns", `cat ${NS}`, exactly("listen-address=127.0.0.1\nbind-interfaces\nhost-record=www.office.test,10.7.1.80\nlocal=/office.test/")),
    ...everywhere(["pc", "ns", "web"], ["dig +short @127.0.0.1 www.shop.test", "dig +short @10.0.1.53 www.shop.test", "ss -lunp", "ss -ltn", "wget -qO - 10.0.1.53"]), checks(OLD2),
    sed("ns", "127.0.0.1", "127.0.0.1,10.7.1.53", NS), checks(but(OLD2, "file-has-the-office")), again("ns"), checks(OK2),
    on("ns", "ss -lun", /127\.0\.0\.1:53 .*\n.* 10\.7\.1\.53:53 /), on("pc", "dig +short @10.7.1.53 www.office.test", exactly("10.7.1.80")),
  ],
  "12.2-more": [
    // Only the address in the office, every address, no line at all, an address that ns does not have, and no program.
    up("ports-only-itself", "only-itself"), sed("ns", "127.0.0.1", "10.7.1.53", NS), again("ns"), checks(but(OK2, "ns-gets-the-address", "file-has-itself")),
    on("ns", "dnsmasq", "Address already in use"), sed("ns", "10.7.1.53", "0.0.0.0", NS), again("ns"), checks(OK2), on("ns", "ss -lun", row("0.0.0.0:53")), on("ns", `sed -i /listen/d ${NS}`, NONE), again("ns"), checks(OK2),
    on("ns", `${q(`echo listen-address=10.7.1.54 >> ${NS}; pkill dnsmasq; dnsmasq`)}`, "failed to create listening socket for 10.7.1.54: Cannot assign requested address"), checks({...all(Object.keys(OLD2), false), "file-has-the-name": true}),
  ],
  "12.3": [
    up("udp-through-a-firewall"), send("shop", "fire", "10.0.2.80", 5001), on("guard", "cat /srv/alarm.txt", NONE), on("r1", "nft list ruleset", list("guard", "passing", "accept", "udp dport 5001 drop")),
    [`(sleep 2; on shop 'echo fire | nc -u -w 1 10.0.2.80 5001') & on r1 timeout 6 tcpdump -n -i any udp`, /eth0 +In +IP 10\.0\.1\.10\.\d+ > 10\.0\.2\.80\.5001: UDP, length 5\n\n?1 packet captured/],
    flush("r1", "guard passing"), send("shop", "fire", "10.0.2.80", 5001), on("guard", "cat /srv/alarm.txt", file("10.0.1.10: fire")), on("guard", "pkill alarm", NONE), send("shop", "fire", "10.0.2.80", 5001), on("guard", "cat /srv/alarm.txt", file("10.0.1.10: fire")),
    // dig sends its question three times, five seconds apart, before it gives up.
    add("r1", "guard passing udp dport 53 drop"), ["t=$(date +%s); on shop dig +short @10.0.2.80 www.shop.test; echo took $(($(date +%s) - t)) seconds", /^(?:;; communications error to 10\.0\.2\.80#53: timed out\n){3};; no servers could be reached\ntook (?:1[5-9]|2\d) seconds$/],
  ],
  "12.3-fix": [
    up("udp-wrong-rule", "tcp-in-place-of-udp"), checks(OLD3), on("logger", "cat /srv/readings.txt", NONE),
    on("r1", "tcpdump -n -i any -c 2 udp", lines("eth0  In  IP 10.7.1.20.PORT > 10.7.3.80.6001: UDP, length 9", "eth1  Out IP 10.7.1.20.PORT > 10.7.3.80.6001: UDP, length 9")),
    on("r2", "tcpdump -n -i any -c 2 udp", lines("eth0  In  IP 10.7.1.20.PORT > 10.7.3.80.6001: UDP, length 9", "eth0  In  IP 10.7.1.20.PORT > 10.7.3.80.6001: UDP, length 9")),
    on("r1", "nft list ruleset", list("shield", "transit", "drop", EST, ECHO, "udp dport 6001 accept")), on("r2", "nft list ruleset", list("shield", "transit", "drop", EST, ECHO, "tcp dport 6001 accept")),
    ...everywhere(["freezer", "r1", "r2", "logger"], ["echo fire | nc -u -w 1 10.0.2.80 5001", "cat /srv/alarm.txt", "nft flush chain ip guard passing", "pkill alarm"]), checks(OLD3),
    add("r2", `${ST} udp dport 6001 accept`), checks(OK3), on("logger", "cat /srv/readings.txt", "10.7.1.20: minus 18"),
  ],
  "12.3-more": [
    // Rules that let in more, a rule for the wrong interface, other right rules, and the lists lost.
    up("udp-wrong-rule", "tcp-in-place-of-udp"), add("r2", `${ST} ip protocol udp accept`), checks(but(OK3, "setup-is-closed", "rule-for-udp")),
    flush("r2", ST), add("r2", `${ST} accept`), checks(but(OK3, "setup-is-closed", "rule-for-udp")), flush("r2", ST), add("r2", `${ST} iifname eth1 udp dport 6001 accept`), checks(but(OLD3, "freezer-reaches-the-logger", "rule-for-udp")),
    add("r2", `${ST} ${ECHO}`), add("r2", `${ST} ${EST}`), add("r2", `${ST} ip saddr 10.7.1.20 udp dport 6001 accept`), checks(OK3), on("r2", "nft delete table ip shield", NONE), checks(but(OK3, "setup-is-closed", "r2-drops-the-rest", "rule-for-udp")),
    flush("r1", ST), checks(but(OLD3, "setup-is-closed", "freezer-reaches-the-logger", "r1-is-as-it-was", "r2-drops-the-rest")),
  ],
  "12.3-both": [
    // The right rule on r1 as well, where it changes nothing. Then a wide rule on r1, and one for the freezer on r2.
    up("udp-wrong-rule", "tcp-in-place-of-udp"), add("r1", `${ST} udp dport 6001 accept`), checks(OLD3), add("r2", `${ST} udp dport 6001 accept`), checks(OK3),
    add("r1", `${ST} ip protocol udp accept`), add("r2", `${ST} ip saddr 10.7.1.20 accept`), checks(but(OK3, "setup-is-closed-to-the-freezer")),
    // The guard says that nobody listens, and nc keeps it to itself.
    up("udp-through-a-firewall"), flush("r1", "guard passing"), on("guard", "pkill alarm", NONE), [`(sleep 2; on shop 'echo fire | nc -u -w 1 10.0.2.80 5001') & on r1 timeout 15 tcpdump -n -c 1 icmp`, "ICMP 10.0.2.80 udp port 5001 unreachable"],
  ],
  "12.4": [
    up("ports-two-tills"), on("server", "tcpdump -n -c 2 host 10.0.1.10 and port 5001", lines("IP 10.0.1.10.PORT > 10.0.1.80.5001: UDP, length 11", "IP 10.0.1.80.5001 > 10.0.1.10.PORT: UDP, length 3")),
    on("server", "tcpdump -n -c 3 dst port 5001", lines(...Array(3).fill("IP 10.0.1.TILL.PORT > 10.0.1.80.5001: UDP, length LEN")).source.replace(/TILL/g, "[12]0").replace(/LEN/g, "1[01]")), on("server", "tcpdump -n -c 4 not port 5001", /(?:ICMP echo re\w+, [^\n]*\n[^\n]*){4}/),
    on("server", "tcpdump -n -c 2 src host 10.0.1.20 and udp", /(?:IP 10\.0\.1\.20\.\d+ > 10\.0\.1\.80\.5001: UDP, length 10\n[^\n]*){2}/), on("server", "tcpdump -n -c 4 icmp or port 5001", /4 packets captured/),
    on("server", "tcpdump -n -c 1 prot 5001", exactly("tcpdump: can't parse filter expression: syntax error")), on("server", "tail -n 2 /srv/sales.txt", /10\.0\.1\.[12]0: (?:bread 3\.20|milk 1\.10)/),
  ].map(s => typeof s[1] === "string" && s[1].includes("[12]0") ? [s[0], new RegExp(s[1])] : s),
  "12.4-fix": [
    up("ports-lost-till", "odd-port"), checks(OLD4), on("server", "tcpdump -n -q -c 20", /20 packets captured/), on("server", "cat /srv/sales.txt", /^(?!.*lilies)[^]*roses 12\.00/), on("server", FILTER, lines(LILIES, LILIES, LILIES)),
    on("server", "tcpdump -n -q -c 1 src host 10.7.1.30 and udp", lines(LILIES)), on("server", "tcpdump -n -c 1 icmp and host 10.7.1.30", "IP 10.7.1.80 > 10.7.1.30: ICMP 10.7.1.80 udp port 6014 unreachable, length 48"),
    ...everywhere(["server", "till-1", "till-2", "till-3"], ["tcpdump -n -c 2 host 10.0.1.10 and port 5001", "tcpdump -n -c 3 dst port 5001", "tcpdump -n -c 4 not port 5001"]), checks(OLD4),
    on("server", q("echo 6014 > /etc/sales/second-port"), NONE), checks(OK4), on("server", "ss -lunp", row("0.0.0.0:6014", "sales")), ["free -m", /Mem:/],
  ],
  "12.4-more": [
    // A wrong port, the port that is taken, the word port beside the number, and a rule that sends the packets to the other port.
    up("ports-lost-till", "odd-port"), on("server", q("echo 6041 > /etc/sales/second-port"), NONE), checks(but(OLD4, "file-has-a-port")), on("server", q("echo 6001 > /etc/sales/second-port"), NONE), checks(but(OLD4, "file-has-a-port")),
    on("server", q("echo port 6014 > /etc/sales/second-port"), NONE), checks(but(OK4, "file-has-the-tills-port")), on("server", q("echo none > /etc/sales/second-port"), NONE), ["sleep 3", NONE], checks(OLD4),
    on("server", `"nft add table ip nat && nft add chain ip nat prerouting '{ type nat hook prerouting priority -100; }' && nft add rule ip nat prerouting udp dport 6014 redirect to :6001"`, NONE), checks(but(OK4, "file-has-a-port", "file-has-the-tills-port")),
    on("server", "pkill sales", NONE), checks(but(OLD4, "roses-arrive", "sales-waits-at-6001")),
  ],
  "12.task": [
    up("ports-task", "gate-shut"), checks(OLD5), send("desk", "open", "10.7.2.80", 6077), on("depot", "ss -lunp", row("127.0.0.1:6077", "gate")), on("depot", `cat ${GATE}`, exactly("# The program gate reads this file when it starts.\naddress=127.0.0.1")),
    on("r1", "nft list ruleset", list("shield", "transit", "drop", EST, ECHO, "udp dport 6021 accept")), sed("depot", "127.0.0.1", "10.7.2.80", GATE), checks(but(OLD5, "file-has-the-yard")), on("depot", "pkill gate", NONE), checks(but(OLD5, "gate-waits-in-the-yard", "file-has-the-yard")),
    on("depot", "ss -lunp", row("10.7.2.80:6077", "gate")), send("desk", "open", "10.7.2.80", 6077), add("r1", `${ST} udp dport 6077 accept`), checks(but(OK5, "desk-has-opened-the-gate")),
    send("desk", "open", "10.7.2.80", 6077, exactly("The gate is open.")), checks(OK5), ["free -m", /Mem:/],
    // Part 2: one word for all ports of a range.
    on("depot", "tcpdump -n -c 2 portrange 6000-6099", lines("IP 10.7.2.20.PORT > 10.7.2.80.6021: UDP, length 10", "IP 10.7.2.80.6021 > 10.7.2.20.PORT: UDP, length 3")),
  ],
  "12.task-more": [
    // Every address, another word, the gate opened from the depot itself and from r1, too wide a rule, and an address that the depot does not have.
    up("ports-task", "gate-shut"), send("depot", "open", "127.0.0.1", 6077, exactly("The gate is open.")), checks(but(OLD5, "opened-from-elsewhere")), sed("depot", "127.0.0.1", "0.0.0.0", GATE), on("depot", "pkill gate", NONE), ["sleep 2", NONE], send("r1", "open", "10.7.2.80", 6077, exactly("The gate is open.")),
    checks(but(OLD5, "opened-from-elsewhere", "gate-waits-in-the-yard", "file-has-the-yard")), add("r1", `${ST} ip protocol udp accept`), send("desk", "Open", "10.7.2.80", 6077, exactly("I do not know this word.")), checks(but(OK5, "desk-has-opened-the-gate", "camera-is-closed", "rule-for-the-gate", "opened-from-elsewhere")),
    flush("r1", ST), checks(but(OLD5, "opened-from-elsewhere", "gate-waits-in-the-yard", "file-has-the-yard", "r1-drops-the-rest")), sed("depot", "0.0.0.0", "10.7.2.81", GATE), on("depot", "pkill gate", NONE), checks(but(OLD5, "gate-waits-at-all", "opened-from-elsewhere", "r1-drops-the-rest")),
  ],
  "12.task-list": [
    // The rule for the lights twice does no harm. The list written again without the rule for answers does.
    up("ports-task", "gate-shut"), sed("depot", "127.0.0.1", "10.7.2.80", GATE), on("depot", "pkill gate", NONE), add("r1", `${ST} udp dport 6021 accept`), add("r1", `${ST} udp dport 6077 accept`), ["sleep 2", NONE], send("desk", "open", "10.7.2.80", 6077, exactly("The gate is open.")), checks(OK5),
    flush("r1", ST), add("r1", `${ST} udp dport 6021 accept`), add("r1", `${ST} udp dport 6077 accept`), checks(but(OK5, "desk-gets-an-answer", "r1-drops-the-rest")),
  ],
};
