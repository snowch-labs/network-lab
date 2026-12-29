// The commands of the project of Part 3 (docs/projects/slow-download.md), and the checks of each step in the states that a
// learner can reach, for first-network.mjs --steps. Each step: [command, what its output must contain (text or a
// pattern; optional)]. The network is built once (before), and every section starts from there.
const sh = (...faults) => [`for f in ${faults.join(" ")}; do sh /root/scn/slow-download/faults/$f.apply.sh || exit; done`, `fault '${faults.at(-1)}' applied`];
// The checks of a step: those that must pass, and those that only choose a hint.
const STEPS = {
  1: [["loss-says-link-2", "delay-says-link-3"], ["loss-says-link-1", "loss-says-link-3", "delay-says-link-1", "delay-says-link-2"]],
  2: [["film-arrives", "from-is-r2", "pc-has-room"], ["from-is-r1", "from-is-server"]],
  3: [["from-is-r2", "speed-is-right"], ["speed-is-a-number", "speed-is-as-now", "speed-is-one-way", "speed-is-the-link", "speed-is-in-bytes", "speed-is-in-small-units"]],
  4: [["r2-uses-the-window", "film-arrives", "from-is-r2", "pc-has-room"], ["r2-has-a-number", "r2-is-as-at-first", "r2-is-large-enough", "r1-has-more", "pc-has-more"]],
  5: [["watch-asks-for-first-byte"], ["format-has-the-word", "format-is-as-at-first", "format-has-another-time"]],
};
// passing: the checks that pass; every other one of the step fails.
const check = (step, ...passing) => {
  const names = STEPS[step].flat();
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, new RegExp(`LAB-CHECK ${names.map(name => `${name}=${passing.includes(name) ? "pass" : "fail"}`).join(" ")}\\b`)];
};
const done = (step, ...more) => check(step, ...STEPS[step][0], ...more);
const write = (host, file, text) => [`on ${host} "echo '${text}' > ${file}"`];
const loss = text => write("pc", "/etc/report/loss", text), delay = text => write("pc", "/etc/report/delay", text);
const from = text => write("pc", "/etc/load/from", text), speed = text => write("pc", "/etc/report/speed", text);
const relay = (text, host = "r2") => write(host, "/etc/relay/window", text), format = text => write("pc", "/etc/watch/format", text);
// The number in the file comes from the download that ran before, so two of them have to pass. A guest beside three others is slow, so the ranges are wide.
const reads = range => ["on pc rm -f /srv/speed.txt; sleep 14; on pc rm -f /srv/speed.txt; for i in $(seq 40); do on pc test -s /srv/speed.txt && break; sleep 0.5; done; on pc cat /srv/speed.txt", range];
// What the program of step 5 writes, asked for until it is there: one round takes five seconds, and longer in a slow guest.
const watches = (grep, want) => [`for i in $(seq 60); do on pc cat /srv/watch.txt | grep -Eq '${grep}' && break; sleep 0.5; done; on pc cat /srv/watch.txt`, want];
const SLOW = /^0\.[4-9] Mbit\/s$/;
const UP2 = ["done-1"], UP3 = [...UP2, "done-2"], UP4 = [...UP3, "done-3", "begin-4"], UP5 = [...UP4, "done-4", "begin-5"];

export const before = [["lab-up slow-download", "LAB-UP slow-download"]];
export const sections = {
  "1 measure": [
    check(1), ["on pc ping -q -c 200 -i 0.02 10.7.1.1", " 200 received, 0% packet loss"],
    ["on pc ping -q -c 200 -i 0.02 10.7.2.2", /, (3|3\.5|4|4\.5)% packet loss[^]*= [\d.]+\/[1-4]?\d\./], ["on pc ping -q -c 200 -i 0.02 10.7.3.80", /, (3|3\.5|4|4\.5)% packet loss[^]*= 8\d\.\d+\/(8|9|1\d)\d\./],
    reads(SLOW),
  ],
  "1 report": [
    // The loss shows at the server too, so this is the slip to expect. Then the two the wrong way round.
    loss("link-3"), delay("link-3"), check(1, "delay-says-link-3", "loss-says-link-3"),
    loss("link-3"), delay("link-2"), check(1, "loss-says-link-3", "delay-says-link-2"),
    loss("link-1"), delay("link-1"), check(1, "loss-says-link-1", "delay-says-link-1"), loss("the cable"), delay("link-23"), check(1),
    loss("link-2"), delay("link-2"), check(1, "loss-says-link-2", "delay-says-link-2"), loss("link-1"), delay("link-3"), check(1, "loss-says-link-1", "delay-says-link-3"),
    loss("Link 2"), delay("3"), done(1), loss("link-2"), delay("link-3"), done(1),
    // The state that step 1 leaves does not pass step 2.
    check(2, "film-arrives", "pc-has-room", "from-is-server"),
  ],
  // The short connection carries nearly all of the 4 Mbit/s although it loses packets, and the whole way does not. Two speeds beside each other.
  "2 both parts": [
    ...["pc 'kill -- -$(cat /run/load.pid)'"].map(line => [`on ${line}`]),
    ["for a in 10.7.2.2 10.7.3.80; do on pc iperf3 -c $a -t 4 -R | grep -E 'sender|receiver'; done", /^\[[^\]]*\][^\n]*[1-3]\.\d+ Mbits\/sec +\d\d +sender\n[^\n]*[1-3]\.\d+ Mbits\/sec[^\n]*\n[^\n]* +\d+ +sender\n[^\n]*(\d{3} Kbits|1\.[0-2]\d Mbits)/],
  ],
  "2 r1": [sh(...UP2), from("10.7.1.1"), check(2, "film-arrives", "pc-has-room", "from-is-r1"), reads(SLOW)],
  "2 r2": [
    sh(...UP2), from("10.7.2.2"), done(2), reads(/^(0\.9|[12]\.\d) Mbit\/s$/),
    from("10.7.3.1"), done(2), from("10.7.2.1"), check(2, "film-arrives", "pc-has-room", "from-is-r1"), from("r2"), check(2, "pc-has-room"),
    from("10.7.2.2"), write("pc", "/etc/load/window", "5000"), check(2, "film-arrives", "from-is-r2"),
  ],
  "3 the number": [
    sh(...UP3), check(3, "from-is-r2"),
    speed("2"), check(3, "from-is-r2", "speed-is-a-number", "speed-is-as-now"), speed("4"), check(3, "from-is-r2", "speed-is-a-number", "speed-is-the-link"),
    speed("0.1"), check(3, "from-is-r2", "speed-is-a-number", "speed-is-in-bytes"), speed("800000"), check(3, "from-is-r2", "speed-is-a-number", "speed-is-in-small-units"),
    speed("5"), check(3, "from-is-r2", "speed-is-a-number", "speed-is-the-link"), speed("1.6"), check(3, "from-is-r2", "speed-is-a-number", "speed-is-one-way"), speed("1.3"), check(3, "from-is-r2", "speed-is-a-number"), speed("slow"), check(3, "from-is-r2"), speed("0.8 MB/s"), check(3, "from-is-r2"),
    ...["0.8", "0,8", "0.8 Mbit/s", "0.8 Mbps", "0.8 Mb/s", ".8"].flatMap(text => [speed(text), done(3, "speed-is-a-number")]),
    from("10.7.1.1"), check(3, "speed-is-a-number", "speed-is-right"),
  ],
  "4 the speed": [
    // The learner's number of step 3 is what the download has now. Then the window that fills 3 Mbit/s.
    sh(...UP4), reads(SLOW), check(4, "film-arrives", "from-is-r2", "pc-has-room", "r2-has-a-number", "r2-is-as-at-first"),
    ["on r2 ping -q -c 5 -i 0.3 10.7.3.80", /= 20\d\./], relay("75000"), done(4, "r2-has-a-number", "r2-is-large-enough"), reads(/^[1-3]\.\d Mbit\/s$/),
  ],
  "4 other windows": [
    sh(...UP4), write("pc", "/etc/load/window", "100000"), relay("100000", "r1"),
    check(4, "film-arrives", "from-is-r2", "pc-has-room", "r2-has-a-number", "r2-is-as-at-first", "r1-has-more", "pc-has-more"),
    relay("50000"), check(4, "film-arrives", "from-is-r2", "pc-has-room", "r2-has-a-number", "r1-has-more", "pc-has-more"),
    // The download that runs keeps its old window, so wait until it has ended.
    relay("many"), ["sleep 14"], check(4, "from-is-r2", "pc-has-room", "r1-has-more", "pc-has-more"),
    ["on r2 'echo 1000000 >> /etc/relay/window'"], done(4, "r2-has-a-number", "r2-is-large-enough", "r1-has-more", "pc-has-more"),
    write("pc", "/etc/load/window", "5000"), check(4, "r2-uses-the-window", "film-arrives", "from-is-r2", "r2-has-a-number", "r2-is-large-enough", "r1-has-more"), write("pc", "/etc/load/window", "20000"),
    // Straight from the server again: the window of r2 does not count then.
    from("10.7.3.80"), ["sleep 12"], check(4, "film-arrives", "pc-has-room", "r2-has-a-number", "r2-is-large-enough", "r1-has-more"),
    // The program that loads the film was stopped: the address and the number are right, and no film comes.
    from("10.7.2.2"), ["on pc 'kill -- -$(cat /run/load.pid)'"], check(4, "from-is-r2", "pc-has-room", "r2-has-a-number", "r2-is-large-enough", "r1-has-more"),
    // A word written after the Check of step 4 does not spoil step 5.
    relay("many"), sh("begin-5"), ["on r2 tail -1 /etc/relay/window", /^75000$/],
  ],
  "5 the times": [
    sh(...UP5), watches("^[4-9]", /^[4-9]\.\d+$/), check(5, "format-is-as-at-first"),
    format("%{time_connect}"), watches("^0", /^0\.\d+$/), check(5, "format-has-another-time"),
    format("%{time_first}"), watches("unknown", "unknown --write-out variable"), check(5),
    ["on pc 'echo %{time_starttransfer} > /etc/watch/format'"], watches("^[34]", /^[34]\.\d+$/), check(5, "watch-asks-for-first-byte", "format-has-the-word"),
    // The same time, seen in another way.
    [`on pc "curl -s -o /dev/null -w '%{time_connect} %{time_starttransfer} %{time_total}' http://10.7.2.2/list"`, /^0\.\d+ [34]\.\d+ [4-9]\.\d+$/],
    // Nothing piles up from request to request: at most one request is on its way at the server, with two programs.
    ["sleep 8; ps -eo args | grep -Ec '^(sh /etc/lab/list|cat /srv/list)'", /^[0-2]$/],
  ],
  "5 the word": [
    sh(...UP5), format("time_starttransfer"), check(5, "format-has-the-word"), format("%{time_total} %{time_starttransfer}"), done(5, "format-has-the-word", "format-is-as-at-first"),
    // Straight on, with the film still loading, as the page does it.
    watches(" [34]", /^[4-9]\.\d+ [34]\.\d+$/), ["on pc pgrep curl | wc -l", /^[01]$/],
  ],
  // The page builds the start of a step anew after a reload or Reset network. 5 is the longest.
  "rebuild": [[`lab-up slow-download ${UP5.join(" ")}`, `LAB-UP slow-download ${UP5.join(" ")}`], check(5, "format-is-as-at-first"), ["on r2 cat /etc/relay/window; on pc cat /etc/load/from", /^75000\n10\.7\.2\.2$/]],
};
