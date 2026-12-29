// The commands of the project of Part 5 (docs/projects/container-network.md), and the checks of each step in the states that a
// learner can reach, for first-network.mjs --steps. Each step: [command, what its output must contain (text or a
// pattern; optional)]. The network is built once (before), and every section starts from there.
const sh = (...faults) => [`for f in ${faults.join(" ")}; do sh /root/scn/container-network/faults/$f.apply.sh || exit; done`, `fault '${faults.at(-1)}' applied`];
const ALL = ["web", "db", "mail"], each = (name, hosts = ALL) => hosts.map(host => `${host}-${name}`);
const PARTS = host => ["is-there", "is-plugged-in", "has-its-address", "reaches-itself", "reaches-box"].map(name => `${host}-${name}`);
const WHY = host => ["has-an-end", "has-any-address", "has-one-address", "end-is-on"].map(name => `${host}-${name}`);
const SWITCH = ["switch-is-there", "switch-has-its-address", "box-keeps-its-cable"], SWITCH_WHY = ["address-is-elsewhere", "switch-is-on", "ports-are-on"];
const NAMES = ["web-knows-db", "only-web-knows-db"], NAMES_WHY = ["box-knows-db", "web-has-a-list", "db-leads-to-web"];
const LAPTOP = ["laptop-as-it-was", "laptop-has-its-pages"], ON = [...each("has-one-address"), ...each("is-on-the-network"), "addresses-differ"];
const OUT = ["nat-lists-are-there", "box-forwards", ...each("gets-the-laptops-page"), "containers-see-the-sender"], OUT_WHY = [...each("knows-the-way-out"), "a-rule-for-the-sender"];
const PORT = ["web-gives-its-page", "only-web-gives-a-page", "laptop-gets-the-page", "box-gets-the-page", "containers-get-port-8080", "box-gets-port-8080", "other-ports-stay-closed"];
const PORT_WHY = ["visitors-rule-names-web", "visitors-rule-names-80", "visitors-rule-names-db", "own-rule-names-web", "own-rule-names-db", "own-rule-names-an-interface"];
const STEPS = {
  1: [[...SWITCH, ...PARTS("web")], [...SWITCH_WHY, ...WHY("web")]],
  2: [[...SWITCH, ...ALL.flatMap(PARTS), "addresses-differ", "containers-reach-each-other", ...NAMES], [...SWITCH_WHY, ...ALL.flatMap(WHY), ...NAMES_WHY]],
  3: [[...SWITCH, ...ON, ...NAMES, ...LAPTOP, ...OUT], OUT_WHY],
  4: [[...SWITCH, ...ON, ...NAMES, ...LAPTOP, ...OUT, ...PORT], [...OUT_WHY, ...PORT_WHY]],
  5: [[...SWITCH, ...ON, ...NAMES, ...LAPTOP, ...OUT, ...PORT], [...OUT_WHY, ...PORT_WHY, ...NAMES_WHY]],
};
// The checks of a step. bad: those of its must-list that fail here; why: the hint checks that pass, when they matter. bad null: the step does not pass.
const check = (step, bad = [], why = null) => {
  const [must, hints] = STEPS[step];
  if (!bad) return [`LAB_TIMEOUT_SCALE=2 lab-check ${[...must, ...hints].join(" ")}`, /=fail/];
  const unknown = [...bad, ...(why ?? [])].filter(name => ![...must, ...hints].includes(name));
  if (unknown.length) throw new Error(`step ${step} has no check ${unknown}`);
  const line = [...must.map(name => `${name}=${bad.includes(name) ? "fail" : "pass"}`), ...hints.map(name => `${name}=${why ? why.includes(name) ? "pass" : "fail" : "(pass|fail)"}`)].join(" ");
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${[...must, ...hints].join(" ")}`, new RegExp(`LAB-CHECK ${line} *$`, "m")];
};
const box = (command, want) => [`on box '${command}'`, want], laptop = (command, want) => [`on laptop '${command}'`, want];
const quiet = (...commands) => commands.map(command => box(command, /^$/));
const OK = "1 received, 0% packet loss";
const container = (name, address, sw = "br0") => [`ip netns add ${name}`, `ip -n ${name} link set lo up`, `ip link add v-${name} type veth peer name eth0 netns ${name}`, `ip link set v-${name} master ${sw} up`, `ip -n ${name} addr add ${address}/24 dev eth0`, `ip -n ${name} link set eth0 up`];
const BR = ["ip link add br0 type bridge", "ip link set br0 up", "ip addr add 172.18.0.1/24 dev br0"];
const UP2 = ["done-1", "begin-2"], UP3 = [...UP2, "done-2"], UP4 = [...UP3, "done-3"], UP5 = [...UP4, "done-4", "begin-5"];
const WELCOME = /^Welcome to the container web\.$/, HELLO = /^Hello from the laptop\.$/;
const RULE = (list, to, first = "ip daddr 192.0.2.10 ") => `nft add rule ip nat ${list} ${first}tcp dport 8080 dnat to ${to}`;
const flush = list => `nft flush chain ip nat ${list}`;
const NO_ROUTE = "Network is unreachable", REFUSED = /^wget: can't connect to remote host \([\d.]+\): Connection refused$/;
const web = PARTS("web");

export const before = [["lab-up container-network", "LAB-UP container-network"]];
export const sections = {
  "1 in the order of the answer": [
    box("ip link", /^1: lo: [^\n]*\n[^\n]*\n3: eth1@if\d+: [^\n]*\n[^\n]*$/), box("ip netns", /^$/), box("ls -A /etc/netns /lab", /^\/etc\/netns:\n\n\/lab:$/), check(1, ["switch-is-there", "switch-has-its-address", ...web]),
    ...quiet(BR[0]), check(1, ["switch-has-its-address", ...web]), ...quiet(BR[1], BR[2]), check(1, web),
    ...quiet("ip netns add web"), check(1, web.slice(1), ["switch-is-on", "ports-are-on", "address-is-elsewhere"]),
    ...quiet("ip -n web link set lo up", "ip link add v-web type veth peer name eth0 netns web"), check(1, ["web-is-plugged-in", "web-has-its-address", "web-reaches-box"]),
    ...quiet("ip link set v-web master br0 up"), check(1, ["web-has-its-address", "web-reaches-box"]), ...quiet("ip -n web addr add 172.18.0.2/24 dev eth0"),
    check(1, ["web-reaches-box"], ["address-is-elsewhere", "switch-is-on", "ports-are-on", "web-has-an-end", "web-has-any-address", "web-has-one-address"]),
    ...quiet("ip -n web link set eth0 up"), check(1), box("bridge link", /^\d+: v-web@if2: [^\n]* master br0 state forwarding priority 32 cost 2 *$/), box("ip netns exec web ping -c 1 172.18.0.1", OK), box("ip netns exec web ping -c 1 127.0.0.1", OK),
    // The state that step 1 leaves does not pass step 2.
    sh("begin-2"), check(2, [...PARTS("db"), ...PARTS("mail"), "containers-reach-each-other", "web-knows-db"]),
  ],
  "1 other ways": [
    // Another order, other names, another address, the loopback last, and a cable that is moved in.
    ...quiet("ip netns add web", "ip link add inside type veth peer name outside", "ip link set inside netns web", "ip -n web addr add 172.18.0.254/24 dev inside", "ip -n web link set inside up", "ip link add home type bridge", "ip link set outside master home", "ip addr add 172.18.0.1/24 dev home"),
    check(1, ["web-reaches-itself", "web-reaches-box"], ["address-is-elsewhere", "web-has-an-end", "web-has-any-address", "web-has-one-address", "web-end-is-on"]),
    ...quiet("ip link set home up"), check(1, ["web-reaches-itself", "web-reaches-box"], ["address-is-elsewhere", "switch-is-on", "web-has-an-end", "web-has-any-address", "web-has-one-address", "web-end-is-on"]), ...quiet("ip link set outside up"), check(1, ["web-reaches-itself"]),
    ...quiet("ip -n web link set lo up"), check(1),
    // Slips with the address of web.
    ...quiet("ip -n web addr add 172.18.0.9/24 dev inside"), check(1, ["web-has-its-address"], ["address-is-elsewhere", "switch-is-on", "ports-are-on", "web-has-an-end", "web-has-any-address", "web-end-is-on"]),
    ...["172.18.0.255/24", "172.18.0.0/24", "172.18.1.2/24", "172.18.0.2/16", "172.18.0.2", "172.18.0.1/24"].flatMap(a => [...quiet("ip -n web addr flush dev inside", `ip -n web addr add ${a} dev inside`), check(1, ["web-has-its-address", ...["172.18.1.2/24", "172.18.0.2"].includes(a) ? ["web-reaches-box"] : []])]),
    ...quiet("ip -n web addr flush dev inside", "ip -n web addr add 172.18.0.7/24 dev inside"), check(1),
    // The address of box in the wrong place, and without its prefix. Then eth1 changed.
    ...quiet("ip addr del 172.18.0.1/24 dev home", "ip addr add 172.18.0.1/24 dev outside"), check(1, ["switch-has-its-address", "web-reaches-box"], ["address-is-elsewhere", "switch-is-on", "ports-are-on", "web-has-an-end", "web-has-any-address", "web-has-one-address", "web-end-is-on"]),
    ...quiet("ip addr del 172.18.0.1/24 dev outside", "ip addr add 172.18.0.1 dev home"), check(1, ["switch-has-its-address", "web-reaches-box"]), ...quiet("ip addr del 172.18.0.1/32 dev home", "ip addr add 172.18.0.1/24 dev home"), check(1),
    ...quiet("ip link set eth1 master home"), check(1, ["box-keeps-its-cable"]), ...quiet("ip link set eth1 nomaster", "ip link set eth1 down"), check(1, ["box-keeps-its-cable"]), ...quiet("ip link set eth1 up"), check(1),
  ],
  "2 with the file": [
    sh(...UP2), box("sh /lab/run.sh db 172.18.0.3 br0", /^$/), box("sh /lab/run.sh mail 172.18.0.4 br0", /^$/), check(2, ["web-knows-db"]),
    box("ip netns exec web ping -c 1 db", /^ping: db: Temporary failure in name resolution$/),
    // The name in the list of box: everybody has it.
    ...quiet("echo 172.18.0.3 db >> /etc/hosts"), check(2, ["only-web-knows-db"], ["address-is-elsewhere", "switch-is-on", "ports-are-on", ...ALL.flatMap(WHY), "box-knows-db"]), box("ip netns exec mail ping -c 1 db", OK), box("grep -v db /etc/hosts > /tmp/h; cat /tmp/h > /etc/hosts", /^$/), check(2, ["web-knows-db"]),
    ...quiet("mkdir /etc/netns/web", "echo 172.18.0.4 db > /etc/netns/web/hosts"), check(2, ["web-knows-db"], ["address-is-elsewhere", "switch-is-on", "ports-are-on", ...ALL.flatMap(WHY), "web-has-a-list"]),
    ...quiet("echo 172.18.0.3 db > /etc/netns/web/hosts"), check(2), box("ip netns exec web ping -c 1 db", /^PING db \(172\.18\.0\.3\)[^]*1 received/), box("ip netns exec mail ping -c 1 db", /^ping: db: Temporary failure in name resolution$/), box("ping -c 1 db", /^ping: db: Temporary failure in name resolution$/),
    ...quiet("mkdir /etc/netns/mail", "echo 172.18.0.3 db > /etc/netns/mail/hosts"), check(2, ["only-web-knows-db"]), ...quiet("rm -r /etc/netns/mail"), check(2),
    // The state that step 2 leaves does not pass step 3.
    check(3, ["box-forwards", ...each("gets-the-laptops-page")]),
  ],
  "2 other ways": [
    // By hand, with other addresses, and with more lines in the list. A name in the middle of the line is right too.
    sh(...UP2), ...quiet(...container("db", "172.18.0.200"), ...container("mail", "172.18.0.33"), "mkdir /etc/netns/web", "echo 172.18.0.200 database db >> /etc/netns/web/hosts", "echo 172.18.0.33 mail >> /etc/netns/web/hosts"),
    box("ip netns exec web ping -c 1 mail", OK), check(2), ...quiet("echo 172.18.0.200 db > /etc/netns/web/hosts", "echo 172.18.0.33 mail >> /etc/netns/web/hosts"), check(2),
    // The words of run.sh in the wrong order or one too few, and one address twice.
    ...quiet("ip netns del mail"), box("sh /lab/run.sh mail 172.18.0.33", null), check(2, ["mail-is-plugged-in", "mail-reaches-box", "containers-reach-each-other"]), ...quiet("ip link set v-mail master br0 up"), check(2),
    ...quiet("ip -n mail addr flush dev eth0", "ip -n mail addr add 172.18.0.200/24 dev eth0"), check(2, ["addresses-differ"]),
  ],
  "2 two switches": [
    // mail is on a switch of its own, which has the address of box too.
    sh(...UP2), ...quiet("ip link add br1 type bridge", "ip link set br1 up", "ip addr add 172.18.0.1/24 dev br1", "sh /lab/run.sh db 172.18.0.3 br0", "sh /lab/run.sh mail 172.18.0.4 br1", "mkdir /etc/netns/web", "echo 172.18.0.3 db > /etc/netns/web/hosts"),
    check(2, ["mail-reaches-box", "containers-reach-each-other"]),
  ],
  "3 one after the other": [
    sh(...UP3), box("ip netns exec web ping -c 1 192.0.2.50", /^ping: connect: Network is unreachable$/), check(3, ["box-forwards", ...each("gets-the-laptops-page")], []),
    ...quiet("ip -n web route add default via 172.18.0.1"), box("ip netns exec web ping -c 1 -W 2 192.0.2.50", /0 received/), check(3, ["box-forwards", ...each("gets-the-laptops-page")], ["web-knows-the-way-out"]),
    ...quiet("ip -n db route add default via 172.18.0.1", "ip -n mail route add default via 172.18.0.1"), check(3, ["box-forwards", ...each("gets-the-laptops-page")], each("knows-the-way-out")),
    box("sysctl -w net.ipv4.ip_forward=1", "net.ipv4.ip_forward = 1"),
    // What hint 3 says: web pings in the background, and tcpdump on the laptop shows the address.
    ["timeout -s INT 60 on box 'ip netns exec web ping -c 30 192.0.2.50 > /dev/null &'"], laptop("tcpdump -n -c 2 icmp", /IP 172\.18\.0\.2 > 192\.0\.2\.50: ICMP echo request/), check(3, each("gets-the-laptops-page"), each("knows-the-way-out")),
    // The rule for the wrong side.
    ...quiet("nft add rule ip nat postrouting oifname br0 masquerade"), check(3, [...each("gets-the-laptops-page"), "containers-see-the-sender"], [...each("knows-the-way-out"), "a-rule-for-the-sender"]),
    ...quiet(flush("postrouting"), "nft add rule ip nat postrouting masquerade"), check(3, ["containers-see-the-sender"]), box("ip netns exec mail wget -qO - 192.0.2.50", HELLO),
    ...quiet(flush("postrouting"), "nft add rule ip nat postrouting oifname eth1 masquerade"), check(3), ...ALL.map(name => box(`ip netns exec ${name} wget -qO - 192.0.2.50`, HELLO)), laptop("tcpdump -n -c 2 icmp & sleep 1; ping -c 1 192.0.2.10 > /dev/null; wait", null),
    // The state that step 3 leaves does not pass step 4.
    check(4, ["web-gives-its-page", "laptop-gets-the-page", "box-gets-the-page"]),
  ],
  "3 other ways": [
    sh(...UP3), ...quiet(...ALL.map(name => `ip -n ${name} route add 0.0.0.0/0 via 172.18.0.1 dev eth0`)), box("echo 1 > /proc/sys/net/ipv4/ip_forward", /^$/),
    ...["ip saddr 172.18.0.0/24 oifname != br0 masquerade", "oifname eth1 snat to 192.0.2.10", "ip saddr 172.18.0.0/24 masquerade", "ip daddr 192.0.2.0/24 masquerade"].flatMap(rule => [...quiet(flush("postrouting"), `nft add rule ip nat postrouting ${rule.replace("!=", "!=")}`), check(3)]),
    // This one gives the visitors of web another sender.
    ...quiet(flush("postrouting"), "nft add rule ip nat postrouting snat to 192.0.2.10"), check(3, ["containers-see-the-sender"]), ...quiet(flush("postrouting"), "nft add rule ip nat postrouting oifname eth1 masquerade"),
    // A narrower way out for one container is a right way too.
    ...quiet("ip -n mail route del default", "ip -n mail route add 192.0.2.0/24 via 172.18.0.1"), check(3),
    // Without translation, a route on the laptop does it. The laptop is not the learner's.
    ...quiet(flush("postrouting")), laptop("ip route add 172.18.0.0/24 via 192.0.2.10", /^$/), check(3, ["laptop-as-it-was"]), laptop("ip route del 172.18.0.0/24", /^$/), check(3, each("gets-the-laptops-page")),
    // The table is gone, and then what was right before.
    ...quiet("nft delete table ip nat"), check(3, ["nat-lists-are-there", ...each("gets-the-laptops-page")]), ...quiet("ip -n db link set eth0 down"), check(3, ["db-is-on-the-network", "web-knows-db", "nat-lists-are-there", ...each("gets-the-laptops-page")]),
  ],
  "4 one after the other": [
    sh(...UP4), laptop("wget -qO - 192.0.2.10:8080", REFUSED),
    // The server on box itself, in the wrong place.
    ...quiet("httpd -h /srv/web"), check(4, ["web-gives-its-page", "only-web-gives-a-page", "laptop-gets-the-page", "box-gets-the-page", "other-ports-stay-closed"]), ...quiet("pkill httpd"),
    ...quiet("ip netns exec web httpd -h /srv/web"), box("ip netns exec web ss -ltn", /:80 /), box("wget -qO - 172.18.0.2", WELCOME), check(4, ["laptop-gets-the-page", "box-gets-the-page"], [...each("knows-the-way-out"), "a-rule-for-the-sender"]),
    // Without the port of web, and then a rule that catches the laptop's own port 8080.
    ...quiet(RULE("prerouting", "172.18.0.2")), laptop("wget -qO - 192.0.2.10:8080", REFUSED), check(4, ["laptop-gets-the-page", "box-gets-the-page"], [...each("knows-the-way-out"), "a-rule-for-the-sender", "visitors-rule-names-web"]),
    ...quiet(flush("prerouting"), RULE("prerouting", "172.18.0.2:80", "")), check(4, ["box-gets-the-page", "containers-get-port-8080"]),
    ...quiet(flush("prerouting"), RULE("prerouting", "172.18.0.2:80")), laptop("wget -qO - 192.0.2.10:8080", WELCOME), box("wget -qO - 192.0.2.10:8080", REFUSED), check(4, ["box-gets-the-page"]),
    ...quiet(RULE("output", "172.18.0.2:80", "")), check(4, ["box-gets-port-8080"]),
    ...quiet(flush("output"), RULE("output", "172.18.0.2:80")), check(4), box("wget -qO - 192.0.2.10:8080", WELCOME), box("wget -qO - 127.0.0.1:8080", REFUSED), box("wget -qO - 192.0.2.50:8080", /^The laptop has a second page\.$/), box("ip netns exec mail wget -qO - 192.0.2.50:8080", /^The laptop has a second page\.$/),
    // The state that step 4 leaves does not pass step 5.
    sh("begin-5"), check(5, ["web-knows-db", "laptop-gets-the-page", "box-gets-the-page"], [...each("knows-the-way-out"), "a-rule-for-the-sender", "visitors-rule-names-db", "own-rule-names-db", "web-has-a-list", "db-leads-to-web"]),
  ],
  "4 other ways": [
    sh(...UP4), ...quiet("ip netns exec web httpd -h /srv/web"),
    ...quiet(RULE("prerouting", "172.18.0.2:80", "iifname eth1 "), RULE("output", "172.18.0.2:80", "oifname lo ")), check(4),
    // The form of lesson 9.3 in output never fits, and nft says nothing.
    ...quiet(flush("output"), RULE("output", "172.18.0.2:80", "iifname eth1 ")), check(4, ["box-gets-the-page"], [...each("knows-the-way-out"), "a-rule-for-the-sender", "visitors-rule-names-web", "visitors-rule-names-80", "own-rule-names-web", "own-rule-names-an-interface"]), ...quiet(flush("output"), RULE("output", "172.18.0.2:80")),
    // Every port is open, then two ports.
    ...quiet(flush("prerouting"), "nft add rule ip nat prerouting ip daddr 192.0.2.10 ip protocol tcp dnat to 172.18.0.2:80"), check(4, ["other-ports-stay-closed"]),
    ...quiet(flush("prerouting"), RULE("prerouting", "172.18.0.4:80")), check(4, ["laptop-gets-the-page"]), ...quiet(RULE("prerouting", "172.18.0.2:80")), check(4, ["laptop-gets-the-page"]),
    // A web server on box at the new port, in place of the rules.
    ...quiet(flush("prerouting"), flush("output"), "httpd -h /srv/web -p 8080"), check(4, ["only-web-gives-a-page"]),
    // A folder without the page.
    ...quiet("pkill httpd", "ip netns exec web httpd -h /srv"), check(4, ["web-gives-its-page", "laptop-gets-the-page", "box-gets-the-page"]),
  ],
  "5 a page from db": [
    sh(...UP5), ...quiet("ip netns exec db httpd -h /srv/web"), laptop("wget -qO - 192.0.2.10:8080", WELCOME), check(5, ["web-knows-db", "only-web-gives-a-page"]),
    // Addresses that begin alike: web .20 and db .2.
    ...quiet("pkill httpd", "ip netns exec web httpd -h /srv/web", "ip -n web addr flush dev eth0", "ip -n web addr add 172.18.0.20/24 dev eth0", "ip -n web route add default via 172.18.0.1", flush("prerouting"), RULE("prerouting", "172.18.0.20:80")), check(5, ["web-knows-db", "box-gets-the-page"], [...each("knows-the-way-out"), "a-rule-for-the-sender", "visitors-rule-names-web", "visitors-rule-names-80", "own-rule-names-db", "web-has-a-list"]),
  ],
  "5 the rules and the name": [
    sh(...UP5), laptop("wget -qO - 192.0.2.10:8080", REFUSED), box("ip netns exec web ping -c 1 db", OK), box("wget -qO - 172.18.0.3", WELCOME), check(5, ["web-knows-db", "laptop-gets-the-page", "box-gets-the-page"]),
    // The right rule above the old one, which stays.
    ...quiet(RULE("prerouting", "172.18.0.3:80").replace("add", "insert")), check(5, ["web-knows-db", "box-gets-the-page"], [...each("knows-the-way-out"), "a-rule-for-the-sender", "visitors-rule-names-web", "visitors-rule-names-80", "visitors-rule-names-db", "own-rule-names-db", "web-has-a-list", "db-leads-to-web"]),
    ...quiet(RULE("output", "172.18.0.3:80")), check(5, ["web-knows-db", "box-gets-the-page"]), ...quiet(flush("prerouting"), RULE("prerouting", "172.18.0.2:80")),
    // The new rule below the old one.
    ...quiet(RULE("prerouting", "172.18.0.3:80")), check(5, ["web-knows-db", "laptop-gets-the-page", "box-gets-the-page"]),
    ...quiet(flush("prerouting"), flush("output"), RULE("prerouting", "172.18.0.3:80")), check(5, ["web-knows-db", "box-gets-the-page"]), ...quiet(RULE("output", "172.18.0.3:80")), check(5, ["web-knows-db"]),
    ...quiet("echo 172.18.0.2 db > /etc/netns/web/hosts"), check(5),
    // A server in db is not the way.
    ...quiet("ip netns exec db httpd -h /srv/web"), check(5, ["only-web-gives-a-page"]),
  ],
  "5 the old addresses": [
    // Both addresses at once, and then only the old ones.
    sh(...UP5), ...quiet("ip -n web addr add 172.18.0.2/24 dev eth0", "ip -n db addr add 172.18.0.3/24 dev eth0"), check(5, null), ...quiet("ip -n web addr flush dev eth0", "ip -n db addr flush dev eth0", "ip -n web addr add 172.18.0.2/24 dev eth0", "ip -n db addr add 172.18.0.3/24 dev eth0"), check(5, [...["web", "db"].map(name => `${name}-gets-the-laptops-page`), "laptop-gets-the-page", "box-gets-the-page"]),
    ...quiet("ip -n web route add default via 172.18.0.1", "ip -n db route add default via 172.18.0.1"), check(5),
  ],
  // The learner's own names and addresses through all steps: the switch home, the ends in and out, and addresses in no order.
  "own names": [
    ...quiet("ip link add home type bridge", "ip link set home up", "ip addr add 172.18.0.1/24 dev home", "ip netns add web", "ip link add out-web type veth peer name in-web netns web", "ip link set out-web master home up", "ip -n web addr add 172.18.0.80/24 dev in-web", "ip -n web link set in-web up", "ip -n web link set lo up"), check(1),
    sh("begin-2"), ...quiet("sh /lab/run.sh db 172.18.0.53 home", "sh /lab/run.sh mail 172.18.0.25 home", "mkdir -p /etc/netns/web", "echo 172.18.0.53 db > /etc/netns/web/hosts"), check(2),
    ...quiet(...ALL.map(name => `ip -n ${name} route add default via 172.18.0.1`)), box("sysctl -w net.ipv4.ip_forward=1"), ...quiet("nft add rule ip nat postrouting oifname eth1 masquerade"), check(3),
    ...quiet("ip netns exec web httpd -h /srv/web", RULE("prerouting", "172.18.0.80:80"), RULE("output", "172.18.0.80:80")), check(4),
    sh("begin-5"), box("ip -n web addr show dev in-web", /inet 172\.18\.0\.53\/24/), box("ip -n db addr show dev eth0", /inet 172\.18\.0\.80\/24/), check(5, ["web-knows-db", "laptop-gets-the-page", "box-gets-the-page"]),
    ...quiet(flush("prerouting"), flush("output"), RULE("prerouting", "172.18.0.53:80"), RULE("output", "172.18.0.53:80"), "echo 172.18.0.80 db > /etc/netns/web/hosts"), check(5),
    // Reset network, and a reload: nothing of the learner's is left.
    ["lab-up container-network", "LAB-UP container-network"], box("ip netns; ip -o link; ls -A /etc/netns /lab; pgrep httpd; cat /proc/sys/net/ipv4/ip_forward", /^1: lo:[^\n]*\n3: eth1@[^\n]*\n\/etc\/netns:\n\n\/lab:\n0$/), box("nft list ruleset | grep -c dnat", /^0$/), check(1, ["switch-is-there", "switch-has-its-address", ...web]),
    [`lab-up container-network ${UP5.join(" ")}`, `LAB-UP container-network ${UP5.join(" ")}`], check(5, ["web-knows-db", "laptop-gets-the-page", "box-gets-the-page"]), sh("done-5"), check(5),
  ],
};
