// The commands of the project Containers on two machines (docs/projects/two-machines.md), and the checks of each step in the
// states that a learner can reach, for first-network.mjs --steps. Each step: [command, what its output must contain (text or a
// pattern; optional)]. The network is built once (before), and every section starts from there.
// The checks and hints are not written here again: they come from the page's own project-steps.mjs. So a check of this file says
// that the step passes, or which hint the page shows.
import fs from "node:fs";
let steps;
globalThis.mountProject = project => { steps = project.steps; };
await import("data:text/javascript," + encodeURIComponent("const machine = {};" + fs.readFileSync(new URL("../../../site/projects/two-machines/project-steps.mjs", import.meta.url), "utf8").replace(/^import .*$/gm, "")));

const sh = (...faults) => [`for f in ${faults.join(" ")}; do sh /root/scn/two-machines/faults/$f.apply.sh || exit; done`, `fault '${faults.at(-1)}' applied`];
const plain = html => html.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/\s+/g, " ").replace(/ ([.,:])/g, "$1");
// Check of a step: want is true when it has to pass, and otherwise a part of the hint that has to come.
class Said extends RegExp {
  constructor(n, want) { super("x"); this.n = n; this.want = want; }
  test(out) {
    const line = out.match(/LAB-CHECK (.+)/), step = steps[this.n - 1];
    if (!line) return false;
    const ok = Object.fromEntries(line[1].trim().split(/\s+/).map(pair => pair.split("=")).map(([key, value]) => [key, value === "pass"]));
    const passes = step.checks.every(key => ok[key]);
    this.said = passes ? "passes" : plain(step.hint(ok, 1));
    return this.want === true ? passes : !passes && this.said.includes(this.want);
  }
  toString() { return `${this.want === true ? "passes" : this.want} ... but the page says: ${this.said}`; }
}
const check = (n, want = true) => { const {first = [], checks, hintChecks = []} = steps[n - 1]; return [`LAB_TIMEOUT_SCALE=2 lab-check ${[...first, ...checks, ...hintChecks].join(" ")}`, new Said(n, want)]; };
const cmd = (host, ...commands) => [commands.map(command => `on ${host} "${command}"`).join("; "), /^$/];
const one = (...commands) => cmd("node1", ...commands), two = (...commands) => cmd("node2", ...commands);
// The commands of the page's answer to a step, for each machine.
const answer = n => [...steps[n - 1].answer.matchAll(/On (node[12]):<\/p><pre[^>]*>([^<]*)<\/pre>/g)].map(([, host, lines]) => cmd(host, ...lines.split("\n")));
const OK = "1 received, 0% packet loss", ping = (from, host, to, want = OK) => [`on ${host} "ip netns exec ${from} ping -c 1 ${to}"`, want];
const BIG = "ip netns exec web ping -c 1 -M do -s 1472 10.244.2.10";
const AT3 = ["done-1", "begin-3"], AT4 = [...AT3, "done-3", "begin-4"], AT5 = [...AT4, "done-4", "begin-5"];
const SETTINGS = 'sed -i s/THEIR-ADDRESS/192.168.10.', FILE = " /etc/bird/bgp.conf";

// What a step begins with: addresses, MTUs, routes and tables, without the hardware addresses that Linux makes up.
const state = file => [`for h in node1 node2; do on $h 'for n in "" web db shop mail; do ip \${n:+-n \$n} -o addr 2>/dev/null; ip \${n:+-n \$n} -o link 2>/dev/null; ip \${n:+-n \$n} route 2>/dev/null; done; bridge -o link; bridge fdb show dev vxlan1 2>&1; ip neigh show dev vxlan1 nud permanent 2>&1; pgrep -a bird; cat /etc/bird/bgp.conf'; done | sed -E "s/^[0-9]+: //; s/@if[0-9]+//; s/link.ether (..:){3}[^ ]*//; s/link-netnsid [0-9]+//" > /tmp/${file}`, /^$/];

export const before = [["lab-up two-machines", "LAB-UP two-machines"]];
export const sections = {
  "1 join": [
    ["on node1 ip netns", /db\s[^]*web/], ["on node1 ip -n web addr show dev eth0", "inet 10.244.1.10/24"], ["on node1 ip -n web route", "default via 10.244.1.1 dev eth0"],
    check(1, "On node1, db has no cable yet"),
    one("ip link add to-db type veth peer name eth0 netns db"), check(1, "is not a port of br0 on node1"),
    // The address on the machine, without -n: the machine would answer in the name of db.
    one("ip addr add 10.244.1.20/24 dev to-db"), check(1, "node1 itself has an address that belongs to the containers"), one("ip addr del 10.244.1.20/24 dev to-db"),
    one("ip link set to-db master br0"), check(1, "db does not have just the address of the table"),
    one("ip -n db addr add 10.244.1.20 dev eth0"), check(1, "but without /24"),
    one("ip -n db addr add 10.244.1.20/24 dev eth0"), check(1, "db has the right address, and another one as well"), one("ip -n db addr del 10.244.1.20/32 dev eth0", "ip -n db addr add 10.244.1.20/16 dev eth0"), check(1, "and another one as well"), one("ip -n db addr del 10.244.1.20/16 dev eth0"), check(1, "its interface is off"),
    one("ip -n db link set eth0 up"), check(1, "a port of br0 on node1 is off"),
    one("ip link set to-db up"), check(1, "db does not have the one default route"),
    one("ip -n db route add default dev eth0"), check(1, "db does not have the one default route"),
    one("ip -n db route replace default via 10.244.1.1"), check(1, "mail does not have just the address of the table"), ping("db", "node1", "10.244.1.10"),
  ],
  "1 copied": [
    // The address of web, copied, and db has already spoken with it. Then the right one, and Check at once.
    one("ip link add to-db type veth peer name eth0 netns db", "ip link set to-db master br0 up", "ip -n db addr add 10.244.1.10/24 dev eth0", "ip -n db link set eth0 up"),
    ping("db", "node1", "10.244.1.1", ""), check(1, "db has an address that belongs to web or to br0"),
    one("ip -n db addr del 10.244.1.10/24 dev eth0", "ip -n db addr add 10.244.1.20/24 dev eth0", "ip -n db route add default via 10.244.1.1"), answer(1)[1], check(1),
  ],
  "1 answer": [...answer(1), check(1), ping("db", "node1", "10.244.1.10"), ping("shop", "node2", "10.244.2.20"),
    one("ip addr del 10.244.1.1/24 dev br0"), check(1, "Something on node1 that was right at the start has changed")],
  "1 another way": [
    // Another name for each end, and the end moved by hand (22.2).
    one("ip link add cable type veth peer name end", "ip link set end netns db", "ip link set cable up", "ip link set cable master br0", "ip netns exec db ip addr add 10.244.1.20/24 dev end", "ip netns exec db ip link set end up", "ip netns exec db ip route add default via 10.244.1.1 dev end"),
    answer(1)[1], check(1),
    // Step 2: node1 says that it has no route, and nothing gets to node2.
    ping("web", "node1", "10.244.2.10", "From 10.244.1.1 icmp_seq=1 Destination Net Unreachable"),
    ["on node1 ip route", /^10\.244\.1\.0\/24 dev br0 [^\n]*\n192\.168\.10\.0\/24 dev eth0 [^\n]*$/], ["on node1 ping -c 1 192.168.10.2", OK],
    // With the way back missing only, ping is silent, as the reply to D says.
    one("ip route add 10.244.2.0/24 via 192.168.10.2"), ping("web", "node1", "10.244.2.10", /PING[^\n]*\n\n--- [^]*1 packets transmitted, 0 received, 100% packet loss/),
    // A route tried in step 2 goes when step 3 begins.
    sh("begin-3"), check(3, "Neither machine knows a way"),
  ],
  "3 routes": [
    sh(...AT3), check(3, "Neither machine knows a way"),
    one("ip route add 10.244.2.0/24 via 192.168.10.2"), check(3, "node1 knows a way to the containers of node2 now"),
    ["on node2 timeout 20 tcpdump -n -c 1 icmp", "IP 10.244.1.10 > 10.244.2.10: ICMP echo request"],
    two("ip route add 10.244.1.0/24 via 192.168.10.1"), check(3), ["on node2 timeout 20 tcpdump -n -c 4 icmp", /IP 10\.244\.1\.10 > 10\.244\.2\.10: ICMP echo request[^]*IP 10\.244\.2\.10 > 10\.244\.1\.10: ICMP echo reply/],
    ping("web", "node1", "10.244.2.10"), [`on node1 ${BIG}`, OK],
    // A second route for one address, and then something of step 1 taken away.
    one("ip route add 10.244.2.10 via 192.168.10.2"), check(3, "another route covers the containers of node2"), one("ip route del 10.244.2.10"), check(3),
    two("ip link set to-mail nomaster"), check(3, "Something on node2 that was right after step 1"), two("ip link set to-mail master br0"), check(3), two("ip -n mail route del default"), check(3, "Something on node2 that was right after step 1"),
  ],
  "3 wrong ways": [
    sh(...AT3), one("ip route add default via 192.168.10.2"), two("ip route add default via 192.168.10.1"), ping("web", "node1", "10.244.2.10"), check(3, "a default route, one for a larger network"),
    one("ip route del default", "ip route add 10.244.0.0/16 via 192.168.10.2"), check(3, "On node1, another route covers"), one("ip route del 10.244.0.0/16"), two("ip route del default"),
    one("ip route add 10.244.2.0/24 dev eth0"), check(3, "node1 needs one route to 10.244.2.0/24"), one("ip route replace 10.244.2.0/24 via 192.168.10.2 dev eth0"), check(3, "node1 knows a way"),
    // The only route is a wrong one on node2.
    one("ip route del 10.244.2.0/24"), two("ip route add 10.244.1.0/24 dev eth0"), check(3, "node2 needs one route to 10.244.1.0/24"), two("ip route del 10.244.1.0/24"), one("ip route add 10.244.2.0/24 via 192.168.10.2"),
    // Address translation in place of a route back.
    one("nft add table ip nat"), check(3, "Something on node1"), one("nft delete table ip nat"),
    two("ip route add 10.244.1.0/24 via 192.168.10.1 metric 50 proto static"), check(3),
    // Goes on to step 4: none of these routes stays.
    sh("begin-4"), check(4, "node1 has no route to 10.244.2.0/24 now"), ["on node2 ip route show 10.244.1.0/24", /^$/],
    // One entry for every unknown address, and no neighbour: ARP works, and the hint says so.
    one("ip route add 10.244.2.0/24 via 10.244.0.2", "bridge fdb append 00:00:00:00:00:00 dev vxlan1 dst 192.168.10.2"), two("ip route add 10.244.1.0/24 via 10.244.0.1", "bridge fdb append 00:00:00:00:00:00 dev vxlan1 dst 192.168.10.1"),
    ping("web", "node1", "10.244.2.10"), check(4, "and the questions of ARP too"),
  ],
  "4 tunnel": [
    sh(...AT4), ["on node1 ip addr show dev vxlan1", /mtu 1450 [^]*link\/ether 02:00:00:00:00:01 [^]*inet 10\.244\.0\.1\/24/], check(4, "node1 has no route to 10.244.2.0/24 now"),
    // The way of step 3 is not the way of step 4, and gives no pass.
    one("ip route add 10.244.2.0/24 via 192.168.10.2"), two("ip route add 10.244.1.0/24 via 192.168.10.1"), ping("web", "node1", "10.244.2.10"), check(4, "node1 has a route to 10.244.2.0/24, but its next router is not the other end"),
    // As chapter 24 writes the route of a tunnel.
    one("ip route replace 10.244.2.0/24 dev vxlan1"), check(4, "node1 has a route to 10.244.2.0/24, but its next router is not the other end"),
    one("ip route replace 10.244.2.0/24 via 10.244.0.2"), check(4, "node2 has a route to 10.244.1.0/24, but its next router is not the other end"),
    two("ip route replace 10.244.1.0/24 via 10.244.0.1"), check(4, "node1 has no fixed entry"),
    // The table alone: ARP's question has nowhere to go.
    one("bridge fdb add 02:00:00:00:00:02 dev vxlan1 dst 192.168.10.2"), two("bridge fdb add 02:00:00:00:00:01 dev vxlan1 dst 192.168.10.1"),
    ping("web", "node1", "10.244.2.10", "0 received"), ["on node1 ip neigh show dev vxlan1", /10\.244\.0\.2 (INCOMPLETE|FAILED)/], check(4, "node1 has no fixed entry"),
    ["on node1 ip neigh add 10.244.0.2 lladdr 02:00:00:00:00:02 dev vxlan1", "File exists"],
    one("ip neigh replace 10.244.0.2 lladdr 02:00:00:00:00:01 dev vxlan1"), check(4, "has a wrong hardware address"),
    one("ip neigh replace 10.244.0.2 lladdr 02:00:00:00:00:02 dev vxlan1"), check(4, "node2 has no fixed entry"),
    two("ip neigh replace 10.244.0.1 lladdr 02:00:00:00:00:01 dev vxlan1"), check(4),
    ["on node2 timeout 20 tcpdump -n -c 2 udp", /IP 192\.168\.10\.[12]\.\d+ > 192\.168\.10\.[12]\.4789: VXLAN, flags \[I\] \(0x08\), vni 1\nIP 10\.244\.[12]\.10 > 10\.244\.[12]\.10: ICMP echo/],
    [`on node1 ${BIG}`, "From 10.244.1.1 icmp_seq=1 Frag needed and DF set (mtu = 1450)"],
    // The mend of lesson 24.3 and a tunnel with another name, which both do no harm here. Then the learner goes on: all of it is gone,
    // and nobody remembers 1450.
    one("ip -n web link set eth0 mtu 1450", "ip -n db link set eth0 mtu 1450", "ip link set br0 mtu 1450", "ip link add spare type vxlan id 9 dstport 4790 dev eth0"), check(4),
    sh("begin-5"), ["on node1 ip link show type vxlan", /^$/], sh("done-5"), check(5), [`on node1 ${BIG}`, OK],
  ],
  "4 wrong entries": [
    sh(...AT4), one("ip route add 10.244.2.0/24 via 10.244.0.2", "ip neigh replace 10.244.0.2 lladdr 02:00:00:00:00:02 dev vxlan1"), two("ip route add 10.244.1.0/24 via 10.244.0.1", "ip neigh replace 10.244.0.1 lladdr 02:00:00:00:00:01 dev vxlan1"),
    check(4, "does not know at which machine the hardware address 02:00:00:00:00:02 is"),
    // The other end of the tunnel in place of the machine; no address at all; the machine's own hardware address.
    one("bridge fdb add 02:00:00:00:00:02 dev vxlan1 dst 10.244.0.2"), check(4, "sends its frames to the wrong place"), ["on node1 bridge fdb add 02:00:00:00:00:02 dev vxlan1 dst 192.168.10.2", /./], check(4, "sends its frames to the wrong place"), one("bridge fdb del 02:00:00:00:00:02 dev vxlan1 dst 10.244.0.2"),
    ["on node1 bridge fdb add 02:00:00:00:00:02 dev vxlan1", /./], check(4, "node1 knows its neighbour now"),
    one("bridge fdb add 02:00:00:00:00:01 dev vxlan1 dst 192.168.10.2"), check(4, "node1 knows its neighbour now"), one("bridge fdb del 02:00:00:00:00:01 dev vxlan1 dst 192.168.10.2"),
    one("bridge fdb add 02:00:00:00:00:02 dev vxlan1 dst 192.168.10.2 port 8472"), check(4, "so no other port stands in the line"), one("bridge fdb del 02:00:00:00:00:02 dev vxlan1 dst 192.168.10.2 port 8472"),
    // One entry for every address that is not in the table.
    one("bridge fdb append 00:00:00:00:00:00 dev vxlan1 dst 192.168.10.2"), two("bridge fdb append 00:00:00:00:00:00 dev vxlan1 dst 192.168.10.1"), ping("web", "node1", "10.244.2.10"), check(4, "sends every frame that it does not know to one address"),
    // Other right ways to write the entry: replace, static, dynamic, with via.
    one("bridge fdb replace 02:00:00:00:00:02 dev vxlan1 dst 192.168.10.2 via eth0 static self"), check(4, "On node2, the tunnel sends every frame"), two("bridge fdb add 02:00:00:00:00:01 dev vxlan1 dst 192.168.10.1 dynamic"), check(4),
  ],
  "4 made again": [
    sh(...AT4), ...answer(4), check(4), one("ip route add 10.244.2.20 via 192.168.10.2"), check(4, "On node1, another route covers"), one("ip route del 10.244.2.20"),
    two("ip link set vxlan1 down"), check(4, "On node2, vxlan1 is not as the page made it"),
    // The way of 24.3 is not the way here.
    one("ip link del vxlan1", "ip link add vxlan1 type vxlan id 1 remote 192.168.10.2 dstport 4789 dev eth0", "ip link set vxlan1 up", "ip addr add 10.244.0.1/24 dev vxlan1"), check(4, "On node1, vxlan1 is not as the page made it"),
  ],
  "5 the files": [
    sh(...AT5), ["on node1 cat /etc/bird/bgp.conf", "local as 64512;\nneighbor THEIR-ADDRESS as 64512;\nipv4 { import all; export none; };"], ["on node1 bird", "syntax error"], check(5, "The file on node1 does not name the other machine yet"),
    one(`${SETTINGS}1/${FILE}`), check(5, "The file on node1 does not name"), one(`sed -i s/10.1/10.2/${FILE}`), two(`${SETTINGS}1/${FILE}`), check(5, "BIRD does not run on node1"),
    one("bird"), check(5, "BIRD does not run on node2"), two("bird"), check(5, "What does the last line of the file on node2"),
    ["on node1 birdc show protocols", /node2 +BGP +--- +up +\S+ +Established/],
  ],
  "5 the news": [
    sh(...AT5), one(`${SETTINGS}2/${FILE}`, "bird"), two(`${SETTINGS}1/${FILE}`, "bird"), check(5, "What does the last line of the file on node2"),
    two(`sed -i s/none/all/${FILE}`), check(5, "BIRD reads its file again only when you tell it to"),
    ["on node2 birdc configure", /Reconfigur/], two(`sed -i 's/import all/import none/'${FILE}`), ["on node2 birdc configure", /Reconfigur/], check(5, "What does the last line of the file on node1"),
    one(`sed -i s/none/all/${FILE}`), ["on node1 birdc configure", /Reconfigur/], check(5, "the last line of the file on node2 does not let BIRD take the news"), one(`sed -i 's/export all/export none/'${FILE}`), ["on node1 birdc configure", /Reconfigur/],
    two(`sed -i 's/import none/import all/'${FILE}`), ["on node2 birdc configure", /Reconfigur/], check(5, "What does the last line of the file on node1"),
    one(`sed -i s/none/all/${FILE}`), ["on node1 birdc configure", /Reconfigur/], check(5),
    ["on node1 ip route show 10.244.2.0/24", /^10\.244\.2\.0\/24 via 192\.168\.10\.2 dev eth0 proto bird metric 32 ?$/],
    ["on node2 timeout 20 tcpdump -n -c 4 icmp", /IP 10\.244\.1\.10 > 10\.244\.2\.10: ICMP echo request/], [`on node1 ${BIG}`, OK],
  ],
  "5 at once": [
    // Check comes right after the answer, before BIRD has settled.
    sh(...AT5), ...answer(5), check(5),
    // The ways of steps 3 and 4 beside BGP.
    one("ip route add 10.244.2.0/24 via 192.168.10.2"), check(5, "node1 has a route to the containers of node2 that somebody typed"), one("ip route del 10.244.2.0/24 via 192.168.10.2 proto boot"), check(5),
    two("ip link add vxlan1 type vxlan id 1 dstport 4789 dev eth0"), check(5, "node2 has a tunnel again"), two("ip link del vxlan1"), check(5),
    one("ip route add default via 192.168.10.2"), check(5, "node1 has a route to the containers of node2 that somebody typed"), one("ip route del default"),
    two("sed -i s/all/some/ /etc/bird/bgp.conf"), one("pkill bird"), ["sleep 1"], check(5, "BIRD cannot read the file on node2"),
  ],
  "5 typed only": [
    // The routes of step 3 reach everything, and are refused. So is BGP that runs with an old file.
    sh(...AT5), one("ip route add 10.244.2.0/24 via 192.168.10.2"), two("ip route add 10.244.1.0/24 via 192.168.10.1"), ping("web", "node1", "10.244.2.10"), check(5, "that somebody typed"),
    one("ip route del 10.244.2.0/24"), two("ip route del 10.244.1.0/24"),
    // node1 started with an address that nobody has, and its file is right now.
    one(`${SETTINGS}9/${FILE}`, "bird", `sed -i s/10.9/10.2/${FILE}`, `sed -i s/none/all/${FILE}`), answer(5)[1], check(5, "But there is no session"),
    ["on node1 birdc configure", /Reconfigur/], ["sleep 5"], check(5),
  ],
  // Each step begins the same after the learner's work and after a reload.
  "both ways": [
    ...[3, 4, 5].flatMap(n => {
      const start = steps[n - 1].start;
      // The page's answer in place of done-N, which is the last but one.
      return [[["lab-up two-machines", ...start.slice(0, -2)].join(" "), "LAB-UP two-machines"], ...answer(n - 1 === 2 ? 1 : n - 1), sh(start.at(-1)), state("learner"), [`lab-up two-machines ${start.join(" ")}`, "LAB-UP two-machines"], state("reload"), ["diff /tmp/learner /tmp/reload && wc -l < /tmp/reload", /^\d\d+$/]];
    }),
  ],
};
