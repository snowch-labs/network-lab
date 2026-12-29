// The practice page of Part 4 (docs/practice/find-the-fault-routing.md): every fault in the guest, for first-network.mjs --steps. The
// network is built once (before), and every section starts from there. What a section proves: practice.mjs.
import data from "../../../site/practice/find-the-fault-routing/practice-faults.mjs";
import { sectionsOf } from "./practice.mjs";
const NET = "Destination Net Unreachable", OK = "1 received, 0% packet loss", CONFIGURE = "birdc configure", routers = ["r1", "r2", "r3", "r4"];
const trace = (from, to, ...ways) => [from, `traceroute -n -q 1 -w 1 ${to}`, new RegExp(ways.map(way => way.replaceAll(".", "\\.") + " [^]*").join(""))];
const none = /^BIRD 2[^\n]*ready\.\s*$/;
const file = (host, name, edit) => [[host, `sed -i ${edit} /etc/bird/${name}.conf`], [host, CONFIGURE]];
const usually = {"fast-line-has-neighbours": true, "r2-r3-session": true, "r2-tells-r3-its-own": true, "r2-tells-r3-as-planned": true, "r2-numbers-are-equal": false, "r2-watches-r4": true, "hold-time-is-shorter": false,
  ...Object.fromEntries(routers.flatMap(router => [[`${router}-files`, true], [`${router}-runs-bird`, true]]))};
const SLOW = ["pc-to-server", "server-to-pc", "pc-to-user", "user-to-pc"];
const bad = key => data.faults.find(fault => fault.key === key).bad;
const slip = (key, words) => { const all = [...data.faults.find(fault => fault.key === key).slips, ...data.slips], at = all.findIndex(([, text]) => text.includes(words)); if (at < 0) throw new Error(`${key}: no hint says ${words}`); return at; };
const unread = (key, router) => slip(key, `BIRD on ${router} goes on`);

export const cases = {
  "line-off": {
    // While the line is off, BFD has nobody to watch.
    came: {"r2-watches-r4": false},
    shows: [trace("pc", "10.7.4.10", "10.7.12.2", "10.7.23.3", "10.7.34.4"), ["r2", "birdc show protocols", /r4 +BGP +--- +start.*Error: Neighbor lost/], ["r2", "ip link", /eth3@if\d+: <BROADCAST,MULTICAST> /]],
    wrong: [{run: [["r2", "ip link set eth2 down"]], hints: {"r2-r3-session": false, "r2-watches-r4": false}, fails: ["pc-reaches-server", "pc-reaches-user", ...SLOW, "r2-link", "r2-session", "r3-session", "r4-session"]}],
    other: [["r4", "birdc show protocols"], ["r2", "ip link set dev eth3 up"], ["r2", "ip link show dev eth3"]],
  },
  "times-differ": {
    came: {"fast-line-has-neighbours": false},
    shows: [trace("pc", "10.7.4.10", "10.7.1.1", "10.7.21.2", "10.7.24.4"), ["r1", "birdc show ospf neighbors", /^(?![^]*eth1)[^]*2\.2\.2\.2[^\n]*eth2/], ["r1", "ping -c 1 10.7.12.2", OK], ["r1", "cat /etc/bird/ospf.conf", /eth1.*hello 2;/]],
    wrong: [{run: [["r1", "sed -i 2s/2/1/ /etc/bird/ospf.conf"]], hints: {"r1-files": false, "fast-line-has-neighbours": false}, fails: [...bad("times-differ"), "r1-ready"], slip: unread("times-differ", "r1")},
      {run: file("r2", "ospf", "'s/hello 1/hello 2/'"), fails: ["r1-neighbour", "r2-neighbour"], slip: slip("times-differ", "are neighbours on the fast line again")}],
    other: [["r1", "sed -i 's/hello 2/hello 1/' /etc/bird/ospf.conf"], ["r1", "pkill bird"], ["r1", "sleep 1"], ["r1", "bird"]],
  },
  "left-out": {
    shows: [["r1", "ip route", /10\.7\.4\.0\/24 via 10\.7\.12\.2 dev eth1 proto bird/], ["server", "ping -c 1 10.7.1.10", new RegExp(`From 10\\.7\\.4\\.1 icmp_seq=1 ${NET}`)], ["r2", "ip route", /^(?![^]*10\.7\.1\.0\/24)/], ["r2", "birdc show ospf state", /^(?![^]*stubnet 10\.7\.1\.0)[^]*router 1\.1\.1\.1/], ["r1", "cat /etc/bird/ospf.conf", "eth3"]],
    // Typed routes bring the replies back, and not the news.
    wrong: [{run: [["r2", "ip route add 10.7.1.0/24 via 10.7.12.1"]], fails: [...bad("left-out"), "r2-kernel"]}],
    other: [["r1", "echo 'interface \"eth0\" { stub; };' >> /etc/bird/ospf.conf"], ["r1", "sed -i 1d /etc/bird/ospf.conf"], ["r1", CONFIGURE]],
  },
  "wrong-number": {
    came: {"r2-r3-session": false},
    shows: [trace("user", "10.7.1.10", "10.7.3.1", "10.7.34.4", "10.7.24.2"), ["r3", "birdc show protocols", /r2 +BGP +--- +start.*(Bad peer AS|Socket:|Active|Idle|Connect)/], ["r3", "cat /etc/bird/r2.conf", "as 65100"]],
    wrong: [{run: file("r2", "r3", "s/65010/65100/"), hints: {"r2-r3-session": true}, fails: ["r2-session", "r3-session"], slip: slip("wrong-number", "have a session again")}],
    other: [["r3", "sed -i s/65100/65010/ /etc/bird/r2.conf"], ["r3", "pkill bird"], ["r3", "sleep 1"], ["r3", "bird"]],
  },
  "r4-silent": {
    came: {"r4-runs-bird": false, "r2-watches-r4": true},
    shows: [["pc", "ping -c 1 10.7.3.10", OK], ["pc", "ping -c 1 10.7.4.10", new RegExp(`From 10\\.7\\.1\\.1 icmp_seq=1 ${NET}`)], ["r2", "birdc show protocols", /r4 +BGP +--- +start/], ["r4", "pgrep -a bird", /^$/]],
    wrong: [{run: [["r4", "ip route add 10.7.1.0/24 via 10.7.24.2"], ["r4", "ip route add 10.7.3.0/24 via 10.7.34.3"], ["r2", "ip route add 10.7.4.0/24 via 10.7.24.4"], ["r1", "ip route add 10.7.4.0/24 via 10.7.12.2"]], hints: {"r4-runs-bird": false},
      fails: ["user-reaches-server", "user-to-server", "pc-to-user", "r4-session", "r3-session", "r2-session", "r1-kernel", "r2-kernel", "r4-kernel"], slip: slip("r4-silent", "The pc gets a reply again")}],
    other: [["r4", "bird -p"], ["r4", "bird"], ["r4", CONFIGURE]],
  },
  "says-nothing": {
    came: {"r2-tells-r3-its-own": false, "r2-tells-r3-as-planned": false},
    shows: [["r2", "birdc show protocols r3", "Established"], ["r3", "birdc show route protocol r2", none], ["r2", "birdc show route export r3", none], ["r2", "cat -n /etc/bird/r3.conf", "10.7.11.0/24"]],
    wrong: [{run: file("r2", "r3", "10s/reject/accept/"), hints: {"r2-tells-r3-as-planned": false}, fails: ["user-to-server", "r2-announced"], slip: slip("says-nothing", "lets the firm’s network out to r3 now")},
      {run: [["r3", "ip route add 10.7.1.0/24 via 10.7.23.2"]], hints: {"r2-tells-r3-its-own": false, "r2-tells-r3-as-planned": false}, fails: ["r2-announced", "r3-kernel"], slip: slip("says-nothing", "has a typed route for that")},
      {run: [["r3", "ip route add 10.7.1.0/24 via 10.7.23.2"], ...file("r2", "r3", "s/10.7.11.0/10.7.1.0/")], fails: ["r3-kernel"], slip: slip("says-nothing", "still has a typed route")}],
    other: [["r2", "sed -i 9s/11/1/ /etc/bird/r3.conf"], ["r2", "echo '# if net = 10.7.4.0/24 then accept;' >> /etc/bird/r3.conf"], ["r2", CONFIGURE]],
  },
  "leak": {
    came: {"r2-tells-r3-as-planned": false},
    shows: [trace("user", "10.7.4.10", "10.7.3.1", "10.7.23.2", "10.7.24.4"), ["r2", "birdc show route export r3", /10\.7\.4\.0\/24/], ["r2", "cat -n /etc/bird/r3.conf", /10\s+if net = 10\.7\.4\.0\/24 then accept;/]],
    // A sed without a number changes both rules. A comment is no rule. A lower number on r3 hides the leak.
    wrong: [{run: file("r2", "r3", "'/10.7.[14].0.24 then/s/accept/reject/'"), hints: {"r2-tells-r3-its-own": false, "r2-tells-r3-as-planned": false}, fails: ["user-to-pc", "r2-announced", "r2-accepted"], slip: slip("leak", "own network out any more")},
      {run: file("r3", "r2", "s/200/50/"), hints: {"r2-tells-r3-as-planned": false}, fails: ["user-to-pc", "r2-announced", "r3-chosen"], slip: slip("leak", "still lets more out")}],
    other: [["r2", "sed -i 10d /etc/bird/r3.conf"], ["r2", CONFIGURE]],
  },
  "open-door": {
    shows: [trace("pc", "10.7.4.10", "10.7.12.2", "10.7.23.3"), trace("pc", "10.7.3.10", "10.7.12.2", "10.7.24.4"), ["r2", "ip route", /10\.7\.4\.0\/25 via 10\.7\.23\.3/], ["r2", "cat -n /etc/bird/r3.conf", "net ~ 10.7.4.0/24"]],
    // Take nothing of it, or let r3 keep quiet: the door stays wrong.
    wrong: [{run: file("r2", "r3", "6s/accept/reject/"), fails: ["r2-accepted"], slip: slip("open-door", "take the cheap line again")},
      {run: file("r3", "bird", "/blackhole/d"), fails: ["r2-accepted"], slip: slip("open-door", "take the cheap line again")},
      {run: file("r2", "r4", "s/200/400/"), fails: bad("open-door")}],
    other: [["r2", "sed -i '5i if net = 10.7.4.0/25 then reject; if net ~ [10.7.4.0/24{25,32}] then reject;' /etc/bird/r3.conf"], ["r2", CONFIGURE]],
  },
  "wrong-favourite": {
    shows: [trace("pc", "10.7.4.10", "10.7.12.2", "10.7.23.3"), trace("pc", "10.7.3.10", "10.7.12.2", "10.7.23.3"), ["r2", "birdc show route for 10.7.4.10 all", /\[r3 [^\n]*\*[^]*local_pref: 300[^]*\[r4 [^]*local_pref: 200/]],
    wrong: [{run: file("r2", "r3", "s/300/200/"), hints: {"r2-numbers-are-equal": true}, fails: ["pc-to-user", "r2-chosen"], slip: slip("wrong-favourite", "the same local preference")}],
    other: [["r2", "sed -i s/200/400/ /etc/bird/r4.conf"], ["r2", CONFIGURE]],
  },
  "low-cost": {
    shows: [trace("pc", "10.7.4.10", "10.7.1.1", "10.7.12.2", "10.7.24.4"), trace("server", "10.7.1.10", "10.7.24.2", "10.7.21.1"), ["r2", "cat /etc/bird/ospf.conf", /eth1.*cost 5;/]],
    wrong: [{run: file("r2", "ospf", "'s/cost 5;/cost 50;/'"), fails: ["r2-chosen"], slip: slip("low-cost", "take the fast line again")},
      {run: file("r1", "ospf", "s/100/1000/"), fails: [...bad("low-cost"), "r1-chosen"]},
      {run: [["r2", "ip link set eth1 down"], ...file("r2", "ospf", "s/5/100/")], hints: {}, fails: ["r1-neighbour", "r2-neighbour", "r2-link", "r2-chosen"]}],
    other: [["r2", "sed -i 2s/5/100/ /etc/bird/ospf.conf"], ["r2", "pkill bird"], ["r2", "sleep 1"], ["r2", "bird"]],
  },
  "typed-route": {
    shows: [trace("pc", "10.7.4.10", "10.7.12.2", "10.7.23.3"), ["r2", "birdc show route for 10.7.4.10", /\[r4 [^\n]*\*/], ["r2", "ip route", /10\.7\.4\.0\/24 via 10\.7\.23\.3 dev eth2 *\n/]],
    wrong: [{run: [["r2", "ip route replace 10.7.4.0/24 via 10.7.24.4"]], fails: ["r2-kernel"], slip: slip("typed-route", "still a typed one")}],
    other: [["r2", "ip route del 10.7.4.0/24"]],
  },
  "one-sided": {
    shows: [["r2", "birdc show bfd sessions", /10\.7\.24\.4 +eth3 +Down/], ["r4", "birdc show bfd sessions", /^(?![^]*10\.7\.24\.2)/], ["r4", "cat /etc/bird/r2.conf", "bfd off;"]],
    wrong: [{run: file("r2", "r4", "'s/time 9/time 3/'"), hints: {"hold-time-is-shorter": true}, fails: ["r4-ready", "r2-ready"], slip: slip("one-sided", "does not allow less than 3")},
      {run: file("r2", "r4", "s/on/off/"), hints: {"r2-watches-r4": false}, fails: ["r4-ready", "r2-ready"], slip: slip("one-sided", "it was right")}],
    other: [["r4", "sed -i /off/d /etc/bird/r2.conf"], ["r4", "echo 'bfd on;' >> /etc/bird/r2.conf"], ["r4", CONFIGURE]],
  },
};
const {look, sections: faults} = sectionsOf(data, usually, cases);

export const before = [["LAB_TIMEOUT_SCALE=2 lab-up practice-routing", "LAB-UP practice-routing"], ...look()];
export const sections = {
  ...faults,
  // Another fault after the learner has changed much: every host goes back to the plan.
  "back to the plan": [
    [["pc", "ip addr add 10.7.1.99/24 dev eth0; ip route add 10.7.9.0/24 via 10.7.1.30"], ["r1", "nft add table ip mine; pkill bird; echo wrong >> /etc/bird/ospf.conf"], ["r2", "ip link set eth0 down; sysctl -w net.ipv4.ip_forward=0; ip route add 10.7.4.0/24 via 10.7.23.3"],
      ["r3", "ip addr flush dev eth1; rm /etc/bird/r4.conf"], ["r4", "pkill bird"], ["server", "ip route del default"]].map(([host, command]) => [`on ${host} "${command}"`]),
    [["sh /root/scn/practice-routing/faults/as-planned.apply.sh", "applied"]], look(),
  ].flat(),
  "rebuild": [["LAB_TIMEOUT_SCALE=2 lab-up practice-routing low-cost", "LAB-UP practice-routing low-cost"], ...look(bad("low-cost"))],
};
