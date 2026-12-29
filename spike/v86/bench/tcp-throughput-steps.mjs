// The commands that chapter 15 (docs/chapters/tcp-throughput.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text, a pattern, or a test; optional), stop after ms (optional)].
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the network must still be broken (issue #20).
// Speeds have wide limits, because four guests run side by side and the computer can have other work.
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const but = (state, ...names) => ({...state, ...Object.fromEntries(names.map(n => [n, !state[n]]))});   // the same, with these the other way round
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 6 ${c}'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/, q = command => `'${command}'`;
const on = (host, command, want, stop) => [`on ${host} ${command}`, want, stop];
const exactly = text => new RegExp(`^${esc(text)}$`);
const wait = seconds => [`sleep ${seconds}`, NONE];
const UNIT = {"": 1e-6, K: 1e-3, M: 1};
// A pattern with a test of its own: Mbit/s in the line of the receiver, between two numbers.
const between = (low, high) => Object.assign(/x/, {test: out => { const m = /([\d.]+) ([KM]?)bits\/sec +receiver/.exec(out); return Boolean(m) && +m[1] * UNIT[m[2]] >= low && +m[1] * UNIT[m[2]] <= high; }, toString: () => `${low} to ${high} Mbit/s`});
const iperf = (host, address, seconds, low, high, rest = "") => on(host, `iperf3 -c ${address} -t ${seconds}${rest}`, between(low, high));
const speed = (host, low, high) => on(host, "cat /srv/speed.txt", Object.assign(/x/, {test: out => { const m = /^([\d.]+) Mbit\/s$/.exec(out); return Boolean(m) && +m[1] >= low && +m[1] <= high; }, toString: () => `${low} to ${high} Mbit/s`}));
// Every word that ss -ti prints is in the list of 15.3.
const WORDS = "cubic bbr wscale rto rtt mss pmtu rcvmss advmss cwnd ssthresh bytes_sent bytes_retrans bytes_acked bytes_received segs_out segs_in data_segs_out data_segs_in delivered send lastsnd lastrcv lastack pacing_rate delivery_rate busy rwnd_limited unacked retrans lost sacked dsack_dups reordering reord_seen rcv_space rcv_ssthresh notsent minrtt snd_wnd app_limited ato rcv_rtt sndbuf_limited".split(" ");
const known = Object.assign(/x/, {test: out => { const line = out.split("\n").filter(l => /^\s+(?:\w+ )*(?:cubic|bbr) /.test(l)); return line.length > 0 && line.every(l => l.trim().split(/\s+/).every(w => WORDS.includes(w.split(":")[0]) || /^[\d.]+[kKMG]?bps$/.test(w))) && /snd_wnd:/.test(out); }, toString: () => "only words of the list"});

const KEEP = "/etc/keep/keep.conf";
const OLD1 = {"path-is-fast": false, "hall-has-no-limit": false, "line-keeps-its-speed-out": true, "line-keeps-its-speed-back": true}, OK1 = but(OLD1, "path-is-fast", "hall-has-no-limit");
const OLD2 = {"films-arrive": false, "photos-was-left-alone": true, "music-was-left-alone": true}, OK2 = but(OLD2, "films-arrive");
const OLD3 = {"window-is-large-enough": false, "copy-arrives": true, "file-has-a-number": true, "file-is-large-enough": false, "file-is-as-at-first": true}, OK3 = but(OLD3, "window-is-large-enough", "file-is-large-enough", "file-is-as-at-first");
const OLD4 = {"maps-come-with-bbr": false, "shore-has-bbr": false, "ship-has-bbr": false, "shore-has-cubic": true}, OK4 = but(OLD4, "maps-come-with-bbr", "shore-has-bbr", "shore-has-cubic");
const OLD5 = {"cellar-has-no-limit": false, ...OLD3}, OK5 = but(OLD5, "cellar-has-no-limit", "window-is-large-enough", "file-is-large-enough", "file-is-as-at-first");
const window_ = n => on("store", q(`sed -i s/^window=.*/window=${n}/ ${KEEP}`), NONE), restart = on("store", "pkill keep", NONE);
const congestion = (host, name) => on(host, `sysctl -w net.ipv4.tcp_congestion_control=${name}`, exactly(`net.ipv4.tcp_congestion_control = ${name}`));
const PCAP = "tcpdump -n -ttttt -r /srv/pc.pcap";
const PRINTER = /win 2920, options[^]*ack 1461, win 1460, length 0[^]*ack 2921, win 0, length 0[^]*\.9100: Flags \[\.\], ack 1, win 64240, length 0[^]*ack 2921, win 0, length 0/;
const EXAMPLES = ["iperf3 -c 10.0.3.80 -t 3", "tcpdump -n -ttttt -r /srv/pc.pcap", "ss -tn", "ss -tnp", "iperf3 -c 10.0.2.80 -t 4 -C bbr", "sysctl net.ipv4.tcp_congestion_control"];

export const sections = {
  "15.1": [
    ["stty cols 80", NONE], up("speed-three-links"), iperf("pc", "10.0.3.80", 3, 1.1, 5.2), iperf("pc", "10.0.2.2", 3, 1.1, 5.2), iperf("pc", "10.0.1.1", 3, 2, 20),
    on("pc", "iperf3 -c 10.0.3.80 -t 3", /^Connecting to host 10\.0\.3\.80, port 5201\n\[  5\] local 10\.0\.1\.10 port \d+ connected to 10\.0\.3\.80 port 5201\n\[ ID\] Interval +Transfer +Bitrate +Retr +Cwnd\n(?:\[  5\][^\n]*\n){3}[- ]+\n\[ ID\] Interval +Transfer +Bitrate +Retr\n[^\n]*sender\n[^\n]*receiver\n\niperf Done\.$/),
  ],
  "15.1-fix": [
    up("speed-old-limit", "forgotten-limit"), checks(OLD1), iperf("pc", "10.7.1.1", 3, 2, 20), iperf("pc", "10.7.2.2", 3, 1.1, 10), iperf("pc", "10.7.3.80", 3, 0.3, 1),
    on("r2", "tc qdisc show", /qdisc tbf \w+: dev eth0 root refcnt 2 rate 10Mbit burst 10Kb lat 100ms \nqdisc tbf \w+: dev eth1 root refcnt 2 rate 1Mbit burst 4Kb lat 100ms/), on("r1", "tc qdisc show", /dev eth1 root refcnt 2 rate 10Mbit/),
    ...everywhere(["pc", "r1", "r2", "server"], EXAMPLES), checks(OLD1), on("r2", "tc qdisc del dev eth1 root", NONE), checks(OK1), iperf("pc", "10.7.3.80", 3, 1.1, 10),
    // The limit of the line taken away; the limit of the hall made larger instead of taken away.
    up("speed-old-limit", "forgotten-limit"), on("r2", "tc qdisc del dev eth0 root", NONE), checks(but(OLD1, "line-keeps-its-speed-back")),
    up("speed-old-limit", "forgotten-limit"), on("r1", "tc qdisc del dev eth1 root", NONE), checks(but(OLD1, "line-keeps-its-speed-out")), up("speed-old-limit", "forgotten-limit"), on("r2", "tc qdisc replace dev eth1 root tbf rate 20mbit burst 15k latency 100ms", NONE), checks(OK1),
  ],
  "15.2": [
    ["stty cols 80", NONE], up("window-printer"), on("pc", PCAP, PRINTER), on("pc", PCAP, /^(?![^]*win 0[^]*length 1460)(?![^]*Flags \[[FR])/), on("pc", "ss -tn", /ESTAB +0 +[1-9]\d* +10\.0\.1\.10:\d+ +10\.0\.1\.90:9100/), on("printer", "ss -tnp", /ESTAB +2920 +0 +10\.0\.1\.90:9100 +10\.0\.1\.10:\d+ +users:\(\("paper",pid=\d+,fd=\d+\)\)$/),
    on("printer", q("echo yes > /srv/paper.txt"), NONE), wait(9), on("pc", PCAP, /win 0, length 0[^]*win [1-9]\d*, length 0[^]*seq 2921:4381,[^]*Flags \[F/), on("pc", PCAP, PRINTER), on("printer", "wc -c /srv/printed.txt", "60000"),
  ],
  "15.2-fix": [
    up("window-studio", "films-hangs"), checks(OLD2), on("studio", "tcpdump -n -c 20 tcp", /10\.7\.2\.80\.6003 > 10\.7\.1\.10\.\d+: Flags \[\.\], ack \d+, win 0, length 0/), on("studio", "tcpdump -n -c 20 tcp", /10\.7\.2\.80\.600[12] > [^\n]*win [1-9]/),
    on("store", "ss -tanp", /ESTAB +[1-9]\d{3} +0 +10\.7\.2\.80:6003 +10\.7\.1\.10:\d+ +users:\(\("films"/), ...everywhere(["studio", "store"], EXAMPLES), checks(OLD2), ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(() => on("studio", "tcpdump -n -c 20 tcp", /6003 > [^\n]*win 0/)), checks(OLD2),
    wait(45), on("store", q("ss -Htn | grep -c :6003"), /^[0-2]$/), checks(OLD2),
    on("store", "pkill films", NONE), checks(OK2), on("store", "cat /srv/films.txt", /piece \d+$/),
    ...[1, 2, 3, 4].flatMap(() => [up("window-studio", "films-hangs"), checks(OLD2), on("store", "pkill films", NONE), checks(OK2)]),   // also right after the new start
    up("window-studio", "films-hangs"), on("store", "pkill music", NONE), checks(but(OLD2, "music-was-left-alone")), up("window-studio", "films-hangs"), on("store", "pkill photos", NONE), checks(but(OLD2, "photos-was-left-alone")),
  ],
  "15.3": [
    ["stty cols 80", NONE], up("delay-two-servers"), iperf("pc", "10.0.3.80", 4, 1.2, 2.1), iperf("pc", "10.0.2.80", 4, 1.1, 10), iperf("pc", "10.0.3.80", 4, 1.1, 4.3, " -w 100K"), on("pc", "ping -c 3 10.0.2.80", /time=2\d(?:\.\d+)? ms/), on("pc", "ping -c 3 10.0.3.80", /time=2\d\d(?:\.\d+)? ms/),
    on("pc", q("iperf3 -c 10.0.3.80 -t 4 >/dev/null & sleep 2; ss -ti; wait"), known),
  ],
  "15.3-fix": [
    up("delay-small-window", "small-window"), checks(OLD3), speed("shop", 0.5, 1.1), on("shop", "ss -ti", known), on("shop", "ss -ti", /rwnd_limited:/), on("store", "ss -ti", known), on("shop", "ping -c 4 10.7.2.80", /time=1[5-9]\d(?:\.\d+)? ms/), on("store", `cat ${KEEP}`, exactly("# keep reads this file when it starts.\nwindow=20000")),
    ...everywhere(["shop", "store"], EXAMPLES), checks(OLD3), on("store", q(`sed -i s/20000/150000/ ${KEEP}`), NONE), checks(but(OLD3, "file-is-large-enough", "file-is-as-at-first")), restart, checks(OK3), wait(5), speed("shop", 1.3, 8), on("shop", "ss -ti", known), on("store", "ss -ti", known),
    window_(93750), restart, checks(OK3), wait(5), speed("shop", 1.3, 5.2), window_(1000000), restart, checks(OK3),
  ],
  "15.3-more": [
    // Too small; no number; one with a point; a word.
    up("delay-small-window", "small-window"), window_(50000), restart, checks(but(OLD3, "file-is-as-at-first")), window_("93.750"), restart, checks({...OLD3, "copy-arrives": false, "file-has-a-number": false, "file-is-as-at-first": false}), window_("many"), checks({...OLD3, "copy-arrives": false, "file-has-a-number": false, "file-is-as-at-first": false}), window_(93000), checks(OK3),
  ],
  "15.4": [
    ["stty cols 80", NONE], up("radio-loses-packets"), ...[1, 2, 3].flatMap(() => [iperf("pc", "10.0.2.80", 4, 0.3, 1.3), iperf("pc", "10.0.2.80", 4, 0.9, 7.8, " -C bbr")]), on("pc", "sysctl net.ipv4.tcp_congestion_control", exactly("net.ipv4.tcp_congestion_control = cubic")), on("pc", "ping -q -c 200 -i 0.02 10.0.2.80", / 3(?:\.5)?% packet loss/),
  ],
  "15.4-fix": [
    up("radio-ship", "shore-uses-cubic"), checks(OLD4), speed("ship", 0.2, 1), ...everywhere(["ship", "shore"], EXAMPLES), checks(OLD4), congestion("ship", "bbr"), checks(but(OLD4, "ship-has-bbr")),
    iperf("ship", "10.7.2.80", 4, 1.5, 8, " -C cubic"), iperf("shore", "10.7.1.10", 4, 0.3, 1.3, " -C cubic"), iperf("shore", "10.7.1.10", 4, 0.9, 7.8, " -C bbr"), congestion("shore", "bbr"), checks(but(OK4, "ship-has-bbr")), wait(8), speed("ship", 1, 8), congestion("shore", "reno"), checks({...OLD4, "ship-has-bbr": true, "shore-has-cubic": false}), congestion("ship", "cubic"), congestion("shore", "bbr"), checks(OK4),
  ],
  "15.task": [
    up("speed-task", "slow-copy"), checks(OLD5), speed("office", 0.1, 1), iperf("office", "10.7.1.1", 3, 2, 20), iperf("office", "10.7.3.2", 3, 1.1, 8), iperf("office", "10.7.4.80", 3, 0.1, 1), on("r2", "tc qdisc show", /dev eth1 root refcnt 2 rate 1Mbit/), ...everywhere(["office", "r1", "r2", "store"], EXAMPLES), checks(OLD5),
    on("r2", "tc qdisc del dev eth1 root", NONE), checks(but(OLD5, "cellar-has-no-limit")), wait(3), speed("office", 0.8, 1.7), on("office", "ss -ti", known), iperf("office", "10.7.4.80", 3, 1.1, 8), on("office", "ping -c 3 10.7.4.80", /time=1\d\d(?:\.\d+)? ms/), on("store", q(`sed -i s/20000/150000/ ${KEEP}`), NONE), restart, checks(OK5), wait(5), speed("office", 1.8, 8), on("office", "ss -ti", known), on("store", "ss -ti", known),
    on("office", "iperf3 -c 10.7.4.80 -t 3 -R", /Reverse mode, remote host 10\.7\.4\.80 is sending[^]*receiver/),
  ],
  "15.task-more": [
    // The window first; 62 500 as the sum gives it; too small; the wrong router.
    up("speed-task", "slow-copy"), window_(62500), restart, checks(but(OK5, "cellar-has-no-limit")), on("r2", "tc qdisc del dev eth1 root", NONE), checks(OK5), wait(4), speed("office", 1.3, 5.2), window_(30000), restart, checks(but(OK5, "window-is-large-enough", "file-is-large-enough")), ["free -m", /Mem:/],
  ],
};
