// The commands of chapter 1, by lesson: [command, what its output must contain or match, stop with Ctrl+C after this many ms].
// "ex" sections are the examples; "fix" sections prove a fix step's checks with right and wrong answers.
const no = s => new RegExp(`^(?![\\s\\S]*${s})`);                     // the output does not contain s
const chk = (names, marks) => [`lab-check ${names.join(" ")}`,          // marks: p or f for each check
  names.map((n, i) => `${n}=${marks[i] === "p" ? "pass" : "fail"}`).join(" ")];
const up = (lab, fault) => [`lab-up ${lab} ${fault || ""}`, "LAB-UP " + lab];
// Rebuild the fix step's network, run one answer, and compare the checks.
const tries = (lab, fault, names, list) => list.flatMap(([marks, ...cmds]) =>
  [up(lab, fault), ...cmds.map(c => [c]), chk(names, marks)]);

const c11 = ["printer-has-address", "printer-address-has-no-24", "laptop-address-unchanged"];
const c12 = ["laptop-reaches-printer", "laptop-reaches-camera", "camera-has-address", "camera-address-has-no-24", "laptop-address-unchanged", "printer-address-unchanged"];
const c13 = ["server-reaches-itself", "server-loopback-on", "laptop-reaches-server"];
const c14 = ["laptop-reaches-printer", "printer-eth0-on", "laptop-eth0-on", "laptop-address-unchanged", "printer-address-unchanged"];
const task = ["studio-has-address", "office-has-address", "studio-eth0-on", "office-eth0-on", "studio-reaches-office", "office-reaches-studio", "studio-address-has-no-24", "office-address-has-no-24", "studio-has-the-office-address"];
const reply = /1 packets transmitted, 1 received, 0% packet loss/, none = /1 packets transmitted, 0 received/;

export const sections = {
  "1.1-ex": [
    up("first-addresses"), chk(["pc-a-has-two-addresses"], "p"),
    ["on pc-a ip addr", /1: lo: [\s\S]*inet 127\.0\.0\.1\/8[\s\S]*2: eth0@if\d+: <BROADCAST,MULTICAST,UP,LOWER_UP>[\s\S]*inet 10\.0\.1\.10\/24/],
    ["on pc-a ip addr", no("10\\.0\\.1\\.20")],
    ["on pc-b ip addr", /inet 127\.0\.0\.1\/8[\s\S]*inet 10\.0\.1\.20\/24/],
    ["on pc-a ip addr show dev eth0", no("lo:")],
    ["on pc-a 'man ip-address | head -20'", "ip-address - protocol address management"],
    ["on pc-a 'man ip-address | grep -n -A3 \"ip address add\"'", "ip address add - add new protocol address"],
  ],
  "1.1-fix": [
    up("first-no-address", "printer-no-address"), chk(c11, "ffp"), ["on printer ip addr", no("inet 10\\.")],
    ["on printer ip addr add 10.0.2.20/24", "Not enough information"], ["on printer ip addr add 10.0.2.20/24 dev eht0", "Cannot find device"],
    ["on printer ip addr add 10.0.2.20/24 dev eth0", /^$/], ["on printer ip addr show dev eth0", "inet 10.0.2.20/24 scope global eth0"], chk(c11, "pfp"), chk(["laptop-reaches-printer"], "p"),
    ["on printer ip addr add 10.0.2.20/24 dev eth0", "RTNETLINK answers: File exists"],
  ],
  "1.1-fix-tries": tries("first-no-address", "printer-no-address", c11, [
    ["pfp", "on printer ip address add 10.0.2.20/24 dev eth0"],
    ["pfp", "on printer ip addr replace 10.0.2.20/255.255.255.0 dev eth0"],
    ["ppp", "on printer ip addr add 10.0.2.20 dev eth0", "on printer ip addr add 10.0.2.20/24 dev eth0"],
    ["fpp", "on printer ip addr add 10.0.2.20 dev eth0"],
    ["fff", "on laptop ip addr add 10.0.2.20/24 dev eth0"],
    ["ffp", "on printer ip addr add 10.0.2.20/24 dev lo"],
    ["ffp", "on printer ip addr add 10.0.2.2/24 dev eth0"],
    ["ffp", "on printer ip addr", "on laptop ip addr"],
  ]),
  "1.2-ex": [
    up("first-ping"),
    ["on pc-a ping -c 3 10.0.1.20", /^PING 10\.0\.1\.20 \(10\.0\.1\.20\) 56\(84\) bytes of data\.\n(64 bytes from 10\.0\.1\.20: icmp_seq=\d ttl=64 time=[\d.]+ ms\n){3}\n--- 10\.0\.1\.20 ping statistics ---\n3 packets transmitted, 3 received, 0% packet loss, time \d+ms\nrtt min\/avg\/max\/mdev = /],
    ["on pc-a ping -c 3 10.0.1.20", "3 received"],
    ["on pc-a ping -c 1 10.0.1.99", /From 10\.0\.1\.10 icmp_seq=1 Destination Host Unreachable\n\n--- 10\.0\.1\.99 ping statistics ---\n1 packets transmitted, 0 received, \+1 errors, 100% packet loss/],
    ["on pc-a ping 10.0.1.20", "packets transmitted", 4500],
    ["on pc-a 'man ping | grep -n -A3 -e \"^       -c count\"'", "Stop after sending count"],
    ["on pc-a 'man ping | grep -n -A2 -e \"^       -i interval\"'", "Wait interval seconds"],
    chk(["three-replies-from-pc-b", "no-reply-from-an-unused-address"], "pp"),
  ],
  "1.2-fix": [
    up("first-wrong-address", "camera-wrong-address"), chk(c12, "pfffpp"),
    ["on laptop ping -c 1 10.0.3.20", reply], ["on laptop ping -c 1 10.0.3.30", /From 10\.0\.3\.10 icmp_seq=1 Destination Host Unreachable/], ["on camera ip addr", "inet 10.0.3.3/24"],
    ["on camera ip addr add 10.0.3.30/24 dev eth0", /^$/], ["on laptop ping -c 1 10.0.3.30", reply], ["on camera ip addr show dev eth0", /10\.0\.3\.3\/24 scope global eth0[\s\S]*10\.0\.3\.30\/24 scope global secondary eth0/], chk(c12, "pppfpp"),
    ["on camera ip addr del 10.0.3.3/24 dev eth0", /^$/], ["on camera ip addr show dev eth0", "10.0.3.30/24"], chk(c12, "pppfpp"),
  ],
  "1.2-fix-tries": tries("first-wrong-address", "camera-wrong-address", c12, [
    ["pppfpp", "on camera ip addr del 10.0.3.3/24 dev eth0", "on camera ip addr add 10.0.3.30/24 dev eth0"],
    ["pppppp", "on camera ip addr add 10.0.3.30 dev eth0"],
    ["pfpppp", "on camera ip addr del 10.0.3.3/24 dev eth0", "on camera ip addr add 10.0.3.30 dev eth0"],
    ["ppffpf", "on printer ip addr add 10.0.3.30/24 dev eth0"],
    ["pfffpp", "on camera ip addr del 10.0.3.3/24 dev eth0"],
    ["pfffpp", "on laptop ping -c 1 10.0.3.3"],
  ]),
  "1.3-ex": [
    up("first-loopback", "cable-out"),
    ["on pc-a ping -c 3 127.0.0.1", /(64 bytes from 127\.0\.0\.1: icmp_seq=\d ttl=64 time=[\d.]+ ms\n){3}[\s\S]*3 packets transmitted, 3 received/],
    ["on pc-a ping -c 1 10.0.1.10", reply], ["on pc-a ping -c 1 10.0.1.20", /From 10\.0\.1\.10 icmp_seq=1 Destination Host Unreachable/],
    ["on pc-b ping -c 1 127.0.0.1", reply], ["on pc-a ping -c 1 localhost", reply],
    chk(["pc-a-reaches-itself", "pc-a-cannot-reach-pc-b"], "pp"),
  ],
  "1.3-fix": [
    up("first-loopback-off", "server-loopback-off"), chk(c13, "ffp"),
    ["on server ping -c 1 127.0.0.1", none], ["t=$(date +%s); on server ping -c 1 127.0.0.1 >/dev/null; echo waited $(( $(date +%s) - t )) s", /waited 1\d s/], ["on laptop ping -c 1 10.0.4.20", reply], ["on server ip addr", /1: lo: <LOOPBACK> .* state DOWN [\s\S]*inet 127\.0\.0\.1\/8/],
    ["on server ip link set lo up", /^$/], ["on server ping -c 1 127.0.0.1", reply], ["on server ip addr show dev lo", /<LOOPBACK,UP,LOWER_UP> .* state UNKNOWN/], chk(c13, "ppp"),
  ],
  "1.3-fix-tries": tries("first-loopback-off", "server-loopback-off", c13, [
    ["ppp", "on server ip link set dev lo up"],
    ["ppp", "on server ip link set up lo"],
    ["ffp", "on server ip link set eth0 up", "on laptop ip link set lo up"],
    ["fff", "on server ip link set eth0 down"],
    ["ppf", "on server ip link set lo up", "on server ip link set eth0 down"],
  ]),
  "1.4-ex": [
    up("first-link-down", "cable-out"),
    ["on pc-a ip addr", /2: eth0@if\d+: <NO-CARRIER,BROADCAST,MULTICAST,UP> .* state LOWERLAYERDOWN [\s\S]*inet 10\.0\.1\.10\/24/],
    ["on pc-a ip link", /<NO-CARRIER,BROADCAST,MULTICAST,UP>/], ["on pc-a ip link", no("inet")], ["on pc-b ip link", /eth0@if\d+: <BROADCAST,MULTICAST,UP,LOWER_UP>/],
    ["on pc-a ip link set eth0 up"], ["on pc-a ip link show dev eth0", "NO-CARRIER"],
    chk(["pc-a-keeps-its-address", "pc-a-has-no-carrier"], "pp"),
    ["on pc-a 'man ip-link | grep -n -A2 -e \"^       up and down\\|^       ip link set\\|^   ip link set\"'"],
  ],
  "1.4-fix": [
    up("first-link-off", "printer-eth0-off"), chk(c14, "ffppp"),
    ["on laptop ping -c 1 10.0.5.20", /From 10\.0\.5\.10 icmp_seq=1 Destination Host Unreachable/], ["on laptop ip link", /eth0@if\d+: <BROADCAST,MULTICAST,UP,LOWER_UP>/], ["on printer ip link", /eth0@if\d+: <BROADCAST,MULTICAST> .* state DOWN/],
    ["on printer ip addr show dev eth0", "inet 10.0.5.20/24"], ["on printer ping -c 1 10.0.5.10", "ping: connect: Network is unreachable"],
    ["on printer ip link set eth0 up", /^$/], ["on laptop ping -c 1 10.0.5.20", reply], ["on printer ip link", /eth0@if\d+: <BROADCAST,MULTICAST,UP,LOWER_UP> .* state UP/], chk(c14, "ppppp"),
  ],
  "1.4-fix-tries": tries("first-link-off", "printer-eth0-off", c14, [
    ["ppppp", "on printer ip link set dev eth0 up"],
    ["ppppp", "on printer ip link set up eth0"],
    ["ffppp", "on laptop ip link set eth0 up", "on printer ip link set lo up"],
    ["fffpp", "on laptop ip link set eth0 down"],
    ["fpfpp", "on printer ip link set eth0 up", "on laptop ip link set eth0 down"],
  ]),
  "task": [
    up("first-task", "not-set-up"), chk(task, "ffpffffff"),
    ["on studio ping -c 1 192.168.7.20", "ping: connect: Network is unreachable"], ["on office ip addr", /eth0@if\d+: <BROADCAST,MULTICAST> .* state DOWN/],
    ["on studio ip addr add 192.168.7.10/24 dev eth0", /^$/], ["on office ip addr add 192.168.7.20/24 dev eth0", /^$/], chk(task, "pppffffff"),
    ["on office ping -c 1 192.168.7.10", "ping: connect: Network is unreachable"], ["on studio ping -c 1 192.168.7.20", "Destination Host Unreachable"],
    ["on office ip link set eth0 up", /^$/], ["on studio ping -c 1 192.168.7.20", reply], ["on office ping -c 1 192.168.7.10", reply], chk(task, "ppppppfff"),
    ["free -m"],
  ],
  "task-tries": tries("first-task", "not-set-up", task, [
    ["ppppppfff", "on office ip link set eth0 up", "on office ip addr add 192.168.7.20/24 dev eth0", "on studio ip addr add 192.168.7.10/24 dev eth0"],
    ["ppppppfff", "on office ip address add 192.168.7.20/24 dev eth0", "on office ip link set dev eth0 up", "on studio ip address add 192.168.7.10/24 dev eth0"],
    ["ffppfffff", "on office ip link set eth0 up"],
    ["ffppppffp", "on office ip link set eth0 up", "on office ip addr add 192.168.7.10/24 dev eth0", "on studio ip addr add 192.168.7.20/24 dev eth0"],
    ["ffppffppf", "on office ip link set eth0 up", "on office ip addr add 192.168.7.20 dev eth0", "on studio ip addr add 192.168.7.10 dev eth0"],
  ]),
};
