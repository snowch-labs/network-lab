// The commands that chapter 13 (docs/chapters/tcp-connections.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// A step that starts something in the background waits for its end, or it would print into the next step.
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the network must still be broken (issue #20).
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const but = (state, ...names) => ({...state, ...Object.fromEntries(names.map(n => [n, !state[n]]))});   // the same, with these the other way round
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 4 ${c}'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/, q = command => `'${command}'`;
const on = (host, command, want, stop) => [`on ${host} ${command}`, want, stop];
const exactly = text => new RegExp(`^${esc(text)}$`);
const wait = seconds => [`sleep ${seconds}`, NONE];
// Lines of tcpdump one after the other, with the time, a sender's own port (PORT) and long numbers (N) left open.
const lines = (...l) => new RegExp(l.map(x => esc(x).replace(/PORT|N(?=[, ]|$)/g, "\\d+")).join("\\n[\\d:.]+ "));
const ip = (from, to, rest) => `IP ${from} > ${to}: ${rest}`;
// The packets of one connection between a (with a port of its own) and b.
const talk = (a, b) => ({there: rest => ip(a + ".PORT", b, `Flags ${rest}`), back: rest => ip(b, a + ".PORT", `Flags ${rest}`)});
const OPEN = c => [c.there("[S], seq N, win 64240, options [mss 1460], length 0"), c.back("[S.], seq N, ack N, win 64240, options [mss 1460], length 0"), c.there("[.], ack 1, win 64240, length 0")];
const listens = (at, program) => new RegExp(`LISTEN +0 +\\d+ +${esc(at)} +0\\.0\\.0\\.0:\\*${program ? ` +users:\\(\\("${program}",pid=\\d+,fd=\\d+\\)\\)` : ""}`);
const state = (word, from, to, rest = "") => new RegExp(`(?:^|\\n)${word} +0 +0 +${esc(from).replace("PORT", "\\d+")} +${esc(to).replace("PORT", "\\d+")}${rest}`);
const sed = (host, from, to, f) => on(host, `sed -i s/${from}/${to}/ ${f}`, NONE), stop = (host, program) => on(host, `pkill ${program}`, NONE);
const nft = (host, rule) => on(host, `nft ${rule}`, NONE);
const nc = (host, text, options, address, port, want) => on(host, q(`echo ${text} | nc ${options} ${address} ${port}`), want);
const OPENED = (address, port) => `Connection to ${address} ${port} port [tcp/*] succeeded!`, REFUSED = (address, port) => `nc: connect to ${address} port ${port} (tcp) failed: Connection refused`;
const page = (address, what) => exactly(`wget: can't connect to remote host (${address}): Connection ${what}`);

const STOCK = "/etc/stock/stock.conf", APP = "/etc/app/app.conf", RESULTS = "/etc/results/results.conf", ST = "ip shield transit";
const OLD1 = {"stock-listens": true, "both-sales-arrive": false, "prices-answers": true, "file-has-another-port": false, "file-has-the-port-of-prices": false, "file-has-the-tills-port": false};
const OK1 = but(OLD1, "both-sales-arrive", "file-has-the-tills-port");
const OLD2 = {"report-is-whole": false, "file-has-a-number": false, "is-the-last-one-there": false, "starts-too-early": false, "starts-too-late": false};
const OK2 = but(OLD2, "report-is-whole", "file-has-a-number");
const OLD3 = {"seats-answers": false, "kiosk-gets-the-price": true, "kitchen-is-connected": true};
const OK3 = but(OLD3, "seats-answers");
const OLD4 = {"reader-gets-the-page": false, "staff-page-is-refused": true, "r2-refuses-the-staff-page": true, "web-has-both-pages": true, "r1-is-as-it-was": true, "answers-pass-r2": true, "rule-below-reject": false, "r2-drops": false};
const OK4 = but(OLD4, "reader-gets-the-page");
const OLD5 = {"app-runs": true, "phone-hears-the-bell": false, "r1-lets-nobody-in": true, "r1-forgets-after-five": true, "file-says-yes": false, "file-asks-in-time": false, "app-asks": false};
const OK5 = but(OLD5, "phone-hears-the-bell", "file-says-yes", "file-asks-in-time", "app-asks");
const OLD6 = {"results-listens": true, "desk-gets-through": false, "desk-has-the-result": false, "samples-is-closed": true, "samples-listens": true, "r1-is-right-below": true, "r1-drops-the-port": true, "results-has-the-port": false, "file-has-the-port": false, "came-from-elsewhere": false};
const OPEN6 = but(OLD6, "desk-gets-through", "r1-drops-the-port", "results-has-the-port", "file-has-the-port"), OK6 = but(OPEN6, "desk-has-the-result");
const soup = talk("10.0.1.10", "10.0.1.80.5001"), tea = talk("10.0.1.10", "10.0.1.80.5002"), report = talk("10.7.1.10", "10.7.2.80.6001"), blood = talk("10.7.1.10", "10.7.2.80.6077");
const W = "wind 12 from the west\nwaves 2 metres\n", W3 = "water 9 degrees, air 7 degrees, rain in the morning, fog in the evening, clear at night";
const LOST = report.there("[P.], seq 38:126, ack 1, win 64240, length 88");
const from = n => on("buoy", q(`echo ${n} > /etc/buoy/from`), NONE);
const settings = (keepalive, idle) => on("phone", q(`sed -i -e s/^keepalive=.*/keepalive=${keepalive}/ -e s/^idle=.*/idle=${idle}/ ${APP}`), NONE);
const dropRule = `on r1 nft delete rule ${ST} handle $(on r1 nft -a list ruleset | sed -n 's/.*6077 drop # handle //p')`;

export const sections = {
  "13.1": [
    ["stty cols 80", NONE], up("tcp-first-order"), on("cafe", "tcpdump -n -c 4 tcp", lines(...OPEN(soup), soup.there("[P.], seq 1:6, ack 1, win 64240, length 5"))),
    on("cafe", "tcpdump -n -c 8 tcp", /Flags \[S\][^]*Flags \[S\.\][^]*Flags \[P\.\][^]*Flags \[F\.\][^]*Flags \[F\.\]/),
    nc("pc", "soup", "-v -N", "10.0.1.80", 5001, exactly(OPENED("10.0.1.80", 5001))), nc("pc", "soup", "-v -N", "10.0.1.80", 5002, exactly(REFUSED("10.0.1.80", 5002))), on("cafe", "cat /srv/kitchen.txt", /^(?:soup\n?)+$/),
    [`(sleep 1; on pc 'echo soup | nc -N 10.0.1.80 5002') & on cafe timeout 15 tcpdump -n -c 2 port 5002; wait`, lines(tea.there("[S], seq N, win 64240, options [mss 1460], length 0"), tea.back("[R.], seq 0, ack N, win 0, length 0"))],
  ],
  "13.1-fix": [
    up("tcp-nobody-listens", "moved-port"), checks(OLD1), on("server", "tcpdump -n -c 24 tcp", /\.6002: Flags \[S\][^\n]*\n[^\n]*\.6002 > 10\.7\.1\.[12]0\.\d+: Flags \[R\.\], seq 0/), on("server", "ss -ltnp", listens("0.0.0.0:6020", "stock")), on("server", "ss -ltnp", listens("0.0.0.0:6001", "prices")),
    ...everywhere(["server", "till-1", "till-2"], ["tcpdump -n -c 4 tcp", "sh -c \"echo soup | nc -v -N 10.0.1.80 5001\"", "sh -c \"echo soup | nc -v -N 10.0.1.80 5002\""]), checks(OLD1),
    sed("server", 6020, 6002, STOCK), checks(but(OLD1, "file-has-another-port", "file-has-the-tills-port")), stop("server", "stock"), checks(OK1), on("server", "cat /srv/stock.txt", /till-1 sold bread/),
  ],
  "13.1-more": [
    // Another port, the port of prices, no port at all, and the wrong program stopped.
    up("tcp-nobody-listens", "moved-port"), sed("server", 6020, 6003, STOCK), stop("server", "stock"), checks(OLD1), sed("server", 6003, 6001, STOCK), checks(but(OLD1, "file-has-another-port", "file-has-the-port-of-prices")),
    stop("server", "stock"), checks(but(OLD1, "stock-listens", "file-has-another-port", "file-has-the-port-of-prices")), sed("server", "port=6001", "port", STOCK), checks(but(OLD1, "stock-listens")), sed("server", "^port", "port=6002", STOCK), checks(OK1),
    stop("server", "prices"), checks(but(OK1, "prices-answers")),
  ],
  "13.1-start": [
    // 24 packets show a try at port 6002, whenever tcpdump starts.
    up("tcp-nobody-listens", "moved-port"), ...[0.3, 0.7, 1.1, 1.6, 0.2, 0.9, 1.3, 0.5].map(s => [`sleep ${s}; on server tcpdump -n -c 24 tcp 2>/dev/null | grep -c "6002: Flags .S."`, /^[1-9]/]),
    // The longest run of packets without one, in 150 packets.
    ["on server timeout 55 tcpdump -n -c 150 tcp 2>/dev/null | awk '/6002: Flags .S.,/ {if (n > m) m = n; n = 0; next} {n++} END {print (m > 0 && m <= 22) ? \"short enough: \" m : \"too long: \" m}'", /^short enough/],
  ],
  "13.2": [
    ["stty cols 80", NONE], up("tcp-two-orders"),
    on("cafe", "tcpdump -n -c 7 -r /srv/kitchen.pcap", lines(...OPEN(soup), soup.there("[P.], seq 1:22, ack 1, win 64240, length 21"), soup.back("[.], ack 22, win 64219, length 0"), soup.there("[P.], seq 22:26, ack 1, win 64240, length 4"), soup.back("[.], ack 26, win 64215, length 0") + "END").source.replace("END", "$")),
    on("cafe", "tcpdump -n -r /srv/kitchen.pcap", /^reading from file \/srv\/kitchen\.pcap, link-type EN10MB \(Ethernet\), snapshot length 262144\n/),
    on("cafe", "tcpdump -n -r /srv/bar.pcap", lines(...OPEN(tea), tea.there("[P.], seq 1:5, ack 1, win 64240, length 4"), tea.back("[.], ack 5, win 64236, length 0"), tea.back("[P.], seq 1:17, ack 5, win 64236, length 16"), tea.there("[.], ack 17, win 64224, length 0"), tea.back("[F.], seq 17, ack 5, win 64236, length 0"))),
    on("cafe", "cat /srv/kitchen.txt", exactly("soup for the kitchen\ntea")),
  ].map(s => typeof s[1] === "string" && s[1].endsWith("$") ? [s[0], new RegExp(s[1])] : s),
  "13.2-fix": [
    up("tcp-missing-bytes", "last-message-lost"), checks(OLD2), on("station", "cat /srv/weather.txt", exactly(W.trimEnd())),
    on("buoy", "tcpdump -n -r /srv/buoy.pcap", lines(...OPEN(report), report.there("[P.], seq 1:23, ack 1, win 64240, length 22"), report.back("[.], ack 23, win 64218, length 0"), report.there("[P.], seq 23:38, ack 1, win 64240, length 15"), report.back("[.], ack 38, win 64203, length 0"), LOST, LOST, LOST)),
    ...everywhere(["buoy", "station"], ["tcpdump -n -c 7 -r /srv/kitchen.pcap", "tcpdump -n -r /srv/bar.pcap", "cat /srv/kitchen.txt"]), checks(OLD2), from(38), checks(OK2), on("station", "cat /srv/weather.txt", exactly(W + W3)),
  ],
  "13.2-more": [
    // One byte too early, from the beginning, too late, past the end, a word, and the whole pair of numbers, which begins right.
    up("tcp-missing-bytes", "last-message-lost"), from(37), checks(but(OLD2, "file-has-a-number", "is-the-last-one-there", "starts-too-early")), from(0), checks(but(OLD2, "file-has-a-number", "starts-too-early")), on("station", "cat /srv/weather.txt", exactly(W + W + W3)), from(1), checks(but(OLD2, "file-has-a-number", "starts-too-early")),
    from(39), checks(but(OLD2, "file-has-a-number", "starts-too-late")), from(126), checks(but(OLD2, "file-has-a-number", "starts-too-late")), from("byte"), checks(OLD2), from("38:126"), checks(OK2),
  ],
  "13.3": [
    ["stty cols 80", NONE], up("tcp-after-the-order"), wait(1), on("pc", "ss -tan", state("TIME-WAIT", "10.0.1.10:PORT", "10.0.1.80:5002")), on("pc", "ss -tan", /^(?!.*(?:ESTAB|FIN))/s), on("cafe", "ss -tan", state("ESTAB", "10.0.1.80:PORT", "10.0.1.90:5003")),
    on("cafe", "ss -tan", /^(?![^]*10\.0\.1\.10:)[^]*LISTEN/), on("cafe", "ss -tanp", listens("0.0.0.0:5002", "bar")), on("cafe", "ss -tanp", state("ESTAB", "10.0.1.80:PORT", "10.0.1.90:5003", ' +users:\\(\\("player",pid=\\d+,fd=\\d+\\)\\)')),
    nc("pc", "tea", "-N", "10.0.1.80", 5002, exactly("Bar: I have it.")), wait(0.5), on("pc", "ss -tan", /(?:TIME-WAIT[^]*){2}/),
    // The minute: Linux keeps the note for 60 seconds.
    on("pc", "ss -tano", /timer:\(timewait,(?:[1-5]?\d(?:\.\d+ms|sec)|\d+ms),0\)/),
  ],
  "13.3-fix": [
    up("tcp-not-closed", "never-closes"), on("server", "ss -tanp", new RegExp(`(?:CLOSE-WAIT +0 +0 +10\\.7\\.1\\.80:6001 +10\\.7\\.1\\.10:\\d+ +users:\\(\\("seats",pid=\\d+,fd=\\d+\\)\\)[^]*){3}`)), on("server", "ss -tanp", state("ESTAB", "10.7.1.80:6003", "10.7.1.20:PORT", ' +users:\\(\\("snacks",pid=\\d+,fd=\\d+\\)\\)')),
    on("server", "ss -tanp", state("TIME-WAIT", "10.7.1.80:6002", "10.7.1.10:PORT")), checks(OLD3), ...everywhere(["server", "kiosk", "kitchen"], ["ss -tan", "ss -tanp", "sh -c \"echo tea | nc -N 10.0.1.80 5002\""]), checks(OLD3), ["on server ss -tan | grep -c CLOSE-WAIT", exactly("3")], stop("server", "seats"), checks(OK3), wait(2), checks(OK3), on("server", "ss -tan", /^(?!.*CLOSE-WAIT)/s),
  ],
  "13.3-more": [
    // The two programs without a fault stopped, one after the other. prices comes to an end for good.
    up("tcp-not-closed", "never-closes"), stop("server", "snacks"), checks(but(OLD3, "kitchen-is-connected")), stop("server", "prices"), checks({"seats-answers": false, "kiosk-gets-the-price": false, "kitchen-is-connected": false}),
  ],
  "13.4": [
    ["stty cols 80", NONE], up("tcp-reject"), ["t=$(date +%s); on pc wget -qO - 10.0.2.80; echo took $(($(date +%s) - t)) seconds", /Connection refused\ntook [0-2] seconds$/], on("r1", "nft list ruleset", "tcp dport 80 reject\n"),
    [`(sleep 1; on pc wget -qO - 10.0.2.80) 2>/dev/null & on pc timeout 15 tcpdump -n -c 2; wait`, lines("IP 10.0.1.10.PORT > 10.0.2.80.80: Flags [S], seq N, win 64240, options [mss 1460], length 0", "IP 10.0.1.1 > 10.0.1.10: ICMP 10.0.2.80 tcp port 80 unreachable, length 52")],
    nft("r1", "flush chain ip guard passing"), nft("r1", "add rule ip guard passing tcp dport 80 drop"), ["t=$(date +%s); on pc wget -qO - 10.0.2.80; echo took $(($(date +%s) - t)) seconds", /Connection timed out\n[^]*took [2-5] seconds$/],
    nft("r1", "flush chain ip guard passing"), on("pc", "wget -qO - 10.0.2.80", exactly("Welcome to the library.")), stop("web", "httpd"), on("pc", "wget -qO - 10.0.2.80", page("10.0.2.80", "refused")),
    // A reset in the name of the host, and that a policy cannot reject.
    nft("r1", "add rule ip guard passing tcp dport 80 reject with tcp reset"), [`(sleep 1; on pc wget -qO - 10.0.2.80) 2>/dev/null & on pc timeout 15 tcpdump -n -c 2; wait`, lines("IP 10.0.1.10.PORT > 10.0.2.80.80: Flags [S], seq N, win 64240, options [mss 1460], length 0", "IP 10.0.2.80.80 > 10.0.1.10.PORT: Flags [R.], seq 0, ack N, win 0, length 0")],
    on("r1", `"nft add chain ip guard passing '{ policy reject; }'"`, "Error"),
  ],
  "13.4-fix": [
    up("tcp-who-says-no", "no-rule"), checks(OLD4), on("reader", "tcpdump -n -c 4 tcp or icmp", "IP 10.7.2.2 > 10.7.1.10: ICMP 10.7.3.80 tcp port 80 unreachable, length 52"), on("r2", "nft list ruleset", /echo-request accept\n\t\treject\n/), on("r1", "nft list ruleset", /tcp dport 80 accept\n\t\treject\n/),
    ...everywhere(["reader", "r1", "r2", "web"], ["wget -qO - 10.0.2.80", "nft flush chain ip guard passing", "nft add rule ip guard passing tcp dport 80 drop"]), checks(OLD4),
    nft("r2", `add rule ${ST} tcp dport 80 accept`), checks(but(OLD4, "rule-below-reject")), nft("r2", `insert rule ${ST} tcp dport 80 accept`), checks(but(OK4, "rule-below-reject")), on("reader", "wget -qO - 10.7.3.80", exactly("The archive is open until six.")),
  ],
  "13.4-more": [
    // Only the right rule; too much; a rule for the reader alone; drop in place of reject; the lists emptied; the program on web stopped.
    up("tcp-who-says-no", "no-rule"), nft("r2", `insert rule ${ST} ip saddr 10.7.1.10 tcp dport 80 accept`), checks(OK4), nft("r2", `insert rule ${ST} ip protocol tcp accept`), checks(but(OK4, "r2-refuses-the-staff-page")), nft("r1", `insert rule ${ST} ip protocol tcp accept`), checks(but(OK4, "r2-refuses-the-staff-page", "staff-page-is-refused")),
    nft("r2", `flush chain ${ST}`), checks(but(OK4, "r2-refuses-the-staff-page", "staff-page-is-refused", "answers-pass-r2")), nft("r2", `add rule ${ST} tcp dport 80 drop`), checks(but(OLD4, "r2-refuses-the-staff-page", "staff-page-is-refused", "answers-pass-r2", "r2-drops")), nft("r1", `flush chain ${ST}`), stop("web", "httpd"), checks(but(OLD4, "web-has-both-pages", "r1-is-as-it-was", "answers-pass-r2", "r2-drops")),
  ],
  "13.5": [
    ["stty cols 80", NONE], up("tcp-power-cut", "power-cut"), on("phone", "ss -tan", state("ESTAB", "10.0.1.10:PORT", "10.0.1.80:5001")), on("server", "ss -tan", /^State[^\n]*\nLISTEN +0 +\d+ +0\.0\.0\.0:5001 +0\.0\.0\.0:\* *$/), on("server", "nft list ruleset", NONE),
    [`(sleep 1; on phone 'echo hello > /srv/say.txt') & on phone timeout 15 tcpdump -n -c 2 tcp; wait`, lines(ip("10.0.1.10.PORT", "10.0.1.80.5001", "Flags [P.], seq N").replace(/N$/, "") + "FIRST")].map((x, i) => i ? /IP 10\.0\.1\.10\.\d+ > 10\.0\.1\.80\.5001: Flags \[P\.\], seq \d+:\d+, ack \d+, win 64240, length 6\n[^\n]*IP 10\.0\.1\.80\.5001 > 10\.0\.1\.10\.\d+: Flags \[R\], seq \d+, win 0, length 0/ : x),
    wait(1), on("phone", "ss -tan", /^State[^\n]*$/),
    // Without the power cut, the server gets what the phone says.
    up("tcp-power-cut"), on("phone", q("echo hello > /srv/say.txt"), NONE), wait(2.5), on("server", "cat /srv/door.txt", exactly("hello")), on("phone", "sysctl net.ipv4.tcp_keepalive_time", "= 7200"),
  ],
  "13.5-fix": [
    up("tcp-forgotten", "silent-app"), checks(OLD5), on("r1", "sysctl net.netfilter.nf_conntrack_tcp_timeout_established", exactly("net.netfilter.nf_conntrack_tcp_timeout_established = 5")), on("phone", `cat ${APP}`, exactly("# The app reads this file when it starts.\nkeepalive=no\nidle=60")),
    on("phone", "ss -tno", /^(?!.*keepalive).*ESTAB/s), wait(6), on("server", "ss -tan", /ESTAB +0 +\d+ +10\.7\.2\.80:6001 +10\.7\.1\.10:/), ...everywhere(["server", "phone"], ["ss -tan", "sh -c \"echo hello > /srv/say.txt\""]), checks(OLD5),
    sed("phone", "keepalive=no", "keepalive=yes", APP), sed("phone", "idle=60", "idle=3", APP), checks(but(OLD5, "file-says-yes", "file-asks-in-time")), stop("phone", "app"), checks(OK5), on("phone", "ss -tno", /timer:\(keepalive,[\d.]+(?:ms|sec),0\)/), on("phone", "cat /srv/bell.txt", /\d\d:\d\d:\d\d Somebody is at the door\./),
  ],
  "13.5-more": [
    // Keepalive with seven seconds and with the old time, both too late; no seconds at all; and four. The app starts again each time:
    // when nobody answers its questions it gives the connection up, and then it would read the file by itself.
    up("tcp-forgotten", "silent-app"), settings("yes", 7), stop("phone", "app"), checks(but(OLD5, "file-says-yes", "app-asks")), settings("yes", 60), stop("phone", "app"), checks(but(OLD5, "file-says-yes", "app-asks")),
    settings("yes", 0), stop("phone", "app"), ["LAB_TIMEOUT_SCALE=2 lab-check phone-hears-the-bell file-says-yes file-asks-in-time", "LAB-CHECK phone-hears-the-bell=fail file-says-yes=pass file-asks-in-time=fail"], settings("yes", 4), stop("phone", "app"), checks(OK5),
  ],
  "13.5-r1": [
    up("tcp-forgotten", "silent-app"), on("r1", "sysctl -w net.netfilter.nf_conntrack_tcp_timeout_established=60", / = 60$/), stop("phone", "app"), checks(but(OLD5, "phone-hears-the-bell", "r1-forgets-after-five")),
    on("r1", "sysctl -w net.netfilter.nf_conntrack_tcp_timeout_established=5", / = 5$/), nft("r1", `add rule ${ST} ip saddr 10.7.2.80 accept`), checks(but(OLD5, "phone-hears-the-bell", "r1-lets-nobody-in")), nft("r1", `flush chain ${ST}`), checks(but(OLD5, "r1-lets-nobody-in")),
  ],
  "13.task": [
    up("tcp-task", "no-result"), checks(OLD6), nc("desk", "blood", "-v -N -w 2", "10.7.2.80", 6077, exactly("nc: connect to 10.7.2.80 port 6077 (tcp) timed out: Operation now in progress")), on("r1", "nft -a list ruleset", /tcp dport 6077 drop # handle \d+\n\t\tct state established,related accept # handle/), on("lab", `cat ${RESULTS}`, exactly("# The program results reads this file when it starts.\nport=6070")),
    [dropRule, NONE], nc("desk", "blood", "-v -N -w 2", "10.7.2.80", 6077, exactly(REFUSED("10.7.2.80", 6077))), checks(but(OLD6, "r1-drops-the-port")), on("lab", "ss -ltnp", listens("0.0.0.0:6070", "results")), sed("lab", 6070, 6077, RESULTS), checks(but(OLD6, "r1-drops-the-port", "file-has-the-port")), stop("lab", "results"), checks(OPEN6),
    nc("desk", "blood", "-v -N -w 2", "10.7.2.80", 6077, exactly(OPENED("10.7.2.80", 6077) + "\nBlood: all is well.")), checks(OK6), wait(1),
    // The learner's own connection, without those of the checks. Some packets can come together in one.
    on("lab", "tcpdump -n -r /srv/desk.pcap", lines(...OPEN(blood), blood.there("[P.], seq 1:7, ack 1, win 64240, length 6"))), on("lab", "tcpdump -n -r /srv/desk.pcap", /^(?!.*10\.7\.1\.10\.7\d\d\d[ :]).*\[F\.\].*\[F\.\][^\n]*\n[^\n]*\[\.\], ack 22[^\n]*$/s), on("desk", "sysctl net.ipv4.tcp_keepalive_time", exactly("net.ipv4.tcp_keepalive_time = 7200")), ["free -m", /Mem:/],
  ],
  "13.task-order": [
    // The rule that accepts taken away, and put back at the top.
    up("tcp-task", "no-result"), [dropRule, NONE], ["on r1 nft delete rule ip shield transit handle $(on r1 nft -a list ruleset | sed -n 's/.*6077 accept # handle //p')", NONE], checks(but(OLD6, "r1-drops-the-port", "r1-is-right-below")),
    nft("r1", `insert rule ${ST} tcp dport 6077 accept`), checks(but(OLD6, "r1-drops-the-port")), sed("lab", 6070, 6044, RESULTS), stop("lab", "results"), checks(but(OLD6, "r1-drops-the-port", "results-listens")),
  ],
  "13.task-more": [
    // The program first; blood from r1; a rule above the one that drops; another word; too much; the program samples stopped; a file without a port.
    up("tcp-task", "no-result"), sed("lab", 6070, 6077, RESULTS), stop("lab", "results"), checks(but(OLD6, "results-has-the-port", "file-has-the-port")), nc("r1", "blood", "-N", "10.7.2.80", 6077, exactly("Blood: all is well.")), checks(but(OLD6, "results-has-the-port", "file-has-the-port", "came-from-elsewhere")),
    nft("r1", `insert rule ${ST} tcp dport 6077 accept`), checks(but(OPEN6, "came-from-elsewhere")), nc("desk", "Blood", "-N", "10.7.2.80", 6077, exactly("I do not know this word.")), checks(but(OPEN6, "came-from-elsewhere")), nc("desk", "blood", "-N", "10.7.2.80", 6077, exactly("Blood: all is well.")), checks(but(OK6, "came-from-elsewhere")),
    nft("r1", `insert rule ${ST} ip protocol tcp accept`), checks(but(OK6, "came-from-elsewhere", "samples-is-closed")), sed("lab", "port=6077", "port=", RESULTS), stop("lab", "results"), stop("lab", "samples"), checks({...Object.fromEntries(Object.keys(OLD6).map(n => [n, false])), "desk-has-the-result": true, "came-from-elsewhere": true, "samples-is-closed": true, "r1-is-right-below": true}),
    nft("r1", `flush chain ${ST}`), checks({...Object.fromEntries(Object.keys(OLD6).map(n => [n, false])), "desk-has-the-result": true, "came-from-elsewhere": true, "samples-is-closed": true}),
  ],
};
