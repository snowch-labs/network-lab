// The commands that chapter 2 (docs/chapters/ethernet-arp.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// A "-hint" step below is a state that a lesson's hint speaks of. "example" steps run the commands of
// the example and of Try it on every host of the network to fix: afterwards the checks must still fail.
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const all = (names, result = true) => Object.fromEntries(names.map(n => [n, result]));
// Every command on every host, with its output cut to nothing: only what it does counts.
const everywhere = (hosts, commands) => hosts.map(h => [`${commands.map(c => `on ${h} 'timeout -s INT 5 ${c}' >/dev/null 2>&1`).join("; ")}; echo tried`, "tried"]);
const MAC = "([0-9a-f]{2}:){5}[0-9a-f]{2}", T = "[\\d:.]+";
const cap = n => new RegExp(`${n} packets? captured`);

const F1 = ["printer-old-address-gone", "printer-keeps-right-address", "laptop-address-unchanged", "laptop-reaches-printer"];
const F2 = ["scanner-eth0-off", "laptop-eth0-on", "printer-eth0-on", "camera-eth0-on"];
const F3 = ["laptop-reaches-printer", "laptop-address-unchanged", "printer-address-unchanged"];
const F4 = ["laptop-reaches-printer", "laptop-address-unchanged", "printer-address-unchanged", "camera-address-unchanged"];
const F5 = ["scanner-not-the-printer", "scanner-has-address", "laptop-reaches-printer", "laptop-reaches-scanner", "laptop-address-unchanged", "printer-address-unchanged", "camera-address-unchanged"];
const FT = ["has-arp-request", "has-arp-reply", "has-echo-request", "has-echo-reply"];

export const sections = {
  "2.1": [
    up("first-loopback"),
    ["on pc-a ping -q -c 3 10.0.1.20", /^PING 10\.0\.1\.20 \(10\.0\.1\.20\) 56\(84\) bytes of data\.\n\n--- 10\.0\.1\.20 ping statistics ---\n3 packets transmitted, 3 received, 0% packet loss, time \d+ms\nrtt [^\n]*$/],
    ["on pc-a ping -w 3 10.0.1.20", /packets transmitted/],
    up("frames-old-address", "printer-keeps-old-address"),
    ["on printer ip addr show dev eth0", /inet 10\.0\.6\.20\/24[^]*inet 10\.0\.6\.77\/24 scope global secondary eth0/],
    checks({...all(F1), "printer-old-address-gone": false}),
    ...everywhere(["laptop", "printer"], ["ping -q -c 3 10.0.6.20", "ping -w 3 10.0.6.20", "ip addr"]),
    checks({...all(F1), "printer-old-address-gone": false}),
    ["on printer ip addr remove 10.0.6.77/24 dev eth0", 'Command "remove" is unknown'],
    ["on printer ip addr del 10.0.6.77/24", 'Not enough information: "dev" argument is required.'],
    ["on laptop ip addr del 10.0.6.77/24 dev eth0", "Cannot assign requested address"],
    ["on printer ip addr del 10.0.6.77/24 dev eth0"], checks(all(F1)),
  ],
  "2.1-more": [
    up("frames-old-address", "printer-keeps-old-address"),
    ["on printer ip address delete 10.0.6.77/24 dev eth0"], checks(all(F1)),
    ["on printer ip addr add 10.0.6.77/24 dev eth0"],
    ["on printer ip addr del 10.0.6.77 dev eth0", "Warning: Executing wildcard deletion"], checks(all(F1)),
    ["on printer ip addr add 10.0.6.77/24 dev eth0"],
    ["on printer ip addr del 10.0.6.20/24 dev eth0"], checks({...all(F1), "printer-old-address-gone": false, "printer-keeps-right-address": false, "laptop-reaches-printer": false}),
    ["on printer ip addr flush dev eth0"], checks({...all(F1), "printer-keeps-right-address": false, "laptop-reaches-printer": false}),
    ["on printer ip addr add 10.0.6.20/24 dev eth0"], checks(all(F1)),
  ],
  "2.2": [
    up("first-loopback", "pc-a-pings"),
    ["on pc-a tcpdump -e -n -c 2 icmp", new RegExp(`${T} ${MAC} > ${MAC}, ethertype IPv4 \\(0x0800\\), length 98: 10\\.0\\.1\\.10 > 10\\.0\\.1\\.20: ICMP echo request, id \\d+, seq 1, length 64\\n${T} ${MAC} > ${MAC}, ethertype IPv4 \\(0x0800\\), length 98: 10\\.0\\.1\\.20 > 10\\.0\\.1\\.10: ICMP echo reply`)],
    ["on pc-a tcpdump -n -c 2 icmp", new RegExp(`\\n${T} IP 10\\.0\\.1\\.10 > 10\\.0\\.1\\.20: ICMP echo request`)],
    ["on pc-a ip link", /link\/ether/], ["on pc-b ip link", /link\/ether/],
  ],
  "2.2-fix": [
    up("frames-unknown-sender", "scanner-hides"),
    ["on laptop tcpdump -e -n -c 2 icmp", new RegExp(`(${T} ${MAC} > ${MAC}, ethertype IPv4 \\(0x0800\\), length 98: 10\\.0\\.7\\.99 > 10\\.0\\.7\\.10: ICMP echo request[^\\n]*\\n){2}2 packets captured`)],
    ...["printer", "camera", "scanner"].map(h => [`on ${h} ip link show dev eth0`, /link\/ether/]),
    ["on scanner ip addr", /^(?![^]*10\.0\.7\.99)/],
    checks({...all(F2), "scanner-eth0-off": false}),
    ...everywhere(["laptop", "printer", "camera", "scanner"], ["tcpdump -e -n -c 2 icmp", "tcpdump -n -c 2 icmp", "ip link"]),
    checks({...all(F2), "scanner-eth0-off": false}),
    ["on camera ip link set eth0 down"], checks({...all(F2), "scanner-eth0-off": false, "camera-eth0-on": false}),
    ["on camera ip link set eth0 up"], ["on scanner ip link set eth0 down"], checks(all(F2)),
    ["on laptop timeout -s INT 5 tcpdump -e -n icmp", cap(0)],
  ],
  "2.3": [
    up("first-loopback", "pc-a-pings"),
    ["on pc-b tcpdump -e -n -c 1 arp", new RegExp(`${T} ${MAC} > ff:ff:ff:ff:ff:ff, ethertype ARP \\(0x0806\\), length 42: Request who-has 10\\.0\\.1\\.20 tell 10\\.0\\.1\\.10, length 28\\n1 packet captured`)],
    ["on pc-b tcpdump -e -n -c 2 arp", new RegExp(`${MAC} > (?!ff)${MAC}, ethertype ARP \\(0x0806\\), length 42: Reply 10\\.0\\.1\\.20 is-at ${MAC}, length 28\\n2 packets captured`)],
    ["on pc-a ip neigh", new RegExp(`^10\\.0\\.1\\.20 dev eth0 lladdr ${MAC} REACHABLE`)],
    ["on pc-b ip neigh", new RegExp(`^10\\.0\\.1\\.10 dev eth0 lladdr ${MAC} (STALE|DELAY)`)],
    ["on pc-a ping -c 1 10.0.1.99", "Destination Host Unreachable"],
  ],
  "2.3-fix": [
    up("frames-old-card", "laptop-old-entry"),
    ["on laptop ping -c 1 10.0.8.20", "1 packets transmitted, 0 received, 100% packet loss"],
    ["on laptop ip neigh", "10.0.8.20 dev eth0 lladdr 02:00:00:00:00:77 PERMANENT"],
    ["on printer ip link show dev eth0", /link\/ether/],
    checks({...all(F3), "laptop-reaches-printer": false, "laptop-old-entry-there": true}),
    ...everywhere(["laptop", "printer"], ["tcpdump -e -n -c 1 arp", "tcpdump -e -n -c 2 arp", "ip neigh", "ping -c 1 10.0.8.99"]),
    checks({...all(F3), "laptop-reaches-printer": false, "laptop-old-entry-there": true}),
    ["on laptop ip neigh flush all"], ["on printer ip neigh flush all"], checks({...all(F3), "laptop-reaches-printer": false, "laptop-old-entry-there": true}),
    ["on printer ip neigh del 10.0.8.20 dev eth0", "No such file or directory"],
    ["on laptop ip neigh del 10.0.8.20", "Device and destination are required arguments."],
    ["on laptop ip neigh del 10.0.8.20 dev eth0"], ["on laptop ping -c 1 10.0.8.20", "1 received"],
    checks({...all(F3), "laptop-old-entry-there": false}),
    ["on laptop ip neigh", new RegExp(`^10\\.0\\.8\\.20 dev eth0 lladdr (?!02:00)${MAC} REACHABLE`)],
    up("frames-old-card", "laptop-old-entry"),
    ["on laptop ip neigh replace 10.0.8.20 dev eth0 nud permanent lladdr $(on printer cat /sys/class/net/eth0/address)"], checks(all(F3)),
    ["on laptop 'ip link set eth0 down; ip link set eth0 up; sleep 1'"], checks(all(F3)),
  ],
  "2.4": [
    up("first-loopback", "pc-a-pings"),
    ["on pc-a tcpdump -n -c 4 arp or icmp", new RegExp(`${T} ARP, Request who-has 10\\.0\\.1\\.20 tell 10\\.0\\.1\\.10, length 28\\n${T} ARP, Reply 10\\.0\\.1\\.20 is-at ${MAC}, length 28\\n${T} IP 10\\.0\\.1\\.10 > 10\\.0\\.1\\.20: ICMP echo request, id \\d+, seq 1, length 64\\n${T} IP 10\\.0\\.1\\.20 > 10\\.0\\.1\\.10: ICMP echo reply, id \\d+, seq 1, length 64\\n4 packets captured`)],
    ["on pc-b tcpdump -n -c 4 arp or icmp", /Request[^]*Reply[^]*request[^]*reply/],
    ["on pc-a tcpdump -n arp or icmp", /captured/, 9000],
    // Eight runs, each begun at another moment: the capture always begins with the question.
    ["for i in $(seq 8); do on pc-a tcpdump -n -c 4 arp or icmp 2>/dev/null | head -1 | cut -d' ' -f2,3; sleep 0.3; done | sort | uniq -c", /^\s*8 ARP, Request$/],
  ],
  "2.4-fix": [
    up("frames-lost-replies", "printer-wrong-entry"),
    ["on laptop tcpdump -n -c 4 icmp", /^(?![^]*echo reply)[^]*echo request/],
    ["on printer tcpdump -n -c 4 icmp", /echo request[^]*echo reply/],
    ["on printer tcpdump -e -n -c 2 icmp", /echo reply/],
    ["on laptop ip link show dev eth0", /link\/ether/], ["on camera ip link show dev eth0", /link\/ether/],
    ["on printer ip neigh", new RegExp(`10\\.0\\.9\\.10 dev eth0 lladdr ${MAC} PERMANENT`)], ["on laptop ip neigh", /^10\.0\.9\.20/],
    checks({...all(F4), "laptop-reaches-printer": false, "printer-entry-by-hand": true}),
    ...everywhere(["laptop", "printer", "camera"], ["tcpdump -n -c 4 arp or icmp", "tcpdump -e -n -c 4 arp or icmp", "ip neigh"]),
    checks({...all(F4), "laptop-reaches-printer": false, "printer-entry-by-hand": true}),
    ["on laptop ip neigh del 10.0.9.20 dev eth0"], checks({...all(F4), "laptop-reaches-printer": false, "printer-entry-by-hand": true}),
    ["on printer ip neigh del 10.0.9.10 dev eth0"], checks({...all(F4), "printer-entry-by-hand": false}),
    ["on laptop tcpdump -n -c 4 icmp", /echo request[^]*echo reply/],
  ],
  "2.5": [
    up("frames-two-owners", "pc-c-same-address"),
    ["on pc-a tcpdump -n -c 3 arp", new RegExp(`${T} ARP, Request who-has 10\\.0\\.1\\.20 tell 10\\.0\\.1\\.10, length 28\\n${T} ARP, Reply 10\\.0\\.1\\.20 is-at ${MAC}, length 28\\n${T} ARP, Reply 10\\.0\\.1\\.20 is-at ${MAC}, length 28\\n3 packets captured`)],
    // The entry that pc-a keeps is the first answer, not the last: arp(7), locktime.
    ["for i in 1 2 3 4; do first=$(on pc-a tcpdump -n -c 3 arp 2>/dev/null | sed -n 's/.*is-at \\([0-9a-f:]*\\).*/\\1/p' | head -1); on pc-a ip neigh | grep -c \"10.0.1.20.*$first\"; done | sort | uniq -c", /^\s*4 1$/],
    ["on pc-a ip neigh", /10\.0\.1\.20 dev eth0 lladdr/], ["on pc-b ip link show dev eth0", /link\/ether/], ["on pc-c ip link show dev eth0", /link\/ether/],
    ["on pc-a tcpdump -n -c 5 arp or icmp", /echo request/],
  ],
  "2.5-fix": [
    up("frames-shared-address", "scanner-has-printer-address"),
    ["on laptop tcpdump -n -c 3 arp", /Request who-has 10\.0\.10\.20[^\n]*\n[^\n]*Reply[^\n]*\n[^\n]*Reply/],
    ["on printer ip link show dev eth0", /link\/ether/], ["on scanner ip link show dev eth0", /link\/ether/], ["on camera ip link show dev eth0", /link\/ether/],
    checks({...all(F5), "scanner-not-the-printer": false, "scanner-has-address": false, "laptop-reaches-scanner": false}),
    ...everywhere(["laptop", "printer", "camera", "scanner"], ["tcpdump -n -c 3 arp", "tcpdump -n -c 5 arp or icmp", "ip neigh"]),
    checks({...all(F5), "scanner-not-the-printer": false, "scanner-has-address": false, "laptop-reaches-scanner": false}),
    ["on scanner ip addr add 10.0.10.40/24 dev eth0"], checks({...all(F5), "scanner-not-the-printer": false}),
    ["on scanner ip addr del 10.0.10.20/24 dev eth0"], checks(all(F5)),
    ["on laptop ping -c 1 10.0.10.20", "1 received"],
    ["on laptop tcpdump -n -c 3 arp", /Request who-has[^\n]*\n[^\n]*Reply[^\n]*\n[^\n]*Request/],
  ],
  "2.5-more": [
    up("frames-shared-address", "scanner-has-printer-address"),
    // Turned off, as in 2.2: the fault is hidden, not mended.
    ["on scanner ip link set eth0 down"], checks({...all(F5), "scanner-not-the-printer": false, "scanner-has-address": false, "laptop-reaches-scanner": false, "scanner-eth0-on": false}),
    ["on scanner ip link set eth0 up"], checks({"scanner-eth0-on": true}),
    ["on scanner ip addr del 10.0.10.20/24 dev eth0"], checks({...all(F5), "scanner-has-address": false, "laptop-reaches-scanner": false}),
    ["on scanner ip addr add 10.0.10.40 dev eth0"], checks({...all(F5), "scanner-has-address": false, "laptop-reaches-scanner": false, "scanner-address-has-no-24": true}),
    ["on scanner ip addr add 10.0.10.40/24 dev eth0"], checks(all(F5)),
    ["on printer ip addr del 10.0.10.20/24 dev eth0"], checks({...all(F5), "printer-address-unchanged": false, "laptop-reaches-printer": false}),
  ],
  "2-task": [
    up("frames-task", "till-pings"),
    checks({...all(FT, false), "file-is-there": false, "file-is-on-the-scales": false}),
    ["on till tcpdump -n -c 4 arp or icmp", cap(4)], checks({...all(FT, false), "file-is-there": false}),
    ["on scales tcpdump -c 4 -w /tmp/ping.pcap arp or icmp", cap(4)], checks({...all(FT, false), "file-is-there": false, "file-is-on-the-scales": true}),
    ["on till tcpdump -c 2 -w /tmp/ping.pcap icmp", cap(2)], checks({"file-is-there": true, "file-is-a-capture": true, "has-arp-request": false, "has-arp-reply": false, "has-echo-request": true, "has-echo-reply": true}),
    ["on till tcpdump -c 2 -w /tmp/ping.pcap arp or icmp", cap(2)], checks({"file-is-a-capture": true, "has-arp-request": true, "has-arp-reply": true, "has-echo-request": false, "has-echo-reply": false}),
    ["on till 'tcpdump -n -c 4 arp or icmp > /tmp/ping.pcap'"], checks({...all(FT, false), "file-is-there": true, "file-is-a-capture": false}),
    ["on till tcpdump -c 4 -w /tmp/ping.pcap arp or icmp", cap(4)], checks({"file-is-there": true, "file-is-a-capture": true, ...all(FT)}),
    ["on till tcpdump -n -r /tmp/ping.pcap", /^reading from file[^\n]*\n[^\n]*Request who-has 192\.168\.8\.20[^\n]*\n[^\n]*Reply 192\.168\.8\.20 is-at[^\n]*\n[^\n]*192\.168\.8\.10 > 192\.168\.8\.20: ICMP echo request[^\n]*\n[^\n]*192\.168\.8\.20 > 192\.168\.8\.10: ICMP echo reply[^\n]*$/],
    ["on till tcpdump -w /tmp/ping.pcap", /captured/, 8000], checks({"file-is-a-capture": true, ...all(FT)}),
    ["free -m | sed -n 2p"],
  ],
};
