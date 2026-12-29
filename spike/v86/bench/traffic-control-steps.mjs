// The commands that chapter 25 (docs/chapters/traffic-control.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" runs the commands of the example and of Try it on the network to fix, on every host: afterwards the network
// must still be broken (issue #20).
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const all = (names, result = true) => Object.fromEntries(names.map(n => [n, result]));
const but = (state, ...names) => ({...state, ...Object.fromEntries(names.map(n => [n, !state[n]]))});   // the same, with these the other way round
// Some checks only, where another one measures and the network is between two states.
const only = want => [`LAB_TIMEOUT_SCALE=2 lab-check ${want.replace(/=\w+/g, "")}`, `LAB-CHECK ${want}`];
const NONE = /^$/;
const on = (host, command, want) => [`on ${host} '${command}'`, want];
const quiet = (host, ...commands) => commands.map(c => on(host, c, NONE));
const everywhere = (hosts, commands) => hosts.map(h => [`(${commands.map(c => `on ${h} 'timeout -s INT 4 ${c}'`).join("; ")}) >/dev/null 2>&1; echo tried`, "tried"]);
const netem = (dev, rest) => `tc qdisc replace dev ${dev} root netem ${rest}`, tbf = (dev, rate, burst = "10kb") => `tc qdisc replace dev ${dev} root tbf rate ${rate} burst ${burst} latency 100ms`, del = dev => `tc qdisc del dev ${dev} root`;
// Every ping time of an output lies between low and high; a slow computer may add some.
const times = (low, high) => ({test: out => { const t = [...out.matchAll(/time=([\d.]+) ms/g)].map(m => +m[1]); return t.length > 0 && t.every(x => x >= low && x <= high); }, toString: () => `times from ${low} to ${high}`});
const pattern = t => Object.assign(Object.create(RegExp.prototype), {test: t.test, toString: t.toString});
const between = (low, high) => pattern(times(low, high));
// The receiver's line of iperf3, in Mbit per second.
const speed = (low, high) => pattern({test: out => { const m = out.match(/ ([\d.]+) ([KMG])bits\/sec +receiver/); const v = m && m[1] * {K: 0.001, M: 1, G: 1000}[m[2]]; return m && v >= low && v <= high; }, toString: () => `received ${low} to ${high} Mbit/s`});

const Q = {"desk-waits-little": false, "full-queue-is-short": false, "line-down-is-as-fast": true, "line-up-is-as-fast": true, "empty-queue-is-short": false, "full-queue-is-too-short": false, "full-queue-was-changed": false}, OKQ = but(Q, "desk-waits-little", "full-queue-is-short");
const W = {"guest-reaches-server": true, "downloads-are-limited": false, "uploads-are-free": false, "hosts-are-free": true, "server-is-free": true, "download-is-measured": false, "eth0-has-another-rate": false}, OKW = but(W, "downloads-are-limited", "uploads-are-free", "download-is-measured");
const T = {"delay-is-right": false, "jitter-is-right": false, "nothing-is-lost": true, "hosts-are-as-before": true, "server-is-as-before": true, "no-ping-is-too-fast": false, "delay-is-tiny": false, "there-is-a-delay": true, "both-sides-have-a-delay": false}, OKT = but(T, "delay-is-right", "jitter-is-right", "no-ping-is-too-fast");
const side = (h, done) => ({...all(["has-netem", "rate", "delay", "jitter", "loss"].map(c => `${h}-${c}`), done), [`${h}-delay-is-tiny`]: false, [`${h}-nothing-extra`]: true, [`${h}-has-tbf`]: false});
const M = {...side("phone", false), ...side("mast", false), "other-side-is-free": true, "server-is-free": true, "ping-times-fit": false}, HALF = {...M, ...side("phone", true)}, OKM = {...HALF, ...side("mast", true), "ping-times-fit": true};
const RADIO = "delay 40ms 10ms loss 1%", SERVER = "10.0.2.10";

export const sections = {
  "25.1": [
    up("tc-shared-line"), on("pc", `ping -c 5 ${SERVER}`, between(300, 900)),
    on("router", "tc -s qdisc show dev eth1", /^qdisc netem 8001: root refcnt 2 limit 1000 rate 1Mbit *\n Sent \d+ bytes \d+ pkt \(dropped 0, overlimits 0 requeues 0\) *\n backlog \w+b [1-4]\dp requeues 0$/),
    on("router", "tc -s qdisc show dev eth0", /^qdisc noqueue 0: root refcnt 2 *\n Sent 0 bytes 0 pkt/), ["cat /proc/sys/net/core/default_qdisc", /^fq_codel$/],
    ...quiet("router", netem("eth1", "rate 1mbit limit 10")), ["sleep 2"], on("pc", `ping -c 10 ${SERVER}`, between(10, 200)),
    on("router", "tc -s qdisc show dev eth1", /limit 10 rate 1Mbit *\n Sent [^\n]*\(dropped [1-9]\d*, /),
    // Without anybody else, a ping takes a few milliseconds.
    ["on laptop 'kill -- -$(cat /run/sends.pid)'; sleep 2"], on("pc", `ping -c 5 ${SERVER}`, between(0, 60)),
  ],
  "25.1-fix": [
    up("tc-full-queue", "long-queues"), only("full-queue-is-short=fail line-down-is-as-fast=pass line-up-is-as-fast=pass empty-queue-is-short=fail full-queue-is-too-short=fail full-queue-was-changed=fail"), on("desk", "ping -c 5 10.7.3.10", between(300, 900)),
    on("r1", "tc -s qdisc show dev eth1", /limit 1000 rate 2Mbit *\n[^\n]*\(dropped 0,[^\n]*\n backlog \d+b [0-3]p /), on("r2", "tc -s qdisc show dev eth0", /limit 1000 rate 2Mbit *\n[^\n]*\(dropped 0,[^\n]*\n backlog \w+b \d\dp /),
    ...quiet("r2", netem("eth0", "rate 2mbit limit 10")), checks(OKQ), on("desk", "ping -c 5 10.7.3.10", between(1, 200)), on("tablet", "ss -tn state established dport = :5202", "10.7.3.10:5202"),
  ],
  "25.1-more": [
    up("tc-full-queue", "long-queues"), ...everywhere(["desk", "tablet", "r1", "r2", "server"], [`ping -c 5 ${SERVER}`, "tc -s qdisc show dev eth1", netem("eth1", "rate 1mbit limit 10"), `ping -c 10 ${SERVER}`]), only("full-queue-is-short=fail line-down-is-as-fast=pass line-up-is-as-fast=fail"),
    ...quiet("r1", netem("eth1", "rate 2mbit limit 10")), only("full-queue-is-short=fail line-down-is-as-fast=pass line-up-is-as-fast=pass empty-queue-is-short=pass"),
    // The rate stays when a command does not name it, and it goes with the setting.
    ...quiet("r2", netem("eth0", "limit 20")), only("full-queue-is-short=fail full-queue-was-changed=pass"), ...quiet("r2", netem("eth0", "limit 10")), on("r2", "tc qdisc show dev eth0", /limit 10 rate 2Mbit/), checks(but(OKQ, "empty-queue-is-short")),
    ...quiet("r2", del("eth0")), checks(but(Q, "desk-waits-little", "line-down-is-as-fast", "empty-queue-is-short")), ...quiet("r2", netem("eth0", "limit 1 rate 2mbit")), on("r2", "tc qdisc show dev eth0", /limit 1 rate 2Mbit/),
    only("full-queue-is-short=fail full-queue-is-too-short=pass"),
  ],
  "25.2": [
    up("tc-one-limit"), on("pc", "tc qdisc show dev eth0", /^qdisc tbf 8001: root refcnt 2 rate 500Kbit burst 10Kb lat 100ms *$/), on("pc", "iperf3 -c 10.0.3.20 -t 3 -R", speed(5, 9999)), on("pc", "iperf3 -c 10.0.3.20 -t 3", speed(0.3, 0.7)),
    on("pc", "tc -s qdisc show dev eth0", /overlimits [1-9]/), ...quiet("server", tbf("eth0", "500kbit")), on("pc", "iperf3 -c 10.0.3.20 -t 3 -R", speed(0.3, 0.7)),
    // The messages and units that the text names.
    on("pc", "tc qdisc replace dev eth0 root tbf rate 500kbit", /"burst" parameter is mandatory/), ...quiet("pc", tbf("eth0", "2mbps")), on("pc", "tc qdisc show dev eth0", "rate 16Mbit"),
    ...quiet("pc", tbf("eth0", "500kbit", "1kb")), on("pc", "ping -c 2 -i 0.3 -W 1 10.0.3.20", "2 received"), on("pc", "ping -c 2 -i 0.3 -W 1 -s 1400 10.0.3.20", "0 received"),
  ],
  "25.2-fix": [
    up("tc-wrong-side", "limit-on-eth1"), checks(W), on("guest", "iperf3 -c 10.7.5.10 -t 3 -R", speed(2, 9999)), on("guest", "iperf3 -c 10.7.5.10 -t 3", speed(0.3, 1.7)),
    on("r1", "tc qdisc show", /^qdisc noqueue 0: dev lo root refcnt 2 *\nqdisc noqueue 0: dev eth0 root refcnt 2 *\nqdisc tbf \w+: dev eth1 root refcnt 2 rate 1Mbit burst 10Kb lat 100ms *$/),
    ...quiet("r1", del("eth1")), checks(but(W, "uploads-are-free")), ...quiet("r1", tbf("eth0", "1mbit")), checks(OKW), on("guest", "iperf3 -c 10.7.5.10 -t 3 -R", speed(0.3, 1.7)),
  ],
  "25.2-more": [
    up("tc-wrong-side", "limit-on-eth1"), ...everywhere(["r1"], ["iperf3 -c 10.0.3.20 -t 3 -R", tbf("eth0", "500kbit")]), only("downloads-are-limited=fail uploads-are-free=fail eth0-has-another-rate=pass"),
    ...quiet("r1", tbf("eth0", "1mbps")), checks(but(W, "eth0-has-another-rate")), ...quiet("r1", tbf("eth0", "1mbit")), checks(but(OKW, "uploads-are-free")),
    ...quiet("r1", del("eth1"), tbf("eth0", "1mbit", "1kb")), checks(but(OKW, "guest-reaches-server", "download-is-measured")), ...quiet("r1", netem("eth0", "rate 1mbit")), checks(OKW),
    // A limit on the server, or on the guest, in place of r1.
    ...quiet("r1", del("eth0")), ...quiet("server", tbf("eth0", "1mbit")), checks(but(OKW, "downloads-are-limited", "server-is-free")), ...quiet("server", del("eth0")), ...quiet("guest", tbf("eth0", "1mbit")), checks(but(W, "uploads-are-free", "hosts-are-free")),
  ],
  "25.3": [
    up("tc-far-away"), on("pc", "ping -c 15 -i 0.3 10.0.4.20", between(200, 480)), on("pc", "tc qdisc show dev eth0", /^qdisc netem 8001: root refcnt 2 limit 1000 delay 300ms  100ms *$/),
    // Some of these come in another order.
    on("pc", "ping -c 15 -i 0.02 10.0.4.20", pattern({test: out => { const n = [...out.matchAll(/icmp_seq=(\d+)/g)].map(m => +m[1]); return n.some((x, i) => i && x < n[i - 1]); }, toString: () => "another order"})),
    ...quiet("pc", netem("eth0", "delay 300ms")), on("pc", "ping -c 5 10.0.4.20", between(300, 360)), ...quiet("pc", netem("eth0", "delay 300ms 100ms loss 20%")), on("pc", "tc qdisc show dev eth0", /delay 300ms  100ms loss 20% *$/), on("pc", "ping -c 15 -i 0.3 10.0.4.20", between(200, 480)),
    // What a command does not name goes, but for the rate. A number without a unit is in millionths of a second.
    ...quiet("pc", netem("eth0", "delay 300ms rate 1mbit")), ...quiet("pc", netem("eth0", "loss 5%")), on("pc", "tc qdisc show dev eth0", /limit 1000 loss 5% rate 1Mbit *$/), ...quiet("pc", del("eth0"), netem("eth0", "delay 300")), on("pc", "tc qdisc show dev eth0", /delay (299|300)us *$/),
  ],
  "25.3-fix": [
    up("tc-test-line", "shortest-and-longest"), checks(T), on("tester", "ping -c 15 -i 0.3 10.7.7.10", between(0, 380)), on("r1", "tc qdisc show", /dev eth1 root refcnt 2 limit 1000 delay 100ms  200ms *$/),
    ...everywhere(["tester", "r1", "server"], ["ping -c 15 -i 0.3 10.0.4.20", "ping -c 15 -i 0.02 10.0.4.20", netem("eth0", "delay 300ms"), "ping -c 5 10.0.4.20", netem("eth0", "delay 300ms 100ms loss 20%")]), checks(but(T, "nothing-is-lost", "hosts-are-as-before", "server-is-as-before", "no-ping-is-too-fast", "both-sides-have-a-delay")),
    ...["tester", "r1", "server"].flatMap(h => quiet(h, del("eth0"))), checks(T), ...quiet("r1", netem("eth1", "delay 150ms 50ms")), checks(OKT), on("tester", "ping -c 15 -i 0.3 10.7.7.10", between(100, 280)),
  ],
  "25.3-more": [
    up("tc-test-line", "shortest-and-longest"), ...quiet("r1", netem("eth1", "delay 100ms 50ms")), only("delay-is-right=fail jitter-is-right=pass"), ...quiet("r1", netem("eth1", "delay 150ms 100ms")), only("delay-is-right=pass jitter-is-right=fail"),
    ...quiet("r1", netem("eth1", "delay 150 50")), checks(but(T, "delay-is-tiny")), ...quiet("r1", netem("eth1", "delay 150ms 50")), only("delay-is-right=pass jitter-is-right=fail delay-is-tiny=pass"),
    ...quiet("r1", netem("eth1", "delay 100ms 200ms"), netem("eth0", "delay 150ms 50ms")), only("delay-is-right=fail jitter-is-right=fail both-sides-have-a-delay=pass"), ...quiet("r1", del("eth0"), netem("eth1", "delay 150ms 50ms reorder 25%"), netem("eth1", "delay 150ms 50ms")), on("r1", "tc qdisc show dev eth1"), ...quiet("r1", netem("eth1", "delay 150ms 50ms reorder 25%")), only("nothing-is-lost=fail"),
    ...quiet("r1", del("eth1")), checks(but(T, "there-is-a-delay")),
    // The delay on the way back, and a half of it on each way.
    ...quiet("r1", netem("eth0", "delay 150ms 50ms")), checks(OKT), ...quiet("r1", netem("eth0", "delay 75ms 25ms"), netem("eth1", "delay 0.075s 25ms")), checks(but(OKT, "both-sides-have-a-delay")),
  ],
  "25-task": [
    up("tc-mobile", "good-cable"), checks(M), on("phone", "ping -c 3 172.20.2.10", between(0, 60)),
    ...quiet("phone", netem("eth0", "rate 1mbit")), checks(but(M, "phone-has-netem", "phone-rate")), ...quiet("phone", netem("eth0", "delay 40 10")), only("phone-delay=fail phone-delay-is-tiny=pass phone-rate=pass"),
    ...quiet("phone", netem("eth0", `${RADIO} rate 1mbit`)), checks(HALF), ...quiet("mast", netem("eth1", `${RADIO} rate 4mbit`)), checks(but(HALF, "other-side-is-free", "ping-times-fit")).slice(0, 1).concat("other-side-is-free=fail"),
    ...quiet("mast", del("eth1"), netem("eth0", `rate 4mbit loss 1% delay 40ms 10ms`)), checks(OKM), on("phone", "ping -c 10 -i 0.3 172.20.2.10", between(60, 180)), on("phone", "iperf3 -c 172.20.2.10 -t 3", speed(0.3, 1.2)), on("phone", "iperf3 -c 172.20.2.10 -t 3 -R", speed(0.8, 4.4)),
    ...quiet("mast", tbf("eth0", "4mbit")), checks(but(OKM, "mast-has-netem", "mast-delay", "mast-jitter", "mast-loss", "mast-has-tbf", "ping-times-fit")),
    up("tc-mobile"), checks(OKM), ...quiet("phone", netem("eth0", "slot 500ms")), on("phone", "tc qdisc show dev eth0", /rate 1Mbit slot 500ms 500ms *$/),
    // Five or so replies come together, and in such a group each time is about 100 ms shorter than the one before.
    on("phone", "ping -c 20 -i 0.1 172.20.2.10", pattern({test: out => { const t = [...out.matchAll(/time=([\d.]+) ms/g)].map(m => +m[1]); return Math.max(...t) > 400 && t.filter((x, i) => i && x < t[i - 1] - 50).length >= 9; }, toString: () => "groups"})), ...quiet("phone", netem("eth0", `${RADIO} rate 1mbit`)), checks(but(OKM, "phone-nothing-extra")), ...quiet("phone", del("eth0"), netem("eth0", `${RADIO} rate 1mbit`)), checks(OKM),
  ],
};
