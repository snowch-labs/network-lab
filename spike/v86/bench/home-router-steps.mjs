// The commands of the project "A home router from nothing" (docs/projects/home-router.md), and what the page says in the
// states that a learner can reach, for first-network.mjs --steps. Each step: [command, what its output must contain (text or a
// pattern; optional)]. The house is built once (before), and every section starts from there.
//
// The checks and the hints are the page's own: site/projects/home-router/project-steps.mjs. So check(2, /words of the hint/)
// proves that the guest gives the result, and that the page says these words then. check(2) is a Check that passes.
import fs from "node:fs";

const module = fs.readFileSync(new URL("../../../site/projects/home-router/project-steps.mjs", import.meta.url), "utf8");
let project;
new Function("mountProject", "machine", module.replace(/^import .*$/gm, ""))(given => { project = given; }, {});

const plain = html => html.replace(/<[^>]+>/g, " ").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
// What first-network.mjs takes for a pattern: it reads the results of the checks, and asks the page for its answer.
class Says extends RegExp {
  constructor(step, want, wrong) { super(want ?? /^passed$/); Object.assign(this, { step, wrong }); }
  test(out) {
    const line = /LAB-CHECK (.+)/.exec(out);
    if (!line) return false;
    const ok = Object.fromEntries(line[1].trim().split(/\s+/).map(pair => pair.split("=")).map(([key, value]) => [key, value === "pass"]));
    const failed = this.step.checks.filter(key => !ok[key]);
    this.said = failed.length ? plain(this.step.hint(ok, this.wrong)) : "passed";
    return super.test(this.said);
  }
  toString() { return `${this.source}, and the page says: ${this.said}`; }
}
const check = (n, want, wrong = 1) => {
  const step = project.steps[n - 1];
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${[...(step.first ?? []), ...step.checks, ...(step.hintChecks ?? [])].join(" ")}`, new Says(step, want, wrong)];
};
const sh = (...faults) => [`for f in ${faults.join(" ")}; do sh /root/scn/home-router/faults/$f.apply.sh || exit; done`, `fault '${faults.at(-1)}' applied`];
const cmd = (host, ...commands) => [commands.map(command => `on ${host} "${command}"`).join("; ")];
const start = n => sh(...project.steps[n - 1].start);
// The answer that the page shows after three wrong Checks: its blocks, in order, and the host that each is for.
const answer = (n, hosts) => [...project.steps[n - 1].answer.matchAll(/<pre[^>]*>([^<]+)<\/pre>/g)].flatMap(([, block], i) => hosts[i].map(host => cmd(host, ...block.split("\n"))));

const FILE = "/etc/dnsmasq.d/home.conf", RANGE = "dhcp-range=192.168.8.100,192.168.8.199,1h", MAC = "5a:10:00:00:00:20";
const write = (...lines) => cmd("router", ...lines.map(line => `echo ${line} >> ${FILE}`));
const again = cmd("router", "pkill dnsmasq", "dnsmasq"), ask = host => cmd(host, "dhclient -r eth0", "dhclient -v eth0");
const rule = (list, ...rules) => cmd("router", ...rules.map(text => `nft add rule ip guard ${list} ${text}`));
const empty = cmd("router", "nft flush chain ip guard incoming", "nft flush chain ip guard passing");
const REPLIES = "iifname eth1 ct state established,related accept", DROP = "iifname eth1 drop";
const OK = "1 received, 0% packet loss";

export const before = [["lab-up home-router", "LAB-UP home-router"]];
export const sections = {
  "1 the two sides": [
    ["on router ip addr", /eth0@[^]*eth1@/], ["on router ip -4 -o addr show dev eth0", /^$/], check(1, /eth0 does not have the router's address in the house yet/),
    cmd("router", "ip addr add 203.0.113.20/24 dev eth0"), check(1, /An address is on the wrong side/),
    cmd("router", "ip addr del 203.0.113.20/24 dev eth0", "ip addr add 192.168.8.1/16 dev eth0"), check(1, /eth0 does not have the router's address/),
    cmd("router", "ip addr add 192.168.8.1/24 dev eth0"), check(1, /eth1 does not have the address from the provider's letter/),
    cmd("router", "ip addr add 203.0.113.20/24 dev eth1"), check(1, /Both addresses are there, and another one as well/),
    cmd("router", "ip addr del 192.168.8.1/16 dev eth0"), check(1, /does not go to the provider's router yet/),
    // Another customer in place of the provider's router.
    cmd("router", "ip route add default via 203.0.113.66"), check(1, /does not go to the provider's router yet/),
    cmd("router", "ip route replace default via 203.0.113.1"), ["on router ping -c 1 198.51.100.80", OK], check(1, /drops packets that are for others/),
    cmd("router", "sysctl -w net.ipv4.ip_forward=1"), check(1),
    // What step 1 leaves does not pass step 2.
    check(2, /no range of addresses yet/),
  ],
  "1 other ways": [
    // The setting first, the route with another word, and the setting through its file.
    cmd("router", "echo 1 > /proc/sys/net/ipv4/ip_forward", "ip addr add 203.0.113.20/24 dev eth1", "ip addr add 192.168.8.1/24 brd + dev eth0", "ip route add 0.0.0.0/0 via 203.0.113.1 dev eth1"), check(1),
    cmd("router", "ip link set eth1 down"), check(1, /does not go to the provider's router yet/),
  ],
  "1 answer": [...answer(1, [["router"]]), check(1)],
  "2 addresses": [
    start(2), ["on laptop dhclient -v eth0", "No DHCPOFFERS received"], check(2, /no range of addresses yet/),
    write("dhcp-range=192.168.8.2,192.168.8.199,1h"), check(2, /does not go from 192\.168\.8\.100 to 192\.168\.8\.199/),
    cmd("router", `sed -i s/8.2,/8.100,/ ${FILE}`), [`on router cat ${FILE}`, /^dhcp-range=192\.168\.8\.100,192\.168\.8\.199,1h$/], check(2, /dnsmasq does not run on the router/),
    cmd("router", "dnsmasq"), check(2, /the laptop has no address yet/),
    ["on laptop dhclient -v eth0", /DHCPACK of 192\.168\.8\.1\d\d from 192\.168\.8\.1/], ["on laptop ip route", "default via 192.168.8.1 dev eth0"], ["on laptop cat /etc/resolv.conf", "nameserver 192.168.8.1"],
    check(2, /The laptop is ready\. For the printer, the settings have no line yet/),
    ["on printer dhclient -v eth0", /DHCPACK of 192\.168\.8\.1\d\d from/], check(2, /The printer has an address from the router too, but not 192\.168\.8\.20/),
    ["on printer ip link", MAC], write(`dhcp-host=${MAC},192.168.8.20`), check(2, /Perhaps it still has what it got before/),
    again, check(2, /Perhaps it still has what it got before/),
    ["on printer dhclient -r eth0; on printer dhclient -v eth0", /DHCPACK of 192\.168\.8\.20 from/], check(2),
    check(3, /does not give the address 192\.168\.8\.20 for printer\.home\.test yet/),
  ],
  "2 wrong ways": [
    start(2), write(RANGE), cmd("router", "dnsmasq"),
    cmd("laptop", "ip addr add 192.168.8.100/24 dev eth0"), check(2, /the router did not give it one from this range/),
    cmd("laptop", "ip addr del 192.168.8.100/24 dev eth0"), ask("laptop"),
    cmd("printer", "ip addr add 192.168.8.20/24 dev eth0", "ip route add default via 192.168.8.1"), check(2, /The printer has an address that somebody typed there/),
    cmd("printer", "ip addr del 192.168.8.20/24 dev eth0"), write("dhcp-host=5a:10:00:00:00:02,192.168.8.20"), again,
    check(2, /The laptop is ready, and the settings name 192\.168\.8\.20\. The printer has no address yet/),
    ask("printer"), check(2, /compare your line with the hardware address of the printer/),
    // The right line, and then it goes: the printer still has its address, but not for always.
    cmd("router", `sed -i s/00:02,/00:20,/ ${FILE}`), again, ask("printer"), check(2),
    cmd("router", `echo ${RANGE} > ${FILE}`), again, check(2, /when it gives this address back and asks again, it does not get it/),
    // A second range for the printer alone.
    write("dhcp-range=192.168.8.20,192.168.8.20,1h"), again, ask("printer"), check(2, /does not go from 192\.168\.8\.100/),
  ],
  "2 lines that stay": [
    // The laptop's hardware address in the printer's line; a wrong range that the old program still has; two lines for one address.
    start(2), [`m=$(on laptop cat /sys/class/net/eth0/address); on router "echo ${RANGE} >> ${FILE}; echo dhcp-host=\$m,192.168.8.20 >> ${FILE}; dnsmasq"`], ask("laptop"), check(2, /The laptop has the address of the printer/),
    cmd("router", `echo dhcp-range=192.168.8.2,192.168.8.199,1h > ${FILE}`), again, ask("laptop"), cmd("router", `echo ${RANGE} > ${FILE}`), check(2, /If the router gave it, dnsmasq had other settings then/),
    again, ask("laptop"), write("dhcp-host=5a:10:00:00:00:02,192.168.8.20", `dhcp-host=${MAC},192.168.8.20`), cmd("router", "pkill dnsmasq"), ["on router dnsmasq", /duplicate dhcp-host IP address/], check(2, /dnsmasq does not run on the router[^]*An older line can still be in the file/),
  ],
  "2 other settings": [
    start(2), write(RANGE, `dhcp-host=${MAC},192.168.8.20`, "dhcp-option=option:router,192.168.8.254"), cmd("router", "dnsmasq"), ask("laptop"), ask("printer"),
    check(2, /not the router as its gateway and its server for names/), cmd("router", `sed -i /option/d ${FILE}`), again, ask("laptop"),
    check(2, /The printer has its address, but not the router as its gateway/), ask("printer"), check(2),
    cmd("router", "sysctl -w net.ipv4.ip_forward=0"), check(2, /no longer has just its two addresses/),
  ],
  "2 other ways": [
    // By the name that the printer sends, which the manual has too. The printer asks first.
    start(2), write(RANGE, "dhcp-host=printer,192.168.8.20"), cmd("router", "dnsmasq"), ask("printer"), ask("laptop"), check(2),
    // With a name and a time, a range without a time, and another file.
    cmd("router", `rm ${FILE}`, `echo dhcp-host=${MAC},printer,192.168.8.20,infinite > /etc/dnsmasq.d/printer.conf`, "echo dhcp-range=192.168.8.100,192.168.8.199 > /etc/dnsmasq.d/range.conf"), again, ask("printer"), check(2),
    // Lines that say what dnsmasq does anyway.
    cmd("router", "echo dhcp-option=option:router,192.168.8.1 >> /etc/dnsmasq.d/range.conf", "echo dhcp-option=6,192.168.8.1 >> /etc/dnsmasq.d/range.conf"), again, ask("laptop"), ask("printer"), check(2),
  ],
  "2 answer": [start(2), ...answer(2, [["printer"], ["router"], ["laptop", "printer"]]), check(2)],
  "3 names": [
    start(3), ["on laptop dig www.news.test", "status: REFUSED"], check(3, /does not give the address 192\.168\.8\.20 for printer\.home\.test yet/),
    write("host-record=printer.home.test,192.168.8.20"), check(3, /The settings have the printer's name now, but the router does not give it/),
    again, ["on laptop dig printer.home.test", /status: NOERROR[^]*192\.168\.8\.20[^]*SERVER: 192\.168\.8\.1#53/], check(3, /its settings do not name the provider's server yet/),
    // Every name by hand is not the way.
    write("host-record=www.news.test,198.51.100.80"), again, check(3, /but not those of other names on the internet/),
    cmd("router", `sed -i /news/d ${FILE}`), write("server=203.0.113.1"), check(3, /The settings name the provider's server now, but the router does not ask it/),
    again, ["on laptop dig www.news.test", /198\.51\.100\.80[^]*SERVER: 192\.168\.8\.1#53/], ["on laptop ping -c 1 printer.home.test", OK], check(3),
    write("host-record=www.news.test,198.51.100.8"), again, check(3, /it gives a wrong address/),
    cmd("router", `sed -i /news/d ${FILE}`), again, check(3), check(4, /carry an address of the house/),
  ],
  "3 wrong ways": [
    // One > in place of two takes the lines of step 2 away.
    start(3), cmd("router", `echo host-record=printer.home.test,192.168.8.20 > ${FILE}`), again, check(3, /The range of step 2 is gone/),
    cmd("router", "pkill dnsmasq"), check(3, /dnsmasq does not run on the router/),
    // The laptop asks the provider's server itself: then nobody knows the printer.
    cmd("router", `echo ${RANGE} > ${FILE}`), write(`dhcp-host=${MAC},192.168.8.20`, "dhcp-option=option:dns-server,203.0.113.1"), cmd("router", "dnsmasq"), ask("laptop"), check(3, /no longer gets from the router what step 2 says/),
    // The router as its own server.
    cmd("router", `sed -i /option/d ${FILE}`), write("host-record=printer.home.test,192.168.8.20", "server=192.168.8.1"), again, ask("laptop"), check(3, /do not name the provider's server yet/),
  ],
  "3 two lines": [
    start(3), write("host-record=printer.home.test,198.168.8.20", "host-record=printer.home.test,192.168.8.20", "server=203.0.113.1#53"), check(3, /The program can still have the old settings/),
    again, check(3, /gives two addresses for printer\.home\.test/),
  ],
  "3 other ways": [
    start(3), write("address=/printer.home.test/192.168.8.20", "server=/test/203.0.113.1"), again, check(3),
    // The list of names of the router's own, which dnsmasq reads too.
    cmd("router", `sed -i /^address/d ${FILE}`, "echo 192.168.8.20 printer.home.test >> /etc/hosts"), write("local=/home.test/"), again, check(3),
  ],
  "3 answer": [start(3), ...answer(3, [["router"]]), check(3)],
  "4 one address": [
    start(4), ["on laptop ping -c 1 www.news.test", /PING www\.news\.test \(198\.51\.100\.80\)[^]* 0 received/], ["on laptop wget -qO - www.news.test", "timed out"], check(4, /carry an address of the house/),
    cmd("router", "nft add rule ip nat postrouting oifname eth0 masquerade"), check(4, /A rule is not only for what leaves on the provider's side/),
    cmd("router", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting masquerade"), check(4, /A rule is not only for what leaves on the provider's side/),
    cmd("router", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting oifname eth1 ip saddr 192.168.8.100 masquerade"),
    [`a=$(on laptop ip -4 -o addr show dev eth0 | awk '{print $4}'); on router "nft flush chain ip nat postrouting; nft add rule ip nat postrouting oifname eth1 ip saddr \${a%/*} masquerade"`], check(4, /but the printer does not/),
    cmd("router", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting oifname eth1 tcp dport 443 masquerade"), check(4, /The rule can name something more that does not fit/),
    cmd("router", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting oifname eth1 masquerade"), ["on laptop wget -qO - www.news.test", "News of the day."], check(4),
    sh("begin-5"), check(5, /Packets to the router itself meet one list/),
  ],
  "4 too narrow": [
    start(4), cmd("router", "nft add rule ip nat postrouting oifname eth1 tcp dport 80 masquerade"), check(4, /The page comes, but not every host outside replies/),
    cmd("router", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting oifname eth1 ip daddr 198.51.100.80 masquerade"), check(4, /The page comes, but not every host outside replies/),
    cmd("router", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting ip daddr 198.51.100.80 masquerade"), check(4, /A rule is not only for what leaves on the provider's side/),
  ],
  "4 other ways": [
    start(4), cmd("router", "nft add rule ip nat postrouting ip saddr 192.168.8.0/24 oif eth1 snat to 203.0.113.20"), check(4),
    cmd("router", "nft flush chain ip nat postrouting", "nft add rule ip nat postrouting ip saddr 192.168.8.0/24 masquerade"), check(4),
    cmd("router", `sed -i /^server/d ${FILE}`), again, check(4, /no longer answers all names/),
  ],
  // A rule of step 4 that names the house, and not eth1. In step 5 it is still there, and the page must not say that it is gone.
  "5 after another rule": [
    start(4), cmd("router", "nft add rule ip nat postrouting ip saddr 192.168.8.0/24 masquerade"), check(4),
    sh("begin-5"), rule("incoming", REPLIES, DROP), rule("passing", DROP), check(5, /the list passing drops something that it needs/),
    cmd("router", "nft flush chain ip guard passing"), rule("passing", REPLIES, DROP), check(5),
    cmd("router", "nft flush chain ip nat postrouting"), check(5, /The rule for address translation from step 4 is gone/),
  ],
  "4 answer": [start(4), ...answer(4, [["router"]]), check(4)],
  "5 the neighbour": [
    start(5), ["on neighbour wget -qO - 203.0.113.20", "Settings of the router."], ["on neighbour wget -qO - 192.168.8.20", "The printer is ready."], ["on neighbour ping -c 1 192.168.8.20", OK],
    ["on router nft list ruleset", /chain incoming \{\n\t\ttype filter hook input priority filter; policy accept;\n\t\}\n\n\tchain passing \{\n\t\ttype filter hook forward priority filter; policy accept;\n\t\}/],
    check(5, /Packets to the router itself meet one list/), check(5, /Each of the two lists needs two rules/, 3),
    rule("incoming", REPLIES, DROP), check(5, /The router itself is closed\. But the neighbour still gets something from the printer/),
    rule("passing", REPLIES, DROP), check(5), ["on neighbour wget -qO - 203.0.113.20", "timed out"], ["on laptop traceroute -n -q 1 -w 1 -m 4 198.51.100.80", /1 +192\.168\.8\.1 [^]*2 +203\.0\.113\.1 [^]*3 +198\.51\.100\.80/],
    ["free | grep Mem", "Mem"],
  ],
  "5 a house without answers": [
    start(5), rule("incoming", "drop"), check(5, /The router does not reach itself any more/),
    empty, rule("incoming", "iifname lo accept", REPLIES, "drop"), check(5, /The house does not get everything from the router any more/),
    empty, rule("incoming", DROP), check(5, /the router itself does not get every answer from outside/),
    empty, rule("incoming", REPLIES, DROP), rule("passing", DROP), check(5, /the list passing drops something that it needs/),
  ],
  "5 the order": [
    // The drop above the rule for replies, then replies without the messages about them.
    start(5), rule("incoming", REPLIES, DROP), rule("passing", DROP, REPLIES), check(5, /the list passing drops something that it needs/),
    empty, rule("incoming", REPLIES, DROP), rule("passing", "iifname eth1 ct state established accept", DROP), check(5, /the messages of other routers about the house's own packets do not/),
    cmd("router", "nft delete table ip guard"), check(5, /has lost one of its two lists/),
  ],
  "5 the router's own": [
    // Only the provider's names get in, then a port beside the replies, then replies without the messages about them. And the house's packets dropped too.
    start(5), rule("passing", REPLIES, DROP), rule("incoming", "iifname eth1 ip saddr 203.0.113.1 udp sport 53 accept", DROP), check(5, /the router itself does not get every answer from outside/),
    cmd("router", "nft flush chain ip guard incoming"), rule("incoming", REPLIES, "iifname eth1 ip saddr 203.0.113.1 udp sport 53 accept", DROP), check(5, /accepts packets by the port that they come from/),
    cmd("router", "nft flush chain ip guard incoming"), rule("incoming", REPLIES, "iifname eth1 ip saddr 203.0.113.1 ip protocol udp accept", DROP), check(5, /but the provider's own router still does/),
    cmd("router", "nft flush chain ip guard incoming"), rule("incoming", "iifname eth1 ct state established accept", DROP), check(5, /about the router's own packets are dropped in incoming/),
    empty, rule("incoming", REPLIES, DROP), rule("passing", "ct state established,related accept", "drop"), check(5, /does a rule drop what comes from the house, too/),
  ],
  "5 not a rule": [
    start(5), cmd("router", "pkill httpd"), check(5, /If the list is empty and this still fails/), cmd("router", `echo interface=eth0 > ${FILE}`), again, check(5, /The range of step 2 is gone/),
  ],
  "5 half closed": [
    // One port at a time, one address, and a port of the sender.
    start(5), rule("incoming", "iifname eth1 tcp dport 80 drop", "iifname eth1 icmp type echo-request drop"), rule("passing", REPLIES, DROP), check(5, /the router itself still answers something/),
    empty, rule("incoming", REPLIES, DROP), rule("passing", "iifname eth1 tcp dport 80 drop", "iifname eth1 icmp type echo-request drop"), check(5, /still gets something from the printer/),
    empty, ...["incoming", "passing"].map(list => rule(list, REPLIES, "ip saddr 203.0.113.66 drop")), check(5, /but the provider's own router still does/),
    empty, ...["incoming", "passing"].map(list => rule(list, REPLIES, "ip saddr { 203.0.113.66, 203.0.113.1 } drop")), check(5, /by sending from a port that a rule names, such as 53 or 80, or from an address that no rule names/),
  ],
  "5 a port of the sender": [
    start(5), rule("incoming", REPLIES, "iifname eth1 udp sport 53 accept", DROP), rule("passing", REPLIES, DROP), check(5, /by sending from a port that a rule names, such as 53 or 80, or from an address that no rule names/),
    empty, rule("incoming", REPLIES, DROP), rule("passing", REPLIES, "iifname eth1 tcp sport 80 accept", DROP), check(5, /by sending from a port that a rule names, such as 53 or 80, or from an address that no rule names/),
    // Once the neighbour got in from port 53, the closed door is closed at the next Check too.
    empty, rule("incoming", REPLIES, DROP), rule("passing", REPLIES, DROP), check(5),
  ],
  "5 other ways": [
    // One rule that drops what begins outside. Everything but the house. Replies for everybody first. The house by its addresses.
    start(5), rule("incoming", "iifname eth1 ct state new drop"), rule("passing", "iifname eth1 ct state new drop"), check(5),
    empty, rule("incoming", "iifname lo accept", "iifname eth0 accept", "ct state established,related accept", "drop"), rule("passing", "iifname eth0 accept", "ct state established,related accept", "drop"), check(5),
    empty, rule("incoming", "iifname eth1 ct state != { established, related } drop"), rule("passing", "ct state related,established accept", "iifname != eth0 drop"), check(5),
  ],
  "5 answer": [start(5), ...answer(5, [["router"]]), check(5)],
  // The page builds the start of a step anew after a reload or Reset network. 5 is the longest.
  "rebuild": [[`time lab-up home-router ${project.steps[4].start.join(" ")}`, `LAB-UP home-router ${project.steps[4].start.join(" ")}`], check(5, /Packets to the router itself meet one list/)],
};
