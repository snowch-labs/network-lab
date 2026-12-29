// The commands of the project "One address, three servers" (docs/projects/three-servers.md), and the checks of each step in the
// states that a learner can reach, for first-network.mjs --steps. Each step: [command, what its output must contain (text or a
// pattern; optional)]. The network is built once (before), and every section starts from there.
const FAULTS = "/root/scn/three-servers/faults";
const sh = (...faults) => [`for f in ${faults.join(" ")}; do sh ${FAULTS}/$f.apply.sh || exit; done`, `fault '${faults.at(-1)}' applied`];
const WEB = ["web1", "web2", "web3"], each = (name, hosts = WEB) => hosts.map(host => `${host}-${name}`);
const ROUTER = ["router-has-it-not", "visitors-have-it-not", "nobody-typed-on-the-router"], RIGHT = [...each("has-its-own"), ...each("page-runs"), ...ROUTER];
const TWO = ["web2", "web3"];
// The checks of a step, as in site/projects/three-servers/project-steps.mjs: those that must pass, those that only choose a hint, and those that
// run first, because they wait until the routes have settled.
const STEPS = {
  1: [[...RIGHT, "web1-has-the-address", "web2-has-it-not", "web3-has-it-not", "web1-has-no-network-on-lo", "web1-sends-every-page"], ["web1-eth0-on"], ["router-asks-again"]],
  2: [[...each("has-its-own", TWO), ...each("page-runs", TWO), ...ROUTER, "web2-has-the-address", "web3-has-it-not", "web2-has-no-network-on-lo", "web2-sends-every-page", "router-heard-it"], ["web2-eth0-on", "router-knows-web2"]],
  3: [[...RIGHT, ...each("has-it-on-lo"), ...each("has-no-network-on-lo"), "every-visitor-gets-a-page"], [...each("eth0-on"), ...each("runs-bird"), "router-runs-bird", "router-has-three-sessions", "router-merges"], ["router-has-three-ways"]],
  4: [[...RIGHT, ...each("has-it-on-lo"), ...each("has-no-network-on-lo"), "every-visitor-gets-a-page"], [...each("eth0-on"), ...each("runs-bird"), "router-runs-bird", "router-merges"], ["router-has-two-ways"]],
  5: [[...RIGHT, ...each("has-it-on-lo"), ...each("has-no-network-on-lo"), "every-visitor-gets-a-page", "company-gets-two-servers"], [...each("eth0-on"), ...each("runs-bird"), "router-runs-bird", "router-merges", "router-setting-changed"], ["router-has-three-ways"]],
};
// want: {name: true or false} for the checks that do not have their usual result (pass, and for a hint check: see HINT); null is either.
const HINT = {"router-setting-changed": false, "router-knows-web2": false};
const check = (step, want = {}) => {
  const [must, hint, first = []] = STEPS[step], names = [...first, ...must, ...hint];
  const line = names.map(name => `${name}=${want[name] === null ? "(pass|fail)" : (want[name] ?? HINT[name] ?? true) ? "pass" : "fail"}`).join(" ");
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, new RegExp(`LAB-CHECK ${line}\\b`)];
};
const off = (...names) => Object.fromEntries(names.map(name => [name, false])), on = (...names) => Object.fromEntries(names.map(name => [name, true]));
const either = (...names) => Object.fromEntries(names.map(name => [name, null]));
const cmd = (host, ...commands) => [commands.map(command => `on ${host} "${command}"`).join("; ")];
const VISITORS = "on visitors curl -sS -K /etc/visitors 2>&1", A = "10.9.1.100", LOST = /^(curl: \((28|7)\)[^\n]*\n?){12}$/;
const pages = web => new RegExp(`^(Hello, 10\\.9\\.9\\.\\d+\\. This is ${web}\\.\\n?){12}$`);
const COUNT = "on visitors curl -sS -K /etc/visitors 2>&1 | grep -o 'web[123]\\|curl' | sort | uniq -c";
const COMPANY = "on visitors curl -sS -K /etc/company 2>&1 | grep -o 'web[123]\\|curl' | sort | uniq -c | wc -l";
const UP2 = ["done-1", "begin-2"], UP3 = [...UP2, "done-2", "begin-3"], UP4 = [...UP3, "done-3"], UP5 = [...UP4, "done-4", "begin-5"];
const KNOWN = on("router-knows-web2");
const NONE = off("web1-has-the-address", "web1-sends-every-page");

export const before = [["lab-up three-servers", "LAB-UP three-servers"]];
export const sections = {
  "1 one server": [
    check(1, NONE), [VISITORS, LOST],
    // A second server has it too; only the wrong one has it.
    cmd("web2", `ip addr add ${A}/24 dev eth0`), check(1, {...NONE, ...off("web2-has-it-not")}),
    cmd("web1", `ip addr add ${A}/24 dev eth0`), check(1, {...off("web2-has-it-not"), ...either("web1-sends-every-page")}),
    cmd("web2", `ip addr del ${A}/24 dev eth0`), check(1), [VISITORS, pages("web1")],
    ["on router ip neigh", new RegExp(`${A.replaceAll(".", "\\.")} dev eth0 lladdr`)],
    // The other right ways: /32 on eth0, and /32 on lo. With /24 on lo, web1 would answer for the whole network.
    cmd("web1", `ip addr del ${A}/24 dev eth0`, `ip addr add ${A}/32 dev eth0`), check(1),
    cmd("web1", `ip addr del ${A}/32 dev eth0`, `ip addr add ${A}/32 dev lo`), check(1),
    cmd("web1", `ip addr del ${A}/32 dev lo`, `ip addr add ${A}/24 dev lo`), check(1, off("web1-has-no-network-on-lo")),
    cmd("web1", `ip addr del ${A}/24 dev lo`),
    // A route on the router reaches the address too, and is not ARP's way.
    cmd("web1", `ip addr add ${A}/32 dev lo`), cmd("router", `ip route add ${A} via 10.9.1.11`), check(1, off("nobody-typed-on-the-router")),
  ],
  "2 taking over": [
    sh(...UP2), [VISITORS, LOST],
    check(2, off("web2-has-the-address", "web2-sends-every-page")),
    ["on web2 arping -U -c 1 -I eth0 10.9.1.100; echo status $?"],
    cmd("web2", `ip addr add ${A}/24 dev eth0`), check(2, off("web2-sends-every-page")), ["sleep 40; " + VISITORS, LOST],
    ["on router ip neigh; on web2 ip link show dev eth0"],
    ["on web2 arping -U -c 3 -I eth0 10.9.1.100", /Sent 3 probe/], [VISITORS, pages("web2")], check(2, KNOWN),
    ["sleep 12; on router cat /run/heard; on router ip neigh"], check(2, KNOWN),
    // web2 is off and on again: it gets its default route back by itself.
    ["on web2 ip link set eth0 down; on web2 ip link set eth0 up; sleep 4"], check(2, KNOWN),
  ],
  "2 other ways": [
    sh(...UP2), cmd("web2", `ip addr add ${A}/32 dev lo`),
    // The router forgets the entry by hand: the pages come, and nobody announced anything.
    cmd("router", `ip neigh del ${A} dev eth0`), [VISITORS, pages("web2")], check(2, {...off("router-heard-it"), ...KNOWN}),
    // Then the announcement mends that too.
    ["on web2 arping -A -c 2 -I eth0 10.9.1.100", /Sent 2 probe/], check(2, KNOWN),
    // -A alone, and a ping from the address.
    ["lab-up three-servers done-1 begin-2", "LAB-UP three-servers"], cmd("web2", `ip addr add ${A}/24 dev eth0`), ["on web2 arping -A -c 2 -I eth0 10.9.1.100", /Sent 2 probe/], check(2, KNOWN),
    // The answer, as the scenario does it, passes, and does not pass step 3.
    ["lab-up three-servers done-1 begin-2 done-2", "LAB-UP three-servers"], check(2, KNOWN),
  ],
  "3 three at once": [
    sh(...UP3), [VISITORS, pages("web2")],
    check(3, off("router-has-three-ways", ...each("has-it-on-lo"), ...each("runs-bird"), "router-has-three-sessions", "router-merges")),
    ["on router birdc show protocols"], ["on web1 cat /etc/bird/router.conf"], ["on router cat /etc/bird/ways.conf", "merge paths off;"],
    cmd("web1", `ip addr add ${A}/32 dev lo`, "bird"), cmd("web2", `ip addr del ${A}/24 dev eth0`, `ip addr add ${A}/32 dev lo`, "bird"), cmd("web3", `ip addr add ${A}/32 dev lo`, "bird"),
    ["sleep 8; on router ip route", /10\.9\.1\.100 via 10\.9\.1\.1[123] dev eth0 proto bird/],
    check(3, off("router-has-three-ways", "router-merges")),
    ["on router sed -i s/off/on/ /etc/bird/ways.conf"], check(3, off("router-has-three-ways")),
    ["on router birdc configure", "Reconfigur"], check(3), ["on router ip route", /10\.9\.1\.100 proto bird metric 32 *\n(\s+nexthop via 10\.9\.1\.1[123] dev eth0 weight 1 *\n?){3}/],
    [COUNT],
  ],
  "3 the address in another place": [
    // The files in another order: the router first, then the servers. Then the address on eth0 only, and a whole network on lo.
    sh(...UP3), ["on router 'echo merge paths limit 3\\; > /etc/bird/ways.conf; cat /etc/bird/ways.conf; birdc configure'", /merge paths limit 3;[^]*Reconfigur/],
    // web2 keeps the address on eth0 beside the one on lo.
    cmd("web1", "bird", `ip addr add ${A}/32 dev lo`), cmd("web2", "bird", `ip addr add ${A}/32 dev lo`), cmd("web3", "bird", `ip addr add ${A}/32 dev lo`), check(3),
    cmd("web3", `ip addr del ${A}/32 dev lo`, `ip addr add ${A}/24 dev eth0`), check(3, off("router-has-three-ways", "web3-has-it-on-lo", "router-has-three-sessions")),
    cmd("web3", `ip addr del ${A}/24 dev eth0`, `ip addr add ${A}/24 dev lo`), check(3, {...off("router-has-three-ways", "web3-has-it-on-lo", "web3-has-no-network-on-lo", "router-has-three-sessions"), ...either("every-visitor-gets-a-page")}),
  ],
  "3 the address left on eth0": [
    // Two states that step 2 accepts: /25 on eth0, and the address of the service before web2's own. BIRD must not take it for its end of the session.
    sh("done-1", "begin-2"), cmd("web2", `ip addr add ${A}/25 dev eth0`, "arping -U -c 2 -I eth0 10.9.1.100"), check(2, KNOWN), sh("begin-3"),
    cmd("web1", `ip addr add ${A}/32 dev lo`, "bird"), cmd("web2", `ip addr add ${A}/32 dev lo`, "bird"), cmd("web3", `ip addr add ${A}/32 dev lo`, "bird"),
    ["on router 'sed -i s/off/on/ /etc/bird/ways.conf; birdc configure'"], check(3),
    cmd("web2", "pkill bird", `ip addr del ${A}/25 dev eth0`, "ip addr del 10.9.1.12/24 dev eth0", `ip addr add ${A}/24 dev eth0`, "ip addr add 10.9.1.12/24 dev eth0", "sleep 1; bird"),
    ["on web2 ip addr show dev eth0", /inet 10\.9\.1\.100\/24[^]*inet 10\.9\.1\.12\/24 scope global secondary/], ["sleep 6"], check(3),
  ],
  "2 after BGP in step 1": [
    cmd("web1", `ip addr add ${A}/32 dev lo`, "bird"), cmd("router", "bird"), ["sleep 6; on router ip route", /10\.9\.1\.100 via 10\.9\.1\.11 dev eth0 proto bird/], check(1),
    sh("begin-2"), [VISITORS, LOST], check(2, off("web2-has-the-address", "web2-sends-every-page")),
  ],
  "4 one stops": [
    sh(...UP4), check(4, off("router-has-two-ways")),
    ["on web2 ip link set eth0 down"], [COUNT, /curl/], [COUNT], check(4, off("web2-eth0-on")), [COUNT, /^(?![^]*curl)/],
  ],
  "4 back, and other stops": [
    sh(...UP4), ["on web2 ip link set eth0 down; sleep 2"],
    // Back again: the server gets its way out by itself.
    ["on web2 ip link set eth0 up; sleep 5; on web2 ip route", /default via 10\.9\.1\.1/], ["sleep 32; on router ip route"], check(3),
    // A stop that BIRD announces loses nobody.
    ["on web3 pkill bird; sleep 2; " + COUNT, /^(?![^]*curl)/], check(4, {...off("router-has-two-ways", "web3-runs-bird")}),
    ["on web3 bird"], ["on web1 ip link set eth0 down; on web3 ip link set eth0 down"], check(4, off("router-has-two-ways", "every-visitor-gets-a-page", "web1-eth0-on", "web3-eth0-on")),
    sh("begin-5"), check(5, off("company-gets-two-servers")),
  ],
  "both ways to begin": [
    // Going on from step to step, with the answers of the page, and building the start of a step from nothing give the same network.
    ["cat > /tmp/state <<'E'\nfor h in web1 web2 web3 router visitors; do echo == $h; on $h \"ip -4 -o addr show | awk '{print \\$2, \\$4}' | sort; ip -o link show dev eth0 | grep -o ',UP'; ip route; pgrep -c bird; sysctl net.ipv4.fib_multipath_hash_policy net.ipv4.neigh.eth0.base_reachable_time_ms; cat /etc/bird/ways.conf 2>/dev/null\"; done\nE\ntrue"],
    cmd("web1", `ip addr add ${A}/24 dev eth0`), sh("begin-2"), ["sh /tmp/state > /tmp/2a"], cmd("web1", "bird"), cmd("web2", `ip addr add ${A}/24 dev eth0`, "arping -U -c 3 -I eth0 10.9.1.100"),
    sh("begin-3"), ["sh /tmp/state > /tmp/3a"], cmd("web1", `ip addr add ${A}/32 dev lo`, "bird"), cmd("web2", `ip addr del ${A}/24 dev eth0`, `ip addr add ${A}/32 dev lo`, "bird"), cmd("web3", `ip addr add ${A}/32 dev lo`, "bird"),
    ["on router 'sed -i s/off/on/ /etc/bird/ways.conf; birdc configure'"], check(3), ["sh /tmp/state > /tmp/4a"], ["on web1 ip link set eth0 down"], check(4, off("web1-eth0-on")), ["on router sysctl -w net.ipv4.fib_multipath_hash_policy=1"], sh("begin-5"), ["sh /tmp/state > /tmp/5a"],
    ...[[2, UP2], [3, UP3], [4, UP4], [5, UP5]].flatMap(([n, faults]) => [[`lab-up three-servers ${faults.join(" ")}`, "LAB-UP three-servers"], [`sh /tmp/state > /tmp/${n}b; wc -l < /tmp/${n}b; diff /tmp/${n}a /tmp/${n}b && echo same`, /same$/]]),
  ],
  "5 the ports": [
    sh(...UP5), check(5, off("company-gets-two-servers")), [COMPANY, /^1$/],
    ["on router sysctl -w net.ipv4.fib_multipath_hash_policy=2"], check(5, {...off("company-gets-two-servers"), ...on("router-setting-changed")}),
    ["on router sysctl -w net.ipv4.fib_multipath_hash_policy=3"], check(5, {...off("company-gets-two-servers"), ...on("router-setting-changed")}),
    ["on router sysctl -w net.ipv4.fib_multipath_hash_fields=0x0037"], check(5, on("router-setting-changed")),
    ["on router sysctl -w net.ipv4.fib_multipath_hash_policy=0"], ["on web1 sysctl -w net.ipv4.fib_multipath_hash_policy=1"], check(5, off("company-gets-two-servers")),
    ["on router sysctl -w net.ipv4.fib_multipath_hash_policy=1", "net.ipv4.fib_multipath_hash_policy = 1"], check(5, on("router-setting-changed")),
    [COMPANY, /^[23]$/], ["on visitors curl -sS -K /etc/company"], ["free"],
  ],
};
