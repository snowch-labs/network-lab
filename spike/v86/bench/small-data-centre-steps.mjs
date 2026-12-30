// The commands of the project "Keep a small data centre running" (docs/projects/small-data-centre.md), and the checks of each step in the
// states that a learner can reach, for first-network.mjs --steps. Each step: [command, what its output must contain (text or a
// pattern; optional)]. Every section builds the start of the step that it is about.
// The checks and hints are not written here again: they come from the page's own project-steps.mjs. So a check of this file says
// that the step passes, or which hint the page shows. The sections take about a minute each. Run two or three at a time:
//   node bench/first-network.mjs --steps ./small-data-centre-steps.mjs "1 numbers" "1 other ways"
import fs from "node:fs";
export const tools = "bird-evpn";            // BIRD 2.20.1, as on the page
let steps;
globalThis.mountProject = project => { steps = project.steps; };
await import("data:text/javascript," + encodeURIComponent("const machine = {}, programs = () => {};" + fs.readFileSync(new URL("../../../site/projects/small-data-centre/project-steps.mjs", import.meta.url), "utf8").replace(/^import .*$/gm, "")));

const plain = html => html.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/\s+/g, " ").replace(/ ([.,:])/g, "$1");
// Check of a step: want is true when it has to pass, and otherwise a part of the hint that has to come. tries is how many wrong Checks there were.
class Said extends RegExp {
  constructor(n, want, tries) { super("x"); Object.assign(this, {n, want, tries}); }
  test(out) {
    const line = out.match(/LAB-CHECK (.+)/), step = steps[this.n - 1];
    if (!line) return false;
    const ok = Object.fromEntries(line[1].trim().split(/\s+/).map(pair => pair.split("=")).map(([key, value]) => [key, value === "pass"]));
    const passes = step.checks.every(key => ok[key]) && (step.also?.(ok) ?? true);
    this.said = passes ? "passes" : plain(step.hint(ok, this.tries));
    return this.want === true ? passes : !passes && this.said.includes(this.want);
  }
  toString() { return `${this.want === true ? "passes" : this.want} ... but the page says: ${this.said}`; }
}
const check = (n, want = true, tries = 1) => { const {first = [], checks, hintChecks = []} = steps[n - 1]; return [`LAB_TIMEOUT_SCALE=2 lab-check ${[...first, ...checks, ...hintChecks].join(" ")}`, new Said(n, want, tries)]; };
const on = (host, command, want) => [`on ${host} "${command}"`, want];
const quiet = (host, ...commands) => on(host, commands.join("; ") + " >/dev/null 2>&1; true", /^$/);
// The commands of the page's answer to a step, on each host, up to the sentence that begins with If you or If BIRD.
const blocks = n => [...steps[n - 1].answer.split(/<p>If you |<p>If BIRD /)[0].matchAll(/On (\w+)(?:, and then on (\w+))?:<\/p><pre[^>]*>([^<]*)<\/pre>/g)].flatMap(([, a, b, lines]) => [a, b].filter(Boolean).map(host => quiet(host, ...lines.split("\n"))));
const answer = n => { const list = blocks(n); if (!list.length) throw new Error(`No answer in step ${n}`); return list; };
const AT = {1: "", 2: "done-1 begin-2", 3: "done-1 begin-2 done-2", 4: "done-1 begin-2 done-2 done-3", 5: "done-1 begin-2 done-2 done-3 done-4 begin-5"};
const start = n => [`lab-up small-data-centre ${AT[n]}`, `LAB-UP small-data-centre ${AT[n]}`.trim()];
const fault = name => [`sh /root/scn/small-data-centre/faults/${name}.apply.sh`, `fault '${name}' applied`];
const configure = (...hosts) => hosts.map(host => on(host, "birdc configure", /Reconfigur/)), wait = seconds => [`sleep ${seconds}`];
const BIRD = "/etc/bird/", SPINES = `${BIRD}spine*.conf`;
const sed = (host, script, file) => quiet(host, `sed -i ${script} ${BIRD}${file}`);
const VISITORS = "on visitors 'curl -sS -K /etc/visitors 2>&1' | grep -o 'web[12]\\|curl' | sort | uniq -c";
const RESET = "Choose Reset network";
// What a step begins with: addresses, interfaces, routes, tables, what BIRD announces and its files, without what Linux makes up and the times.
const STATE = [`cat > /tmp/state <<'E'
for h in spine1 spine2 leaf1 leaf2 web1 web2 visitors; do echo == $h; on $h 'ip -4 -o addr show | awk "{print \\$2, \\$4}" | sort; ip -o link show up | sed -E "s/^[0-9]+: ([a-z0-9]+).* mtu ([0-9]+).*/\\1 \\2/" | sort; ip route show; bridge fdb show 2>/dev/null | grep "^00:00:00:00:00:00" | sort; pgrep -c bird
birdc show protocols 2>/dev/null | awk "/BGP|EVPN/ {print \\$1, \\$4 == \\"up\\"}"; for n in leaf1 leaf2 spine1 spine2; do birdc show route export $n table master4 2>/dev/null | grep -o "^10[0-9./]*" | sed "s/^/$n /"; done; cat /etc/bird/*.conf /etc/hosts 2>/dev/null'; done
E
true`];
const state = file => [`sh /tmp/state > /tmp/${file} 2>&1; wc -l < /tmp/${file}`];
const same = (a, b) => [`diff /tmp/${a} /tmp/${b} && echo same`, /same$/];

export const sections = {
  // Step 1
  "1 numbers": [
    start(1), [VISITORS, /^\s*16 web1$/], ["on leaf2 bird", /spine1\.conf:1:\d+ syntax error/], ["on spine1 birdc configure", /leaf2\.conf:2:\d+ syntax error/], check(1, "In a file on leaf2, a word in capitals"),
    // The number of leaf1: every session comes up, and the leaves never hear of each other.
    quiet("leaf2", `sed -i s/MY-AS/65001/ ${SPINES}`, `sed -i s/THEIR-AS/65100/ ${SPINES}`), check(1, "Another switch has the number"), check(1, "leaf1 is 65001, and both spines are 65100", 3),
    sed("spine1", "s/THEIR-AS/65001/", "leaf2.conf"), sed("spine2", "s/THEIR-AS/65001/", "leaf2.conf"), ...configure("spine1", "spine2"), quiet("leaf2", "bird"), wait(7),
    ["on leaf2 birdc show protocols", /spine1 .*Established[^]*spine2 .*Established/], ["on leaf1 ip route show 10.255.6.2", /^$/], check(1, "Another switch has the number"),
    // Two numbers, one that the plan does not have, a wrong number for the spines.
    sed("leaf2", "s/65001/65002/", "spine1.conf"), check(1, "needs one number"), quiet("leaf2", `sed -i 1s/6500./64999/ ${SPINES}`), check(1, "not one that the plan has"),
    quiet("leaf2", `sed -i 1s/64999/65042/ ${SPINES}`), sed("leaf2", "s/65100/65200/", "spine2.conf"), check(1, "does not have the right number for the spine"), sed("leaf2", "s/65200/65100/", "spine2.conf"),
    check(1, "still works with what it read before"), ...configure("leaf2"), check(1, "spine1 has no session with leaf2"),
    sed("spine1", "s/65001/65042/", "leaf2.conf"), sed("spine2", "s/65001/65042/", "leaf2.conf"), ...configure("spine1"), check(1, "spine2 has no session with leaf2"), ...configure("spine2"), check(1),
  ],
  "1 answer, and what must stay": [
    start(1), ...answer(1), check(1), ["on leaf1 ip route", /10\.255\.6\.2 proto bird metric 32 *\n\s+nexthop via 10\.6\.11\.1 dev eth1 weight 1 *\n\s+nexthop via 10\.6\.21\.1 dev eth2 weight 1/],
    // Something else was changed too, or a comment stands in for a line.
    quiet("leaf1", "ip route add 10.7.0.0/16 via 10.6.11.1"), check(1, "On leaf1, an address, an interface or a route"), quiet("leaf1", "ip route del 10.7.0.0/16"),
    quiet("spine2", "ip link set eth0 down"), check(1, "On spine2, an address, an interface or a route"), quiet("spine2", "ip link set eth0 up"), wait(6), check(1),
    quiet("spine1", "pkill bird"), check(1, "BIRD does not run on spine1"), quiet("spine1", "bird"), check(1),
    on("spine1", `sed -i s/65001/65009/ ${BIRD}leaf1.conf; birdc configure`), check(1, "A session between leaf1 and a spine"),
    on("spine1", `sed -i s/65009/65001/ ${BIRD}leaf1.conf; echo } >> ${BIRD}leaf1.conf`), check(1, "BIRD cannot read its files on spine1"),
  ],
  "1 in another order": [
    // BIRD on leaf2 first, one spine left out, and comments that name a right number.
    start(1), quiet("leaf2", `sed -i 's/MY-AS/65099/; s/THEIR-AS/65100/' ${SPINES}`, "bird"), check(1, "On spine1, the file about leaf2 still has a word"),
    on("spine1", `sed -i 's/THEIR-AS;/65098; # 65099 THEIR-AS/' ${BIRD}leaf2.conf; birdc configure`), check(1, "On spine2, the file about leaf2 still has a word"),
    sed("spine2", "s/THEIR-AS/65099/", "leaf2.conf"), ...configure("spine2"), check(1, "spine1 has no session with leaf2"), ["on leaf1 ip route show 10.255.6.2", /via 10\.6\.21\.1 dev eth2/],
    sed("spine1", "s/65098/65099/", "leaf2.conf"), ...configure("spine1"), check(1),
  ],
  // Step 2
  "2 tunnel and file": [
    start(2), ["on web1 ping -c 1 -W 1 10.6.5.12", "0 received"], check(2, "leaf2 has no tunnel yet"), ["on leaf1 cat /etc/bird/shop.conf", /^vni 30;\nroute target \(rt, 65000, 30\);$/], ["on leaf2 cat /etc/rack/tunnel", "nolearning"],
    ["on leaf2 sh /etc/rack/tunnel 10 10.255.6.2"], check(2, "does not have the number of the network"),
    ["on leaf2 sh /etc/rack/tunnel 30 10.6.12.2"], check(2, "does not begin at the right address"), check(2, "has to begin at 10.255.6.2", 3),
    ["on leaf2 sh /etc/rack/tunnel 30 10.255.6.2"], check(2, "still has a word in capitals"),
    sed("leaf2", "s/VNI/30/", "shop.conf"), sed("leaf2", "s/TARGET/20/", "shop.conf"), ...configure("leaf2"), wait(2), check(2, "does not say the same as the one on leaf1"),
    sed("leaf2", "s/20/30/", "shop.conf"), check(2, "do not know each other"),
    // As in lesson 28.2: what leaf2 has announced about itself keeps the wrong route target until the network begins anew.
    ...configure("leaf2"), check(2, "birdc restart shop"), on("leaf2", "birdc restart shop", "shop: restarted"), wait(2), check(2), ["on web1 ping -c 2 10.6.5.12", "2 received"], ["on spine1 ip route", /^(?![^]*10\.6\.5)/], ["on leaf1 bridge fdb show dev vxlan0", /00:00:00:00:00:00 dst 10\.255\.6\.2 self extern_learn permanent/],
  ],
  "2 answer, and what must stay": [
    start(2), ...answer(2), check(2),
    // Something else that was right.
    quiet("leaf2", "ip link set eth0 nomaster"), check(2, "On leaf2, an address, an interface or a route"), quiet("leaf2", "ip link set eth0 master br0"), check(2),
    quiet("web2", "ip addr add 10.6.5.13/24 dev eth0"), check(2, "On web2, an address"), quiet("web2", "ip addr del 10.6.5.13/24 dev eth0"),
    sed("leaf1", "2s/30/20/", "shop.conf"), check(2, "The tunnel on leaf1, or its file about the shop"), sed("leaf1", "s/20/30/", "shop.conf"), quiet("leaf2", "pkill bird"), check(2, "BIRD does not run on leaf2"), quiet("leaf2", "bird"), wait(6), check(2),
  ],
  "2 other ways": [
    // The file first and the tunnel after it. A tunnel by hand, without the file. One with remote, which needs no BGP.
    start(2), sed("leaf2", "'s/VNI/30/; s/TARGET/30/'", "shop.conf"), ...configure("leaf2"), check(2, "leaf2 has no tunnel yet"), ["on leaf2 sh /etc/rack/tunnel 30 10.255.6.2"], wait(2), check(2),
    quiet("leaf2", "ip link del vxlan0", "ip link add vxlan0 type vxlan id 30 local 10.255.6.2 dstport 4789 nolearning", "ip link set vxlan0 mtu 1450 master br0 up"), wait(4), check(2),
    quiet("leaf2", "ip link del vxlan0", "ip link add vxlan0 type vxlan id 30 local 10.255.6.2 remote 10.255.6.1 dstport 4789", "ip link set vxlan0 mtu 1450 master br0 up"), wait(3), check(2, "not as the file /etc/rack/tunnel makes it"),
    ["on leaf2 sh /etc/rack/tunnel 30 10.255.6.2"], wait(2), check(2),
    // A comment does not count for a line.
    on("leaf2", `echo vni 20\\; > ${BIRD}shop.conf; echo \\# vni 30\\; >> ${BIRD}shop.conf; echo route target \\(rt, 65000, 30\\)\\; >> ${BIRD}shop.conf; birdc configure`), wait(2), check(2, "does not say the same as the one on leaf1"),
  ],
  // Step 3
  "3 shares": [
    start(3), [VISITORS, /^\s*16 web1$/], check(3, "leads to one server only"), check(3, "each of them begins with nexthop", 3),
    quiet("leaf1", "ip route replace 10.6.50.1 via 10.6.5.12"), check(3, "leads to one server only"),
    quiet("leaf1", "ip route replace 10.6.50.1 nexthop via 10.6.5.11 nexthop via 10.6.5.12"), check(3, "does not get three times as much"),
    quiet("leaf1", "ip route replace 10.6.50.1 nexthop via 10.6.5.11 weight 3 nexthop via 10.6.5.12 weight 1"), check(3, "the wrong way round"),
    quiet("leaf1", "ip route replace 10.6.50.1 nexthop via 10.6.5.11 weight 1 nexthop via 10.6.5.12 weight 2 nexthop via 10.6.5.13 weight 1"), check(3, "exactly one route to 10.6.50.1"),
    quiet("leaf1", "ip route del 10.6.50.1"), check(3, "exactly one route to 10.6.50.1"),
    quiet("leaf1", "ip route add 10.6.50.1 via 10.6.5.11", "ip route add 10.6.50.1 via 10.6.5.12 metric 3"), check(3, "exactly one route to 10.6.50.1"), quiet("leaf1", "ip route del 10.6.50.1", "ip route del 10.6.50.1"),
    ...answer(3), check(3), [VISITORS, /^\s*\d+ web1\n\s*\d+ web2$/], ["on leaf1 ip route show 10.6.50.1", /nexthop via 10\.6\.5\.11 dev br0 weight 1 *\n\s+nexthop via 10\.6\.5\.12 dev br0 weight 3/],
    // Other right ways: the same shares in other numbers and order, and the way three times.
    quiet("leaf1", "ip route replace 10.6.50.1/32 nexthop via 10.6.5.12 dev br0 weight 30 nexthop via 10.6.5.11 dev br0 weight 10"), check(3), [VISITORS, /^\s*\d+ web1\n\s*\d+ web2$/],
    quiet("leaf1", "ip route del 10.6.50.1", "ip route add 10.6.50.1 nexthop via 10.6.5.11 nexthop via 10.6.5.12 nexthop via 10.6.5.12 nexthop via 10.6.5.12"), check(3), [VISITORS, /^\s*\d+ web1\n\s*\d+ web2$/],
    // The shop's address given to leaf1, a second page server gone, the tunnel gone.
    quiet("leaf1", "ip addr add 10.6.50.1/32 dev lo"), check(3, "On leaf1, an address"), quiet("leaf1", "ip addr del 10.6.50.1/32 dev lo"), quiet("web1", "pkill httpd"), check(3, "On web1, an address, a route or the web server"), quiet("web1", "httpd -h /srv/www"), check(3),
    quiet("leaf2", "ip link set vxlan0 down"), check(3, "The tunnel on leaf2 is not as it was after step 2"),
  ],
  // Step 4
  "4 answer, and wrong ways": [
    start(4), check(4, "Both leaves still have a way through spine1. Why"), check(4, "line 5 in leaf1.conf", 3),
    // The first all of the file is what spine1 takes: with none there, it forgets the leaves.
    sed("spine1", "s/all/none/", "leaf*.conf"), check(4, "Both leaves still have a way"), quiet("spine1", `sed -i 4s/all/none/ ${BIRD}leaf1.conf ${BIRD}leaf2.conf`), ...configure("spine1"), wait(1), check(4, "spine1 has no route to leaf1 any more"),
    quiet("spine1", `sed -i s/none/all/ ${BIRD}leaf1.conf ${BIRD}leaf2.conf`), ...configure("spine1"), wait(1), check(4, "Both leaves still have a way"),
    sed("spine1", "5s/all/none/", "leaf1.conf"), ...configure("spine1"), check(4, "leaf1 uses only spine2 now, but leaf2 does not yet"),
    sed("spine1", "5s/all/none/", "leaf2.conf"), ...configure("spine1"), check(4), ["on spine1 ip route", /10\.255\.6\.1 via 10\.6\.11\.2[^]*10\.255\.6\.2 via 10\.6\.12\.2/], [VISITORS, /^\s*\d+ web1\n\s*\d+ web2$/],
  ],
  "4 switched off": [
    start(4), quiet("spine1", "pkill bird"), wait(1), check(4, "its routes went with it"), quiet("spine1", "bird"), wait(6), check(4, "Both leaves still have a way"),
    quiet("spine1", "ip link set eth0 down"), check(4, "On spine1, an address, an interface"), quiet("spine1", "ip link set eth0 up"), wait(8),
    on("spine1", "birdc disable leaf1", "disabled"), wait(1), check(4, "spine1 has no session with leaf1"), on("spine1", "birdc enable leaf1", "enabled"), wait(5),
    // Typed routes on the leaves.
    quiet("leaf1", "ip route add 10.255.6.2 via 10.6.21.1"), check(4, "On leaf1, an address, an interface or a route"),
  ],
  "4 on the leaves": [
    // What the leaves take from spine1. Then what they tell it, with which it would forget them.
    start(4), sed("leaf1", "4s/all/none/", "spine1.conf"), ...configure("leaf1"), wait(1), check(4, "leaf1 uses only spine2 now, but leaf2 does not yet"), sed("leaf2", "4s/all/none/", "spine1.conf"), ...configure("leaf2"), check(4),
    fault("begin-5"), check(5, "Look at the sessions of spine1"), check(5, "spine1 does not know leaf2", 3), ...answer(5), check(5, "BIRD on leaf1 does not take it"),
    sed("leaf1", "4s/none/all/", "spine1.conf"), ...configure("leaf1"), wait(1), check(5, "BIRD on leaf2 does not take it"), sed("leaf2", "4s/none/all/", "spine1.conf"), ...configure("leaf2"), wait(1), check(5),
  ],
  "4 a lower preference": [
    start(4), on("leaf1", `echo default bgp_local_pref 50\\; >> ${BIRD}spine1.conf; birdc configure`, /Reconfigur/), on("leaf2", `echo default bgp_local_pref 50\\; >> ${BIRD}spine1.conf; birdc configure`, /Reconfigur/), check(4),
    // This way still serves when spine1 is the only spine.
    fault("begin-5"), ...answer(5), check(5),
  ],
  "4 more on spine1": [
    // The news about hosts stopped too, in BIRD's own file on spine1. The new machine has the old copy of that file.
    start(4), quiet("spine1", `sed -i 's/evpn { import all; export all;/evpn { import all; export none;/' ${BIRD}bird.conf`, `sed -i 5s/all/none/ ${BIRD}leaf1.conf ${BIRD}leaf2.conf`), ...configure("spine1"), wait(1), check(4),
    fault("begin-5"), ...answer(5), check(5),
    sed("spine1", "4s/all/none/", "leaf2.conf"), ...configure("spine1"), wait(1), check(5, "does not tell leaf1 the way to leaf2"),
  ],
  "4 filters, and too much": [
    start(4), quiet("spine1", `sed -i '5s/export all/export filter { reject; }/' ${BIRD}leaf1.conf ${BIRD}leaf2.conf`), ...configure("spine1"), check(4),
    // A leaf that tells spine1 nothing: spine1 cannot pass on what is on its way there.
    sed("leaf2", "5s/all/none/", "spine1.conf"), ...configure("leaf2"), wait(1), check(4, "spine1 has no route to leaf2 any more"), sed("leaf2", "5s/none/all/", "spine1.conf"), ...configure("leaf2"), wait(1), check(4),
    quiet("leaf1", "ip route replace 10.6.50.1 via 10.6.5.11"), check(4, "does not share the visitors 1 to 3"), ...answer(3), check(4), fault("begin-5"), ...answer(5), check(5),
  ],
  "another number to the end": [
    // leaf2 is AS 65042, and the learner goes on from step to step.
    start(1), ...answer(1).map(([command, want]) => [command.replaceAll("65002", "65042"), want]), check(1), fault("begin-2"), ...answer(2), check(2), ...answer(3), check(3), ...answer(4), check(4),
    fault("begin-5"), ...answer(5), check(5, "spine1 has no session with leaf2 yet"), sed("spine1", "s/65002/65042/", "leaf2.conf"), ...configure("spine1"), check(5),
  ],
  // Step 5
  "5 answer, and wrong ways": [
    start(5), [VISITORS, /^\s*\d+ curl\n\s*\d+ web1$/], ["on spine1 birdc show protocols", /^(?![^]*leaf2)[^]*leaf1 .*Established/], check(5, "Which switch is missing there"),
    // Everybody to web1: each visitor gets a page, and web1 has all the work.
    quiet("leaf1", "ip route replace 10.6.50.1 via 10.6.5.11"), check(5, "web1 alone cannot carry them all"), quiet("leaf1", "ip route replace 10.6.50.1 nexthop via 10.6.5.11 weight 1 nexthop via 10.6.5.12 weight 3"),
    quiet("leaf1", "ip route add 10.255.6.2 via 10.6.11.1"), check(5, "On leaf1, an address, an interface or a route"), quiet("leaf1", "ip route del 10.255.6.2"),
    sed("spine1", "s/THEIR-AS/65003/", "leaf2.conf"), ...configure("spine1"), check(5, "spine1 has no session with leaf2 yet"), sed("spine1", "s/65003/65002/", "leaf2.conf"), check(5, "spine1 has no session with leaf2 yet"),
    sed("spine1", "5s/all/none/", "leaf1.conf"), ...configure("spine1"), check(5, "does not tell leaf1 the way to leaf2"), sed("spine1", "5s/none/all/", "leaf1.conf"), ...configure("spine1"), check(5), [VISITORS, /^\s*\d+ web1\n\s*\d+ web2$/], ["free"],
  ],
  // Going on from step to step with the answers of the page, and building the start of a step from nothing, give the same network.
  "both ways to begin, 2 and 3": [
    STATE, start(1), ...answer(1), check(1), fault("begin-2"), state("2a"), ...answer(2), check(2), state("3a"),
    start(2), state("2b"), same("2a", "2b"), start(3), state("3b"), same("3a", "3b"),
  ],
  "both ways to begin, 4 and 5": [
    STATE, start(3), ...answer(3), check(3), state("4a"), ...answer(4), check(4), fault("begin-5"), wait(2), state("5a"), ...answer(5), check(5),
    start(4), state("4b"), ["sed -i 's/ proto static//' /tmp/4a /tmp/4b"], same("4a", "4b"), start(5), wait(2), state("5b"), ["sed -i 's/ proto static//' /tmp/5a /tmp/5b"], same("5a", "5b"),
  ],
};
