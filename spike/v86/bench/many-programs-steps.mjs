// The commands of the project "One address, many programs" (docs/projects/many-programs.md), and the checks of each step in the
// states that a learner can reach, for first-network.mjs --steps. Each step: [command, what its output must contain (text or a
// pattern; optional)]. The network is built once (before), and every section starts from there.
export const tools = "nft-modules";
const sh = (...faults) => [`for f in ${faults.join(" ")}; do sh /root/scn/many-programs/faults/$f.apply.sh || exit; done`, `fault '${faults.at(-1)}' applied`];
const NOBODY = ["node", "web-1", "web-2", "web-3", "clients"].map(host => `${host}-has-no-such-address`), KEPT = [...NOBODY, "clients-have-no-rules", "list-is-there"];
const own = (...n) => n.map(n => `web-${n}-answers-itself`), one = (...n) => n.map(n => `web-${n}-gets-one-client`), many = (...n) => n.map(n => `web-${n}-gets-a-client`);
// The checks of a step: those that run first, because they ask, those that must pass, and those that only choose a hint.
export const STEPS = {
  1: [["one-client-is-answered"], [...KEPT, ...own(1, 2, 3), "only-web-1-is-asked"], ["a-rule-sends-on", "a-rule-names-the-service", "more-than-one-rule"]],
  2: [["one-client-is-answered"], [...KEPT, ...own(1, 2, 3), ...one(1, 2, 3)], ["a-rule-sends-on", "a-rule-names-the-service", "more-than-one-rule", "a-rule-has-a-map", "a-rule-uses-jhash"]],
  3: [["one-client-is-answered"], [...KEPT, ...own(1, 3), ...one(1, 3), "web-2-is-left-out"], ["a-rule-sends-on", "a-rule-names-the-service", "more-than-one-rule", "a-rule-names-web-2", "web-2-listens-for-all"]],
  4: [["every-client-is-answered"], [...KEPT, ...own(1, 2, 3), "each-client-keeps-its-program", ...many(1, 2, 3)],
    ["a-rule-sends-on", "a-rule-names-the-service", "more-than-one-rule", "a-rule-names-web-2", "a-rule-uses-jhash", "a-rule-uses-symhash"]],
};
// want: {name: false or true} for the checks that do not have their usual result (pass, and for a hint check fail); null is either.
const check = (step, want = {}) => {
  const [first, must, hint] = STEPS[step], names = [...first, ...must, ...hint];
  for (const name of Object.keys(want)) if (!names.includes(name)) throw new Error(`Step ${step} has no check ${name}`);
  const line = names.map(name => `${name}=${want[name] === null ? "(pass|fail)" : (want[name] ?? !hint.includes(name)) ? "pass" : "fail"}`).join(" ");
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, new RegExp(`LAB-CHECK ${line}\\s*$`)];
};
const to = (value, names) => Object.fromEntries(names.map(name => [name, value]));
const off = (...names) => to(false, names), on = (...names) => to(true, names), either = (...names) => to(null, names);
const RULE = ["a-rule-sends-on", "a-rule-names-the-service"], MAP = [...RULE, "a-rule-has-a-map"], SEVERAL = "more-than-one-rule";
// As the page runs a line that the learner typed: braces and spaces, and no quotation marks.
const node = (...lines) => [lines.map(line => `on node ${line}`).join("; "), /^$/];
const FLUSH = "nft flush chain ip nat prerouting", ADD = "nft add rule ip nat prerouting ip daddr 10.96.0.10 dnat to ";
const M3 = "{ 0 : 10.7.2.11, 1 : 10.7.2.12, 2 : 10.7.2.13 }", M2 = "{ 0 : 10.7.2.11, 1 : 10.7.2.13 }";
const HELLO = n => `Hello, 10\\.7\\.1\\.11\\. This is web-${n}\\.`;
const nine = want => ["on clients sh /srv/nine.sh 2>&1", want], six = want => ["on clients sh /srv/clients.sh 2>&1", want];
const FAILS = "curl: \\(7\\) Failed to connect to 10\\.96\\.0\\.10 port 80 after \\d+ ms: Couldn't connect to server";
const UP2 = ["done-1"], UP3 = [...UP2, "done-2", "begin-3"], UP4 = [...UP3, "done-3", "begin-4"];
// Two lines for each of the six clients; the same program both times, or not.
const PAIRS = /^(Hello, (10\.7\.1\.1[1-6])\. This is (web-[123])\.\nHello, \2\. This is \3\.\n?){6}$/;

export const before = [["lab-up many-programs", "LAB-UP many-programs"]];
export const sections = {
  "1 one program": [
    check(1, {...off("one-client-is-answered")}),
    ["on clients wget -qO - 10.96.0.10", "wget: can't connect to remote host (10.96.0.10): Network is unreachable"],
    ["on clients wget -qO - 10.7.2.12", "Hello, 10.7.1.11. This is web-2."],
    ["on node nft list ruleset", /^table ip nat \{\n\tchain prerouting \{\n\t\ttype nat hook prerouting priority dstnat; policy accept;\n\t\}\n\}$/],
    // A rule for everything that the clients send: the other two programs are out of reach.
    node("nft add rule ip nat prerouting iifname eth0 dnat to 10.7.2.11"), check(1, {...off(...own(2, 3)), ...on("a-rule-sends-on")}),
    // Another program, and an address that nobody has.
    node(FLUSH, `${ADD}10.7.2.13`), check(1, {...off("only-web-1-is-asked"), ...on(...RULE)}),
    node(FLUSH, `${ADD}10.7.2.14`), check(1, {...off("one-client-is-answered"), ...on(...RULE)}),
    node(FLUSH, `${ADD}10.7.2.11`), ["on clients wget -qO - 10.96.0.10", "Hello, 10.7.1.11. This is web-1."], check(1, on(...RULE)),
    ["on node nft list ruleset", "\t\tip daddr 10.96.0.10 dnat to 10.7.2.11\n"],
    // The state that step 1 leaves does not pass step 2.
    check(2, {...off(...one(2, 3)), ...on(...RULE)}),
  ],
  "1 other ways": [
    // Another place for the address: the rule or the page works, and a host has it.
    ["on web-1 ip addr add 10.96.0.10/32 dev lo; on node ip route add 10.96.0.10 via 10.7.2.11; on clients wget -qO - 10.96.0.10", "This is web-1."],
    check(1, off("web-1-has-no-such-address")), ["on web-1 ip addr del 10.96.0.10/32 dev lo; on node ip route del 10.96.0.10"],
    // The interface of 9.3 is the wrong one here. Another address on node is no fault.
    node("nft add rule ip nat prerouting iifname eth1 ip daddr 10.96.0.10 dnat to 10.7.2.11"), check(1, {...off("one-client-is-answered"), ...on(...RULE)}),
    node(FLUSH, `${ADD}10.7.2.13`, `${ADD}10.7.2.11`), check(1, {...off("only-web-1-is-asked"), ...on(...RULE, SEVERAL)}), node(FLUSH),
    ["on node ip addr add 10.96.0.1/24 dev eth0"],
    // Right: with the port, with the interface as well.
    node("nft add rule ip nat prerouting ip daddr 10.96.0.10 tcp dport 80 dnat to 10.7.2.11:80"), check(1, on(...RULE)),
    node(FLUSH, "nft add rule ip nat prerouting iifname eth0 ip daddr 10.96.0.10 counter dnat to 10.7.2.11"), check(1, on(...RULE)),
    node("nft delete table ip nat"), check(1, off("one-client-is-answered", "list-is-there")),
  ],
  "2 share": [
    sh(...UP2), nine(new RegExp(`^(${HELLO(1)}\\n?){9}$`)),
    // The new rule below the old one: the first one that fits decides.
    node(`${ADD}numgen inc mod 3 map ${M3}`), check(2, {...off(...one(2, 3)), ...on(...MAP, SEVERAL)}),
    node(FLUSH, `${ADD}numgen inc mod 3 map ${M3}`), nine(new RegExp(`^(${HELLO(1)}\\n${HELLO(2)}\\n${HELLO(3)}\\n?){3}$`)), check(2, on(...MAP)),
    ["on node nft list ruleset", `ip daddr 10.96.0.10 dnat to numgen inc mod 3 map ${M3}\n`],
    // A number without a program, a program without a number, and no rule.
    node(FLUSH, `${ADD}numgen inc mod 4 map ${M3}`), check(2, {...off("one-client-is-answered"), ...on(...MAP)}),
    node(FLUSH, `${ADD}numgen inc mod 2 map ${M3}`), check(2, {...off(...one(3)), ...on(...MAP)}),
    node(FLUSH), check(2, off("one-client-is-answered", ...one(1, 2, 3))),
    // One client always gets the same program.
    node(`${ADD}jhash ip saddr mod 3 map ${M3}`), check(2, {...either(...one(1, 2, 3)), ...on(...MAP, "a-rule-uses-jhash")}),
  ],
  "2 other ways": [
    sh(...UP2), node(FLUSH, `${ADD}numgen random mod 3 map ${M3}`), check(2, on(...MAP)), nine(new RegExp(`^(${HELLO("[123]")}\\n?){9}$`)),
    // One rule for each program, as kube-proxy wrote them for iptables.
    node(FLUSH, "nft add rule ip nat prerouting ip daddr 10.96.0.10 numgen random mod 3 == 0 dnat to 10.7.2.11", "nft add rule ip nat prerouting ip daddr 10.96.0.10 numgen random mod 2 == 0 dnat to 10.7.2.12", `${ADD}10.7.2.13`),
    check(2, on(...RULE, SEVERAL)),
    // Each counter counts for itself, so this is not one turn after the other.
    node(FLUSH, ...[1, 2, 3].map(n => `nft add rule ip nat prerouting ip daddr 10.96.0.10 numgen inc mod 3 == ${n - 1} dnat to 10.7.2.1${n}`)), check(2, {...off("one-client-is-answered"), ...either(...one(1, 2, 3)), ...on(...RULE, SEVERAL)}),
    // With the port, and with the new rule put above the old one.
    sh("done-1"), node(`nft insert rule ip nat prerouting ip daddr 10.96.0.10 tcp dport 80 dnat to numgen inc mod 3 map ${M3}:80`), check(2, on(...MAP, SEVERAL)),
    node(FLUSH, `${ADD}symhash mod 3 map ${M3}`), check(2, on(...MAP)),
  ],
  "3 find it": [
    sh(...UP3), nine(new RegExp(`^(?=[^]*${HELLO(1)})(?=[^]*${HELLO(3)})(?=[^]*${FAILS})(?![^]*web-2)`)),
    check(3, {...off("one-client-is-answered"), ...either(...one(1, 3)), ...on(...RULE, "a-rule-names-web-2")}),
    // What the learner finds, and what looks right.
    ["on clients ping -c 1 10.7.2.12", "1 received"], ["on clients wget -qO - 10.7.2.12", "wget: can't connect to remote host (10.7.2.12): Connection refused"], ["on clients wget -qO - 10.7.2.13", "This is web-3."],
    ["on web-2 ss -ltn", /LISTEN +0 +511 +127\.0\.0\.1:80 +0\.0\.0\.0:\*/], ["on web-3 ss -ltn", /LISTEN +0 +511 +0\.0\.0\.0:80 +0\.0\.0\.0:\*/],
    // The right rule below the old one.
    node(`${ADD}numgen inc mod 2 map ${M2}`), check(3, {...off("one-client-is-answered"), ...either(...one(1, 3)), ...on(...RULE, "a-rule-names-web-2", SEVERAL)}),
    // The line is gone and the number is not; then the numbers have a gap.
    node(FLUSH, `${ADD}numgen inc mod 3 map ${M2}`), check(3, {...off("one-client-is-answered"), ...either(...one(1, 3)), ...on(...RULE)}),
    node(FLUSH, `${ADD}numgen inc mod 2 map { 0 : 10.7.2.11, 2 : 10.7.2.13 }`), check(3, {...off("one-client-is-answered"), ...either(...one(1, 3)), ...on(...RULE)}),
    // Only one program is left, so web-3 has nothing to do.
    node(FLUSH, `${ADD}10.7.2.11`), check(3, {...off(...one(3)), ...on(...RULE)}),
    node(FLUSH, `${ADD}numgen inc mod 2 map ${M2}`), nine(new RegExp(`^(?!.*curl)(${HELLO(1)}\\n${HELLO(3)}\\n?|${HELLO(3)}\\n${HELLO(1)}\\n?){4}`)), check(3, on(...RULE)),
    sh("begin-4"), check(4, {...off("each-client-keeps-its-program", ...many(2)), ...on(...RULE)}),
  ],
  "3 other ways": [
    // The learner mends web-2 in place of taking it out.
    sh(...UP3), ["on web-2 'sed -i s/127.0.0.1:80/80/ /etc/nginx/conf.d/page.conf; pkill nginx; sleep 1; nginx; sleep 1'"],
    check(3, {...off("web-2-is-left-out"), ...on(...RULE, "a-rule-names-web-2", "web-2-listens-for-all")}),
    // Three numbers for two programs, and by chance.
    sh("begin-3"), node(FLUSH, `${ADD}numgen inc mod 3 map { 0 : 10.7.2.11, 1 : 10.7.2.13, 2 : 10.7.2.13 }`), check(3, on(...RULE)),
    node(FLUSH, `${ADD}numgen random mod 2 map ${M2}`), check(3, on(...RULE)),
    ["on web-3 pkill nginx; sleep 1"], check(3, {...off("one-client-is-answered", "web-3-answers-itself"), ...either(...one(1, 3)), ...on(...RULE)}),
  ],
  "4 the same program": [
    sh(...UP4), ["on clients wget -qO - 10.7.2.12", "This is web-2."],
    // Back in, but still by turns.
    node(FLUSH, `${ADD}numgen inc mod 3 map ${M3}`), check(4, {...off("each-client-keeps-its-program"), ...on(...RULE, "a-rule-names-web-2")}),
    node(`${ADD}jhash ip saddr mod 3 map ${M3}`), check(4, {...off("each-client-keeps-its-program"), ...on(...RULE, "a-rule-names-web-2", SEVERAL, "a-rule-uses-jhash")}),
    node(FLUSH, `${ADD}symhash mod 3 map ${M3}`), check(4, {...off("each-client-keeps-its-program"), ...on(...RULE, "a-rule-names-web-2", "a-rule-uses-symhash")}),
    node(FLUSH, `${ADD}jhash ip daddr mod 3 map ${M3}`), check(4, {...either(...many(1, 2, 3)), ...on(...RULE, "a-rule-names-web-2", "a-rule-uses-jhash")}),
    node(FLUSH, `${ADD}jhash tcp sport mod 3 map ${M3}`), check(4, {...off("each-client-keeps-its-program"), ...on(...RULE, "a-rule-names-web-2", "a-rule-uses-jhash")}),
    node(FLUSH, `${ADD}jhash ip saddr mod 2 map ${M2}`), check(4, {...off(...many(2)), ...on(...RULE, "a-rule-uses-jhash")}),
    node(FLUSH, `${ADD}jhash ip saddr mod 3 map ${M2}`), check(4, {...off("every-client-is-answered"), ...either(...many(1, 2, 3)), ...on(...RULE, "a-rule-uses-jhash")}),
    node(FLUSH, `${ADD}jhash ip saddr mod 3 map ${M3}`), six(PAIRS), check(4, on(...RULE, "a-rule-names-web-2", "a-rule-uses-jhash")),
    // With masquerade every program greets node, and each client still keeps its program.
    ["on node \"nft add chain ip nat postrouting '{ type nat hook postrouting priority 100; }'; nft add rule ip nat postrouting masquerade\"; on clients wget -qO - 10.96.0.10", "Hello, 10.7.2.1."], check(4, on(...RULE, "a-rule-names-web-2", "a-rule-uses-jhash")),
    ["on node nft list ruleset", `ip daddr 10.96.0.10 dnat to jhash ip saddr mod 3 map ${M3}\n`],
  ],
  // jhash takes another random seed for each new rule, so the shares are others each time: the check must not depend on it.
  "4 again and again": [
    sh(...UP4, "done-4"), ...[1, 2, 3, 4, 5, 6].flatMap(() => [node(FLUSH, `${ADD}jhash ip saddr mod 3 map ${M3}`), check(4, on(...RULE, "a-rule-names-web-2", "a-rule-uses-jhash"))]),
    // Other right ways: more of the packet that stays the same, and a list of the clients.
    node(FLUSH, `${ADD}jhash ip saddr . ip daddr mod 3 map ${M3}`), check(4, on(...RULE, "a-rule-names-web-2", "a-rule-uses-jhash")),
    node(FLUSH, `${ADD}ip saddr map { 10.7.1.0-10.7.1.150 : 10.7.2.11, 10.7.1.151-10.7.1.165 : 10.7.2.12, 10.7.1.166-10.7.1.255 : 10.7.2.13 }`), check(4, on(...RULE, "a-rule-names-web-2")),
  ],
  // The page builds the start of a step anew after a reload or Reset network. 4 is the longest.
  "rebuild": [[`time lab-up many-programs ${UP4.join(" ")}`, `LAB-UP many-programs ${UP4.join(" ")}`], check(4, {...off("each-client-keeps-its-program", ...many(2)), ...on(...RULE)})],
};
