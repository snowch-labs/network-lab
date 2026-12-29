// The commands of the project of Part 5 (docs/projects/container-network.md), and the checks of each step in the states that a
// learner can reach, for first-network.mjs --steps. Each step: [command, what its output must contain (text or a
// pattern; optional)]. The network is built once (before), and every section starts from there.
const sh = (...faults) => [`for f in ${faults.join(" ")}; do sh /root/scn/container-network/faults/$f.apply.sh || exit; done`, `fault '${faults.at(-1)}' applied`];
const ALL = ["web", "db", "mail"], each = (name, hosts = ALL) => hosts.map(host => `${host}-${name}`);
const PARTS = host => ["is-there", "is-plugged-in", "has-its-address", "reaches-itself", "reaches-box"].map(name => `${host}-${name}`);
const WHY = host => ["has-an-end", "has-any-address", "has-one-address", "end-is-on"].map(name => `${host}-${name}`);
const SWITCH = ["switch-is-there", "switch-has-its-address", "box-keeps-its-cable"], SWITCH_WHY = ["address-is-elsewhere", "switch-is-on", "ports-are-on"];
const NAMES = ["web-knows-db", "only-web-knows-db"], NAMES_WHY = ["box-knows-db", "web-has-a-list", "db-leads-to-web"];
const LAPTOP = ["laptop-as-it-was", "laptop-has-its-pages"], ON = each("is-on-the-network");
const OUT = ["nat-lists-are-there", "box-forwards", ...each("gets-the-laptops-page"), "containers-see-the-sender"], OUT_WHY = [...each("knows-the-way-out"), "a-rule-for-the-sender"];
const PORT = ["web-gives-its-page", "only-web-gives-a-page", "laptop-gets-the-page", "box-gets-the-page", "containers-get-port-8080", "box-gets-port-8080", "other-ports-stay-closed"];
const PORT_WHY = ["visitors-rule-names-web", "visitors-rule-names-80", "visitors-rule-names-db", "own-rule-names-web", "own-rule-names-db"];
const STEPS = {
  1: [[...SWITCH, ...PARTS("web")], [...SWITCH_WHY, ...WHY("web")]],
  2: [[...SWITCH, ...ALL.flatMap(PARTS), "addresses-differ", "containers-reach-each-other", ...NAMES], [...SWITCH_WHY, ...ALL.flatMap(WHY), ...NAMES_WHY]],
  3: [[...SWITCH, ...ON, ...NAMES, ...LAPTOP, ...OUT], OUT_WHY],
  4: [[...SWITCH, ...ON, ...NAMES, ...LAPTOP, ...OUT, ...PORT], [...OUT_WHY, ...PORT_WHY]],
  5: [[...SWITCH, ...ON, ...NAMES, ...LAPTOP, ...OUT, ...PORT], [...OUT_WHY, ...PORT_WHY, ...NAMES_WHY]],
};
// The checks of a step. bad: those of its must-list that fail here; why: the hint checks that pass, when they matter ("*" for any).
const check = (step, bad = [], why = null) => {
  const [must, hints] = STEPS[step], unknown = [...bad, ...(why ?? [])].filter(name => ![...must, ...hints].includes(name));
  if (unknown.length) throw new Error(`step ${step} has no check ${unknown}`);
  const line = [...must.map(name => `${name}=${bad.includes(name) ? "fail" : "pass"}`), ...hints.map(name => `${name}=${why ? why.includes(name) ? "pass" : "fail" : "(pass|fail)"}`)].join(" ");
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${[...must, ...hints].join(" ")}`, new RegExp(`LAB-CHECK ${line} *$`, "m")];
};
const box = (command, want) => [`on box '${command}'`, want], laptop = (command, want) => [`on laptop '${command}'`, want];
const quiet = (...commands) => commands.map(command => box(command, /^$/));
const OK = "1 received, 0% packet loss";
const container = (name, address, sw = "br0") => [`ip netns add ${name}`, `ip -n ${name} link set lo up`, `ip link add v-${name} type veth peer name eth0 netns ${name}`, `ip link set v-${name} master ${sw} up`, `ip -n ${name} addr add ${address}/24 dev eth0`, `ip -n ${name} link set eth0 up`];
const BR = ["ip link add br0 type bridge", "ip link set br0 up", "ip addr add 172.18.0.1/24 dev br0"];
const UP2 = ["done-1", "begin-2"], UP3 = [...UP2, "done-2", "begin-3"], UP4 = [...UP3, "done-3", "begin-4"], UP5 = [...UP4, "done-4", "begin-5"];
const WELCOME = /^Welcome to the container web\.$/, HELLO = /^Hello from the laptop\.$/;
const RULE = (list, to, first = "ip daddr 192.0.2.10 ") => `nft add rule ip nat ${list} ${first}tcp dport 8080 dnat to ${to}`;
export { sh, check, box, laptop, quiet, container, STEPS };

export const before = [["lab-up container-network", "LAB-UP container-network"]];
export const sections = {
  look: [
    box("ip link", /^1: lo[^]*3: eth1@if/), box("ls -A /etc/netns /lab", null), box("nft list ruleset", null), box("ip netns", /^$/),
    ...quiet(...BR, ...container("web", "172.18.0.2")), box("bridge link", null), box("ip addr", null), box("ip netns exec web ping -c 1 172.18.0.1", OK), check(1, []),
    sh("begin-2"), box("cat /lab/run.sh", null), box("sh /lab/run.sh db 172.18.0.3 br0; sh /lab/run.sh mail 172.18.0.4 br0", /^$/),
    box("time ip netns exec web ping -c 1 db", null), ...quiet("mkdir /etc/netns/web", "echo 172.18.0.3 db > /etc/netns/web/hosts"), box("ip netns exec web ping -c 1 db", OK), box("ip netns exec mail ping -c 1 db", null), box("ping -c 1 db", null), check(2, []),
    sh("begin-3"), sh("done-3"), box("ip netns exec mail wget -qO - 192.0.2.50", HELLO), ["time true"], check(3, []),
    sh("begin-4"), sh("done-4"), laptop("wget -qO - 192.0.2.10:8080", WELCOME), box("wget -qO - 192.0.2.10:8080", WELCOME), box("wget -qO - 127.0.0.1:8080", null), box("nft list ruleset", null), check(4, []),
    sh("begin-5"), laptop("wget -qO - 192.0.2.10:8080", null), box("wget -qO - 192.0.2.10:8080", null), box("ip netns exec web ping -c 1 db", null), check(5, []), sh("done-5"), check(5, []),
    [`time lab-up container-network ${UP5.join(" ")}`, "LAB-UP"], ["time LAB_TIMEOUT_SCALE=2 lab-check " + STEPS[4].flat().join(" ")],
  ],
};
