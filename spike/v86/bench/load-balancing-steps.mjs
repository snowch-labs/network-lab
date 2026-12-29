// The commands that chapter 29 (docs/chapters/load-balancing.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the network must still be broken (issue #20).
// Which server a visitor gets depends on the machine, so no step names one where several share the visitors.
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const all = (names, result = true) => Object.fromEntries(names.map(n => [n, result]));
const but = (state, ...names) => ({...state, ...Object.fromEntries(names.map(n => [n, !state[n]]))});   // the same, with these the other way round
const without = (state, ...names) => Object.fromEntries(Object.entries(state).filter(([n]) => !names.includes(n)));
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 6 ${c}'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/;
const on = (host, command, want, stop) => [`on ${host} ${command}`, want, stop];
const sh = (host, command, want = NONE) => [`on ${host} '${command}'`, want];
const wait = seconds => [`sleep ${seconds}`, NONE];
// Lines of an output, without what follows the end of a line. TIME stands for a time that changes.
const lines = (...l) => new RegExp("^" + l.map(x => esc(x).replace(/TIME/g, "\\d\\d:\\d\\d:\\d\\d\\.\\d+")).join(" *\\n") + " *$");
const READY = "BIRD 2.0.12 ready.", TABLE = "Table master4:";
const ASK = "curl -K /etc/visitors";
const twelve = Array.from({length: 12}, (_, i) => 11 + i);
const FAILED = p => `curl: \\(7\\) Failed to connect to 10\\.${p}\\.50\\.1 port 80 after \\d+ ms: Couldn't connect to server`;
// Twelve lines, each a page from one of these servers, for the right visitor; every one of them, or some, or an error.
const pages = (p, servers, where = "") => on("visitors", ASK, new RegExp("^" + twelve.map(i => `Hello, 10\\.${p}\\.9\\.${i}\\. This is web[${servers}]${where}\\.`).join("\\n") + "$"));
const mixed = (p, servers, where = "") => { const [command, want] = pages(p, servers, where); return [command, new RegExp(`^(?=[^]*web(\\d)[^]*web(?!\\1)\\d)${want.source.slice(1)}`)]; };
const some = p => on("visitors", ASK, new RegExp(`^(?=[^]*Hello)(?=[^]*Failed)${twelve.map(i => `(?:Hello, 10\\.${p}\\.9\\.${i}\\. This is web1\\.|${FAILED(p)})`).join("\\n")}$`));
const errors = p => on("visitors", ASK, new RegExp(`^${twelve.map(() => FAILED(p)).join("\\n")}$`));
const lo = (host, ...addresses) => on(host, "ip addr show dev lo", lines("1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000", "    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00", "    inet 127.0.0.1/8 scope host lo", "       valid_lft forever preferred_lft forever",
  ...addresses.flatMap(a => [`    inet ${a} scope global lo`, "       valid_lft forever preferred_lft forever"]), "    inet6 ::1/128 scope host", "       valid_lft forever preferred_lft forever"));
const add = (host, address, dev = "lo") => on(host, `ip addr add ${address} dev ${dev}`, NONE), del = (host, address, dev = "lo") => on(host, `ip addr del ${address} dev ${dev}`, NONE);
const start = host => on(host, "bird", NONE), stop = host => on(host, "pkill bird", NONE), pageOff = host => on(host, "pkill nginx", NONE), pageOn = host => on(host, "nginx", NONE);
const session = (host, name, state) => on(host, "birdc show protocols", new RegExp(`\\n${name} +BGP +--- +${state}`));
const file = (host, about, own, address, as, imp, exp) => on(host, `cat /etc/bird/${about}.conf`, lines(`local as ${own};`, `neighbor ${address} as ${as};`, `ipv4 { import ${imp}; export ${exp}; };`));
// The route to the shared address in ip route: one way, or several.
const shared = (host, net, ...via) => on(host, "ip route", new RegExp("(^|\\n)" + esc(net) + (via.length === 1 ? ` via ${esc(via[0])} dev eth\\d proto bird metric 32` : ` proto bird metric 32 *\\n${via.map(v => `\\tnexthop via ${esc(v)} dev eth0 weight 1`).join(" *\\n")}`) + " *(\\n10|$)"));
const way = (first, net, [name, via, eth, path], full = true) => [`${(first ? net : "").padEnd(20)} unicast [${name} TIME] ${first ? "* " : ""}(100) [AS${path.split(" ").pop()}i]`, `\tvia ${via} on ${eth}`,
  ...(full ? ["\tType: BGP univ", "\tBGP.origin: IGP", `\tBGP.as_path: ${path}`, `\tBGP.next_hop: ${via}`, "\tBGP.local_pref: 100"] : [])];
const ways = (host, address, net, ...w) => on(host, `birdc show route for ${address} all`, lines(READY, TABLE, ...w.flatMap((x, i) => way(!i, net, x))));
const ask = (host, address, want) => on(host, `curl http://${address}`, want);
const RUN = (...h) => h.map(n => `${n}-runs-bird`), PAGE = (...h) => h.map(n => `${n}-page-runs`), TYPED = (...h) => h.map(n => `nobody-typed-a-route-on-${n}`), NOWHERE = (...r) => [...r.map(n => `${n}-has-no-service-address`), "visitors-have-no-service-address"];

const OLD1 = {...all(["leaf1-has-three-ways", "web3-has-the-address"], false), ...all(["every-visitor-gets-a-page", "web1-has-the-address", "web2-has-the-address", "web3-eth0-is-as-planned", ...TYPED("leaf1"), ...NOWHERE("leaf1"), ...PAGE("web1", "web2", "web3")]), ...all(["web3-has-another-prefix", "web3-has-another-address"], false), ...all(RUN("leaf1", "web1", "web2", "web3"))};
const OK1 = but(OLD1, "leaf1-has-three-ways", "web3-has-the-address");
const OLD2 = {...all(["oslo-answers-oslo", "r1-still-knows-the-way-to-rome", "web2-has-the-planned-address"], false), ...all(["rome-answers-rome", "web1-has-the-planned-address", ...TYPED("r1", "r2"), ...NOWHERE("r1", "r2"), ...PAGE("web1", "web2"), "web2-has-the-half"]), "web2-has-the-whole": false, ...all(RUN("r1", "r2", "web1", "web2"))};
const OK2 = but(OLD2, "oslo-answers-oslo", "r1-still-knows-the-way-to-rome", "web2-has-the-planned-address", "web2-has-the-half", "web2-has-the-whole");
const OLD3 = {...all(["web2-is-taken-out", "web2-asks-for-its-page", "every-visitor-gets-a-page"], false), ...all(["web2-page-is-still-off", "leaf1-has-the-way-to-web1", "web1-watch-runs", "web2-watch-runs", "web1-watch-is-unchanged", "web2-watch-is-unchanged", ...PAGE("web1"), ...TYPED("leaf1")]), "web2-asks-at-the-shared-address": false, ...all(RUN("leaf1", "web1", "web2"))};
const OK3 = but(OLD3, "web2-is-taken-out", "web2-asks-for-its-page", "every-visitor-gets-a-page");
const NEED4 = ["web2-has-a-session", "r1-has-both-ways-in-oslo", "oslo-answers-oslo", "r1-still-knows-the-way-to-rome", "web2-has-the-planned-address", "web3-has-the-planned-address", "web2-file-is-as-planned", "web1-page-runs"];
const OLD4 = {...all(NEED4, false), ...all(["web1-has-the-planned-address", ...PAGE("web2", "web3"), ...["web1", "web3", "r1", "r2"].map(n => `${n}-keeps-its-files`), ...TYPED("r1", "r2"), ...NOWHERE("r1", "r2")]), ...all(["web2-form-is-filled", "web2-file-has-no-mistake"], false), ...all(RUN("r1", "r2", "web1", "web3")), "web2-runs-bird": false};
const OK4 = all(Object.keys(OLD4));
const PLAN = "10.7.50.1/24", HALF = "10.7.50.1/25", ONE = "10.7.50.1/32", FORM = "/etc/bird/r1.conf";
const fill = (from, to) => on("web2", `sed -i s/${from}/${to}/ ${FORM}`, NONE);
const FILL = [fill("MY-AS", 65060), fill("THEIR-ADDRESS", "10.7.1.1"), fill("THEIR-AS", 65010)];
const web3 = [del("web3", HALF), add("web3", PLAN)];
const question = q => sh("web2", `echo ${q} > /etc/watch/question`);

export const sections = {
  "29.1": [
    up("svc-three-servers"), mixed(0, "123"), mixed(0, "123"),
    ["on visitors 'curl -K /etc/visitors > /tmp/one; curl -K /etc/visitors > /tmp/two; cmp /tmp/one /tmp/two && echo same'", "same"],
    shared("leaf1", "10.0.50.1", "10.0.1.11", "10.0.1.12", "10.0.1.13"), lo("web1", "10.0.50.1/32"), file("web1", "leaf1", 65050, "10.0.1.1", 65001, "none", "all"),
    on("web1", "birdc show route export leaf1", lines(READY, TABLE, `${"10.0.50.1/32".padEnd(20)} unicast [direct1 TIME] * (240)`, "\tdev lo")),
    on("web1", "cat /var/log/nginx/access.log", /^(10\.0\.9\.\d+ "GET \/ HTTP\/1\.1" 200\n?)+$/), stop("web3"), wait(3), pages(0, "12"), start("web3"), wait(8), shared("leaf1", "10.0.50.1", "10.0.1.11", "10.0.1.12", "10.0.1.13"), mixed(0, "123"),
    ["free -m"],
  ],
  "29.1-fix": [
    up("svc-idle-server", "no-address"), checks(OLD1), pages(7, "12"), session("leaf1", "web1", "up"), session("leaf1", "web2", "up"), session("leaf1", "web3", "up"),
    on("leaf1", "birdc show route for 10.7.50.1", /^(?=[^]*via 10\.7\.1\.11 )(?=[^]*via 10\.7\.1\.12 )(?![^]*10\.7\.1\.13)/), lo("web3"), lo("web1", ONE),
    ...everywhere(["leaf1", "web1", "web2", "web3", "visitors"], [ASK, "ip route", "ip addr show dev lo", "cat /etc/bird/leaf1.conf", "cat /var/log/nginx/access.log"]), checks(OLD1),
    on("web3", "pkill bird", NONE), start("web3"), wait(8), checks(OLD1),
    add("web3", ONE), checks(OK1), mixed(7, "123"),
  ],
  "29.1-more": [
    up("svc-idle-server", "no-address"), add("web3", PLAN), checks(but(OLD1, "web3-has-another-prefix")), add("web3", ONE), checks(but(OLD1, "leaf1-has-three-ways", "web3-has-another-prefix")), del("web3", ONE), del("web3", PLAN),
    add("web3", "10.7.50.3/32"), checks(but(OLD1, "web3-has-another-address")), del("web3", "10.7.50.3/32"), add("web3", ONE, "eth0"), checks(but(OLD1, "web3-eth0-is-as-planned")),
    add("web3", ONE), checks(but(OK1, "web3-eth0-is-as-planned")), del("web3", ONE, "eth0"), checks(OK1), del("web3", ONE), on("web3", "ip addr add 10.7.50.1 dev lo", NONE), checks(OK1),
  ],
  "29.1-other": [
    up("svc-idle-server", "no-address"), add("leaf1", ONE), checks(but(without(OLD1, "every-visitor-gets-a-page", "leaf1-has-three-ways"), "leaf1-has-no-service-address")), del("leaf1", ONE), add("visitors", ONE), checks(but(without(OLD1, "every-visitor-gets-a-page"), "visitors-have-no-service-address")), del("visitors", ONE),
    on("leaf1", "ip route add 10.7.50.1 via 10.7.1.13", NONE), checks(but(without(OLD1, "every-visitor-gets-a-page"), ...TYPED("leaf1"))),
  ],
  "29.2": [
    up("svc-two-cities"), pages(0, "1", ", in Oslo"), ways("r1", "10.0.50.1", "10.0.50.0/24", ["web1", "10.0.1.11", "eth0", "65050"], ["r2", "10.0.12.2", "eth1", "65002 65050"]), shared("r1", "10.0.50.0/24", "10.0.1.11"), lo("web1", "10.0.50.1/24"),
    on("r1", "cat /etc/bird/ways.conf", "merge paths on;"), ask("pc", "10.0.50.1", /^Hello, 10\.0\.8\.10\. This is web2, in Rome\.$/), stop("web1"), wait(3), pages(0, "2", ", in Rome"), start("web1"), wait(10), pages(0, "1", ", in Oslo"), ["free -m"],
  ],
  "29.2-fix": [
    up("svc-far-city", "other-prefix"), checks(OLD2), pages(7, "2", ", in Rome"), on("r1", "ip route", /\n10\.7\.50\.0\/25 via 10\.7\.12\.2 dev eth1 proto bird metric 32 *\n10\.7\.50\.0\/24 via 10\.7\.1\.11 dev eth0 proto bird metric 32 *$/), lo("web1", PLAN), lo("web2", HALF),
    ...everywhere(["r1", "r2", "web1", "web2", "visitors", "pc"], [ASK, "birdc show route for 10.0.50.1 all", "curl http://10.0.50.1"]), checks(OLD2),
    del("web2", HALF), wait(2), checks(but(OLD2, "oslo-answers-oslo", "rome-answers-rome", "web2-has-the-half")), add("web2", PLAN), checks(OK2), pages(7, "1", ", in Oslo"), ask("pc", "10.7.50.1", "web2, in Rome"),
  ],
  "29.2-more": [
    // Both on web2; the half on both servers; one address alone.
    up("svc-far-city", "other-prefix"), add("web2", PLAN), wait(2), checks(but(OLD2, "r1-still-knows-the-way-to-rome", "web2-has-the-whole")), del("web2", HALF), checks(OK2), add("web2", "10.7.50.1/26"), wait(2), checks(but(OK2, "oslo-answers-oslo", "web2-has-the-planned-address")), del("web2", "10.7.50.1/26"), add("web2", PLAN, "eth0"), checks(but(OK2, "web2-has-the-planned-address")), del("web2", PLAN, "eth0"), checks(OK2),
    del("web2", PLAN), add("web2", HALF), del("web1", PLAN), add("web1", HALF), wait(2), checks(but(OLD2, "oslo-answers-oslo", "web1-has-the-planned-address")),
  ],
  "29.3": [
    up("svc-page-off", "page-off"), some(0), shared("leaf1", "10.0.50.1", "10.0.1.11", "10.0.1.12"), on("leaf1", "ping -c 1 10.0.1.12", "1 received"), ask("leaf1", "10.0.1.12", "curl: (7) Failed to connect to 10.0.1.12 port 80 after"), del("web2", "10.0.50.1/32"), wait(3), pages(0, "1"), shared("leaf1", "10.0.50.1", "10.0.1.11"),
  ],
  "29.3-fix": [
    up("svc-wrong-question", "asks-the-wrong-thing"), checks(OLD3), some(7), on("web2", "cat /etc/watch/question", /^ping -c 1 10\.7\.1\.12$/), on("web1", "cat /etc/watch/question", /^curl -s -f http:\/\/10\.7\.1\.11$/),
    on("web1", "cat /etc/watch/watch.sh", lines("while sleep 1", "do", "  if sh /etc/watch/question", "  then ip addr add 10.7.50.1/32 dev lo", "  else ip addr del 10.7.50.1/32 dev lo", "  fi", "done")),
    ...everywhere(["leaf1", "web1", "web2", "visitors"], [ASK, "ip route", "ping -c 1 10.0.1.12", "curl http://10.0.1.12", "ip addr del 10.0.50.1/32 dev lo"]), checks(OLD3), del("web2", ONE), wait(3), checks(OLD3),
    question("curl -s -f http://10.7.1.12"), checks(OK3), pages(7, "1"), pageOn("web2"), wait(4), shared("leaf1", "10.7.50.1", "10.7.1.11", "10.7.1.12"), checks(but(without(OK3, "web2-is-taken-out"), "web2-page-is-still-off")), mixed(7, "12"),
  ],
  "29.3-more": [
    // The shared address in the question; the web server started; BIRD stopped; a question that always fails; other right ways.
    up("svc-wrong-question", "asks-the-wrong-thing"), question("curl -s -f http://10.7.50.1"), wait(2), ["for i in $(seq 16); do on web2 'ip -4 -o addr show dev lo | grep -c 50.1'; sleep 0.3; done | sort | uniq", /^0\n1$/],
    checks(but(without(OLD3, "web2-is-taken-out", "every-visitor-gets-a-page"), "web2-asks-at-the-shared-address")), question("false"), wait(3), checks(but(OLD3, "web2-is-taken-out", "every-visitor-gets-a-page")),
    question("curl 10.7.1.12"), checks(OK3), question("curl -s -f -m 2 http://127.0.0.1/"), checks(OK3), question("wget -q -O /dev/null http://10.7.1.12"), checks(OK3), question("curl -s -f http://10.7.1.12/index.html"), checks(OK3), question("timeout 2 curl -s -f http://10.7.1.12"), checks(OK3), question("pgrep nginx"), wait(3), checks(but(OLD3, "web2-is-taken-out", "every-visitor-gets-a-page")),
    question("ping -c 1 10.7.1.12"), sh("web2", "echo curl -s -f http://10.7.1.12 >> /etc/watch/question"), wait(3), checks(but(OLD3, "web2-is-taken-out", "every-visitor-gets-a-page")), question("curl -s -f http://10.7.1.11"), wait(3), checks(OLD3),
    stop("web2"), wait(2), checks(without(but(OLD3, "every-visitor-gets-a-page", "web2-runs-bird"), "leaf1-has-the-way-to-web1")),
  ],
  "29-task": [
    up("svc-task", "not-finished"), ["free -m"], checks(OLD4), pages(7, "3", ", in Rome"), on("web2", `cat ${FORM}`, lines("local as MY-AS;", "neighbor THEIR-ADDRESS as THEIR-AS;", "ipv4 { import none; export all; };")), lo("web1", PLAN), lo("web2"), lo("web3", HALF),
    ...web3, wait(2), errors(7), checks(but(OLD4, "web3-has-the-planned-address", "r1-still-knows-the-way-to-rome")), pageOn("web1"), pages(7, "1", ", in Oslo"), checks(but(OLD4, "web3-has-the-planned-address", "r1-still-knows-the-way-to-rome", "oslo-answers-oslo", "web1-page-runs")),
    add("web2", PLAN), FILL[0], ["on web2 bird", /syntax error/], FILL[1], FILL[2], start("web2"), checks(OK4), mixed(7, "12", ", in Oslo"),
  ],
  "29-task-more": [
    // web2 without its address; a file with the wrong number, then BIRD told to read it again.
    up("svc-task", "not-finished"), ...web3, pageOn("web1"), ...FILL, checks(but(OK4, "web2-has-a-session", "r1-has-both-ways-in-oslo", "web2-has-the-planned-address", "web2-runs-bird")), start("web2"), checks(but(OK4, "r1-has-both-ways-in-oslo", "web2-has-the-planned-address")),
    add("web2", ONE), checks(but(OK4, "r1-has-both-ways-in-oslo", "web2-has-the-planned-address")), del("web2", ONE), add("web2", PLAN), checks(OK4),
    fill(65010, 65020), on("web2", "birdc configure", "Reconfiguration in progress"), wait(2), checks(but(OK4, "web2-has-a-session", "r1-has-both-ways-in-oslo", "web2-file-is-as-planned")), fill(65020, 65010), on("web2", "birdc configure", "Reconfiguration in progress"), checks(OK4),
  ],
  "29-task-each": [
    // Each part left out.
    up("svc-task", "not-finished"), ...FILL, add("web2", PLAN), start("web2"), wait(8), checks(but(OK4, "oslo-answers-oslo", "r1-still-knows-the-way-to-rome", "web3-has-the-planned-address", "web1-page-runs")), ...web3, wait(2), on("visitors", ASK, /Failed to connect/), checks(but(OK4, "oslo-answers-oslo", "web1-page-runs")),
    pageOn("web1"), checks(OK4), on("visitors", "curl -m 2 http://10.7.50.1", /^Hello, 10\.7\.9\.11\. This is web[12], in Oslo\.$/),
  ],
};
