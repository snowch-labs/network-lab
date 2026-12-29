// The commands that chapter 8 (docs/chapters/dhcp-dns.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the network must still be broken (issue #20).
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const all = (names, result = true) => Object.fromEntries(names.map(n => [n, result]));
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 3 ${c}'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/;
const on = (host, command, want) => [`on ${host} ${command}`, want];
const ping = (host, words, want) => on(host, `ping -c 1 ${words}`, want);
const reply = (address, ttl) => `64 bytes from ${address}: icmp_seq=1 ttl=${ttl} time=`;
const sed = (host, from, to, file) => on(host, `sed -i s/${from}/${to}/ ${file}`, NONE);
const restart = (host, program) => [on(host, `pkill ${program}`, NONE), on(host, program, NONE)];
const OFFICE = "/etc/dnsmasq.d/office.conf", ZONE = "/etc/unbound/names.zone";
const HEAD = "Internet Systems Consortium DHCP Client 4.4.3-P1\nCopyright 2004-2022 Internet Systems Consortium.\nAll rights reserved.\nFor info, please visit https://www.isc.org/software/dhcp/\n\n" +
  "Listening on LPF/eth0/MAC\nSending on   LPF/eth0/MAC\nSending on   Socket/fallback\n";
// The whole output of dhclient -v, with the hardware address and the seconds left open.
const asks = (host, ...lines) => on(host, "dhclient -v eth0", new RegExp("^" + esc(HEAD + lines.join("\n")).replace(/MAC/g, "[0-9a-f:]{17}").replace(/SECONDS/g, "\\d+") + "$"));
const lease = (address, server) => ["DHCPDISCOVER on eth0 to 255.255.255.255 port 67 interval SECONDS", `DHCPOFFER of ${address} from ${server}`,
  `DHCPREQUEST for ${address} on eth0 to 255.255.255.255 port 67`, `DHCPACK of ${address} from ${server}`, `bound to ${address} -- renewal in SECONDS seconds.`];
const again = host => [on(host, "dhclient -r eth0", /^(Killed old client process)?$/), on(host, "dhclient eth0", NONE)];
const record = (name, seconds, kind, value) => new RegExp(`(^|\\n)${esc(name)}\\s+${seconds}\\s+IN\\s+${kind}\\s+${esc(value)}(\\n|$)`);
const dig = (host, words, ...want) => want.map(w => on(host, `dig ${words}`, w));
const status = (word, flags) => new RegExp(`status: ${word}, id: \\d+\\n;; flags: ${flags};`);
const echo = (host, text, file) => on(host, `"echo ${text} > ${file}"`, NONE);

const C1 = ["pc-2-has-a-lease", "pc-2-reaches-net1"], S1 = ["r1-serves", "pc-1-has-a-lease"];
const OLD1 = {...all([...C1, "r2-serves"], false), ...all(S1), "pc-2-has-an-address": false}, OK1 = all(Object.keys(OLD1));
const P2 = ["pc-1", "pc-2"].flatMap(p => [`${p}-reaches-web`, `${p}-uses-r1`]);
const OLD2 = {...all([...P2, "server-hands-out-r1", "file-names-r1"], false), "server-runs": true, "pc-1-has-a-lease": true, "pc-2-has-a-lease": true}, OK2 = all(Object.keys(OLD2));
const S3 = ["pc-2-pings-www", "dns-answers", "pc-1-reaches-web"];
const OLD3 = {"pc-1-pings-www": false, "pc-1-asks-and-learns": false, ...all(S3), "pc-1-still-asks-r1": true, "pc-1-names-a-server": true}, OK3 = {...all(Object.keys(OLD3)), "pc-1-still-asks-r1": false};
const S4 = ["top-answers", "shop-answers", "resolver-answers"];
const OLD4 = {"pc-finds-www": false, "top-sends-to-shop": false, ...all(S4), "file-names-shop": false, "file-names-old": true}, OK4 = {...all(Object.keys(OLD4)), "file-names-old": false};
const S5 = ["pc-1-pings-www", "dns-1-answers", "shop-answers", "dns-2-runs", "pc-2-asks-dns-2"];
const OLD5 = {"pc-2-pings-www": false, "dns-2-has-the-new-address": false, ...all(S5)}, OK5 = all(Object.keys(OLD5));
const P6 = ["pc-1", "pc-2"].flatMap(p => [`${p}-has-a-lease`, `${p}-uses-r1`, `${p}-asks-the-server`, `${p}-pings-www`]);
const F6 = ["file-has-no-gaps", "server-runs", "server-knows-www", "file-has-the-range", "file-names-r1", "file-names-the-server"];
const OLD6 = {...all([...P6, ...F6], false), "web-replies": true}, OK6 = all(Object.keys(OLD6));
const fill = (...pairs) => pairs.map(([gap, value]) => sed("server", gap, value, OFFICE));
const GAPS = {FIRST: "10.7.1.100", LAST: "10.7.1.199", GATEWAY: "10.7.1.1", RESOLVER: "10.7.1.2", WEB: "10.7.3.10"};

export const sections = {
  "8.1": [
    up("dhcp-first-address"),
    asks("pc", ...lease("10.0.1.100", "10.0.1.2")),
    on("pc", "ip addr show dev eth0", /inet 10\.0\.1\.100\/24 brd 10\.0\.1\.255 scope global dynamic eth0\n +valid_lft 3[56]\d\dsec preferred_lft 3[56]\d\dsec$/),
    // A second time without giving it back: only the address that it knows.
    on("pc", "dhclient -v eth0", /fallback\nDHCPREQUEST for 10\.0\.1\.100 on eth0 to 255\.255\.255\.255 port 67\nDHCPACK of 10\.0\.1\.100 from 10\.0\.1\.2\n/),
    on("pc", "dhclient -r eth0", "Killed old client process"), ["on pc ip addr show dev eth0 | grep -c 'inet '", /^0$/],
    asks("pc", ...lease("10.0.1.100", "10.0.1.2")),
    on("server", "pgrep -a dnsmasq", /^\d+ dnsmasq$/), on("server", "dnsmasq", "failed to bind DHCP server socket: Address already in use"),
    // What the page runs before the example, so that it prints the same each time.
    ["on pc 'pkill dhclient; ip addr flush dev eth0; rm -f /var/lib/dhcp/dhclient.leases'; on pc dhclient -v eth0", /DHCPDISCOVER on eth0 to 255\.255\.255\.255 port 67/],
  ],
  "8.1-fix": [
    up("dhcp-no-offer", "r2-silent"), checks(OLD1),
    on("pc-2", "dhclient -v eth0", /(\nDHCPDISCOVER on eth0 to 255\.255\.255\.255 port 67 interval \d+)+\nNo DHCPOFFERS received\.\nNo working leases in persistent database - sleeping\.$/),
    on("r2", "pgrep -a dnsmasq", NONE), on("r1", "pgrep -a dnsmasq", /^\d+ dnsmasq$/), on("r1", "dnsmasq", "Address already in use"), checks(OLD1),
    // By hand, and a server that nobody has asked yet.
    on("pc-2", "ip addr add 10.7.2.50/24 dev eth0", NONE), checks({...OLD1, "pc-2-has-an-address": true}),
    on("r2", "dnsmasq", NONE), checks({...OLD1, "pc-2-has-an-address": true, "r2-serves": true, "pc-2-reaches-net1": false}), on("r2", "pkill dnsmasq", NONE), on("pc-2", "ip addr del 10.7.2.50/24 dev eth0", NONE),
    on("r2", "dnsmasq", NONE), checks({...OLD1, "r2-serves": true}),
    asks("pc-2", ...lease("10.7.2.100", "10.7.2.1")), checks(OK1), ping("pc-2", "10.7.1.1", reply("10.7.1.1", 63)),
  ],
  "8.1-same": [
    up("dhcp-no-offer", "r2-silent"), ...everywhere(["pc-1", "pc-2", "r1", "r2"], ["dhclient -v eth0", "ip addr show dev eth0", "dhclient -r eth0", "dhclient -v eth0"]),
    checks(all([...C1, "r2-serves"], false)),
  ],
  "8.2": [
    up("dhcp-gateway"),
    on("pc", "ip route", /^default via 10\.0\.1\.1 dev eth0 \n10\.0\.1\.0\/24 dev eth0 proto kernel scope link src 10\.0\.1\.100$/),
    ...["fixed-address 10.0.1.100;", "option subnet-mask 255.255.255.0;", "option routers 10.0.1.1;", "option domain-name-servers 10.0.1.2;", "option dhcp-lease-time 3600;"].map(l => on("pc", "cat /var/lib/dhcp/dhclient.leases", l)),
    on("server", `cat ${OFFICE}`, /^dhcp-range=10\.0\.1\.100,10\.0\.1\.199,1h\ndhcp-option=option:router,10\.0\.1\.1\ndhcp-option=option:dns-server,10\.0\.1\.2$/),
    ping("pc", "10.0.3.10", reply("10.0.3.10", 63)), on("pc", "cat /etc/resolv.conf", /^nameserver 10\.0\.1\.2$/),
    // Without the line for the router, dnsmasq names itself.
    on("server", `"sed -i '/router/d' ${OFFICE}"`, NONE), ...restart("server", "dnsmasq"), ...again("pc"), on("pc", "ip route", "default via 10.0.1.2 dev eth0"),
  ],
  "8.2-fix": [
    up("dhcp-wrong-gateway", "names-itself"), checks(OLD2),
    on("pc-1", "ip route", "default via 10.7.1.2 dev eth0"), ping("pc-1", "-W 2 10.7.3.10", /\n1 packets transmitted, 0 received, 100% packet loss/),
    ...everywhere(["pc-1", "pc-2", "server", "r1", "web"], ["ip route", "cat /var/lib/dhcp/dhclient.leases", `cat ${OFFICE}`, "ping -c 1 10.0.3.10"]), checks(OLD2),
    // By hand on both pcs.
    ...["pc-1", "pc-2"].map(p => on(p, "ip route replace default via 10.7.1.1", NONE)), checks({...OK2, "server-hands-out-r1": false, "file-names-r1": false}),
    ...["pc-1", "pc-2"].flatMap(again), checks(OLD2),
    // The file alone, then the program, then one pc, and a pc that asks without giving its address back.
    sed("server", "10.7.1.2", "10.7.1.1", OFFICE), on("server", `cat ${OFFICE}`, /^dhcp-range=10\.7\.1\.100,10\.7\.1\.199,1h\ndhcp-option=option:router,10\.7\.1\.1$/), checks({...OLD2, "file-names-r1": true}),
    on("server", "pkill dnsmasq", NONE), checks({...OLD2, "file-names-r1": true, "server-runs": false}), on("server", "dnsmasq", NONE),
    checks({...OLD2, "file-names-r1": true, "server-hands-out-r1": true}),
    on("pc-1", "dhclient eth0", /^(RTNETLINK answers: File exists)?$/), checks({...OLD2, "file-names-r1": true, "server-hands-out-r1": true}),
    ...again("pc-1"), checks({...OK2, "pc-2-reaches-web": false, "pc-2-uses-r1": false}), ...again("pc-2"), checks(OK2),
  ],
  "8.2-more": [
    // By hand on one pc; the example's address, after which the pc has no default route at all; and the server as a router.
    up("dhcp-wrong-gateway", "names-itself"), on("pc-1", "ip route replace default via 10.7.1.1", NONE), checks({...OLD2, "pc-1-reaches-web": true, "pc-1-uses-r1": true}),
    sed("server", "10.7.1.2", "10.0.1.1", OFFICE), ...restart("server", "dnsmasq"), ...again("pc-1"), checks(OLD2), ["on pc-1 ip route | grep -c default", /^0$/],
    sed("server", "10.0.1.1", "10.7.1.2", OFFICE), ...restart("server", "dnsmasq"), ...again("pc-1"), on("server", "sysctl -w net.ipv4.ip_forward=1", "= 1"), checks({...OLD2, "pc-1-reaches-web": true, "pc-2-reaches-web": true}),
  ],
  "8.3": [
    up("dns-who-answers"),
    ...dig("pc", "www.shop.test", record("www.shop.test.", 300, "A", "10.0.3.10"), "\n;; SERVER: 10.0.1.2#53(10.0.1.2) (UDP)\n", status("NOERROR", "qr aa rd ra")),
    ...dig("pc", "nosuch.shop.test", status("NXDOMAIN", "qr( aa)? rd ra")), ...dig("pc", "mail.shop.test", record("mail.shop.test.", 300, "A", "10.0.3.25")),
    on("pc", "cat /etc/resolv.conf", /^nameserver 10\.0\.1\.2$/), ping("pc", "www.shop.test", /^PING www\.shop\.test \(10\.0\.3\.10\) 56\(84\) bytes of data\.\n64 bytes from www\.shop\.test \(10\.0\.3\.10\): icmp_seq=1 ttl=63 /),
    on("server", `cat ${OFFICE}`, "\nhost-record=www.shop.test,10.0.3.10,300\n"),
    // A name in the pc's own file: ping reads it, and dig does not.
    on("pc", "\"echo '10.0.3.99 www.shop.test' >> /etc/hosts\"", NONE), ping("pc", "-W 1 www.shop.test", "PING www.shop.test (10.0.3.99)"), ...dig("pc", "+short www.shop.test", /^10\.0\.3\.10$/),
  ],
  "8.3-fix": [
    up("dns-no-resolver", "pc-1-asks-r1"), checks(OLD3),
    ping("pc-1", "www.shop.test", /^ping: www\.shop\.test: Temporary failure in name resolution$/), ping("pc-1", "10.7.3.10", reply("10.7.3.10", 63)),
    ...dig("pc-1", "www.shop.test", ";; communications error to 10.7.1.1#53: connection refused", ";; no servers could be reached"),
    on("pc-1", "cat /etc/resolv.conf", /^nameserver 10\.7\.1\.1$/), on("pc-2", "cat /etc/resolv.conf", /^# generated by the scenario compiler\nnameserver 10\.7\.1\.53$/),
    ...everywhere(["pc-1", "pc-2", "dns", "r1", "web"], ["dig www.shop.test", "ping -c 1 www.shop.test", "dig nosuch.shop.test", "cat /etc/resolv.conf", `cat ${OFFICE}`]), checks(OLD3),
    // The example's address, a line without its first word, and the pc's own list of names.
    echo("pc-1", "nameserver 10.0.1.2", "/etc/resolv.conf"), checks({...OLD3, "pc-1-still-asks-r1": false}),
    echo("pc-1", "10.7.1.53", "/etc/resolv.conf"), checks({...OLD3, "pc-1-still-asks-r1": false, "pc-1-names-a-server": false}),
    on("pc-1", "\"echo '10.7.3.10 www.shop.test' >> /etc/hosts\"", NONE), checks({...OLD3, "pc-1-pings-www": true, "pc-1-still-asks-r1": false, "pc-1-names-a-server": false}),
    echo("pc-1", "nameserver 10.7.1.53", "/etc/resolv.conf"), checks(OK3),
    // The right server on a second line works too: Linux asks the next one when the first refuses.
    echo("pc-1", "127.0.0.1 localhost", "/etc/hosts"), echo("pc-1", "nameserver 10.7.1.1", "/etc/resolv.conf"), on("pc-1", "\"echo 'nameserver 10.7.1.53' >> /etc/resolv.conf\"", NONE), checks({...OK3, "pc-1-still-asks-r1": true}),
  ],
  "8.4": [
    up("dns-top-server"),
    ...dig("pc", "@10.0.1.5 www.shop.test", status("NOERROR", "qr rd"), "ANSWER: 0, AUTHORITY: 1, ADDITIONAL: 2\n;; WARNING: recursion requested but not available", record("shop.test.", 3600, "NS", "ns.shop.test."), record("ns.shop.test.", 3600, "A", "10.0.1.20")),
    ...dig("pc", "www.shop.test", record("www.shop.test.", 300, "A", "10.0.3.10"), status("NOERROR", "qr rd ra")), ...dig("pc", "@10.0.1.20 www.shop.test", record("www.shop.test.", 300, "A", "10.0.3.10"), status("NOERROR", "qr aa rd")),
    ...dig("pc", "@10.0.1.5 nosuch.test", status("NXDOMAIN", "qr aa rd")),
    on("pc", "dig +trace www.shop.test", /\n\.\s+\d+\s+IN\s+NS\s+top\.\n;; Received \d+ bytes from 10\.0\.1\.53#53\(10\.0\.1\.53\) in \d+ ms\n\nshop\.test\.\s+3600\s+IN\s+NS\s+ns\.shop\.test\.\n;; Received \d+ bytes from 10\.0\.1\.5#53\(top\) in \d+ ms\n\nwww\.shop\.test\.\s+300\s+IN\s+A\s+10\.0\.3\.10\n;; Received \d+ bytes from 10\.0\.1\.20#53\(ns\.shop\.test\) in \d+ ms$/),
    on("top", `cat ${ZONE}`, /\nshop\.test\. +3600 +IN NS +ns\.shop\.test\.\nns\.shop\.test\. +3600 +IN A +10\.0\.1\.20$/), on("top", "pgrep -a unbound", /^\d+ unbound$/),
  ],
  "8.4-fix": [
    up("dns-wrong-delegation", "top-names-old"), checks(OLD4),
    ...dig("pc", "www.shop.test", status("SERVFAIL", "qr rd ra")), ...dig("pc", "@10.7.1.5 www.shop.test", record("ns.shop.test.", 3600, "A", "10.7.1.21")), ...dig("pc", "@10.7.1.21 www.shop.test", "status: REFUSED"),
    ...everywhere(["pc", "resolver", "top", "shop", "old"], ["dig @10.0.1.5 www.shop.test", "dig @10.0.1.20 www.shop.test", "dig +trace www.shop.test", `cat ${ZONE}`]), checks(OLD4),
    // The pc alone.
    echo("pc", "nameserver 10.7.1.20", "/etc/resolv.conf"), checks({...OLD4, "pc-finds-www": true}), echo("pc", "nameserver 10.7.1.53", "/etc/resolv.conf"),
    sed("top", "10.7.1.21", "10.7.1.20", ZONE), checks({...OLD4, "file-names-shop": true, "file-names-old": false}),
    on("top", "pkill unbound", NONE), checks({...OLD4, "file-names-shop": true, "file-names-old": false, "top-answers": false}),
    on("top", "unbound", NONE), ["sleep 5; on pc dig www.shop.test", record("www.shop.test.", 0, "A", "10.7.3.10")], checks(OK4),
  ],
  "8.5": [
    up("dns-moved", "moved"),
    ...dig("pc", "www.shop.test", record("www.shop.test.", "86[23]\\d\\d", "A", "10.0.1.80"), status("NOERROR", "qr rd ra")), ...dig("pc", "@10.0.1.20 www.shop.test", record("www.shop.test.", 86400, "A", "10.0.1.90")),
    ...restart("resolver", "unbound"), ...dig("pc", "www.shop.test", record("www.shop.test.", 86400, "A", "10.0.1.90")), ["sleep 2; on pc dig www.shop.test", record("www.shop.test.", "863\\d\\d", "A", "10.0.1.90")],
  ],
  "8.5-fix": [
    up("dns-old-answer", "dns-2-has-the-old-one"), checks(OLD5),
    ping("pc-1", "www.shop.test", reply("10.7.1.90", 64)), ping("pc-2", "www.shop.test", /^PING www\.shop\.test \(10\.7\.1\.80\) [^]*From pc-2 \(10\.7\.1\.11\) icmp_seq=1 Destination Host Unreachable/),
    ...dig("pc-1", "www.shop.test", record("www.shop.test.", "86\\d\\d\\d", "A", "10.7.1.90"), "SERVER: 10.7.1.53#53"), ...dig("pc-2", "www.shop.test", record("www.shop.test.", "86[23]\\d\\d", "A", "10.7.1.80"), "SERVER: 10.7.1.54#53"),
    ...everywhere(["pc-1", "pc-2", "dns-1", "dns-2", "shop", "web"], ["dig www.shop.test", "dig @10.0.1.20 www.shop.test", "pkill unbound", "unbound"]), checks(OLD5),
    // The other resolver, the shop's server, and another resolver for pc-2: dns-2 still has the old answer.
    ...restart("dns-1", "dnsmasq"), ...restart("shop", "dnsmasq"), checks(OLD5),
    echo("pc-2", "nameserver 10.7.1.53", "/etc/resolv.conf"), checks({...OLD5, "pc-2-pings-www": true, "pc-2-asks-dns-2": false}), echo("pc-2", "nameserver 10.7.1.54", "/etc/resolv.conf"),
    on("dns-2", "pkill dnsmasq", NONE), checks({...OLD5, "dns-2-runs": false}), on("dns-2", "dnsmasq", NONE), checks(OK5),
  ],
  "8-task": [
    up("dhcp-dns-task", "not-set-up"), checks(OLD6),
    on("server", `cat ${OFFICE}`, /^dhcp-range=FIRST,LAST,1h\ndhcp-option=option:router,GATEWAY\ndhcp-option=option:dns-server,RESOLVER\nhost-record=www\.shop\.test,WEB\nlocal=\/shop\.test\/$/),
    on("server", "dnsmasq", /^\ndnsmasq: .* at line 1 of \/etc\/dnsmasq\.d\/office\.conf$/),
    ...fill(["FIRST", GAPS.FIRST], ["LAST", GAPS.LAST]), on("server", "dnsmasq", /^\ndnsmasq: bad IP address at line 2 of \/etc\/dnsmasq\.d\/office\.conf$/),
    ...fill(["GATEWAY", GAPS.GATEWAY], ["RESOLVER", GAPS.RESOLVER]), checks({...OLD6, "file-has-the-range": true, "file-names-r1": true, "file-names-the-server": true}),
    ...fill(["WEB", GAPS.WEB]), checks({...OLD6, "file-has-the-range": true, "file-names-r1": true, "file-names-the-server": true, "file-has-no-gaps": true}),
    on("server", "dnsmasq", NONE), checks({...OK6, ...all(P6, false)}),
    asks("pc-1", ...lease("10.7.1.100", "10.7.1.2")), checks({...OK6, ...all(P6.slice(4), false)}), asks("pc-2", ...lease("10.7.1.101", "10.7.1.2")), checks(OK6),
    ping("pc-1", "www.shop.test", reply("www.shop.test (10.7.3.10)", 63)),
    ...dig("pc-1", "-x 10.7.3.10", record("10.3.7.10.in-addr.arpa.", 0, "PTR", "www.shop.test.")),
  ],
  "8-task-more": [
    // The gateway and the resolver the wrong way round, a web address with a mistake, and a gap that was missed.
    up("dhcp-dns-task", "not-set-up"),
    ...fill(["FIRST", GAPS.FIRST], ["LAST", GAPS.LAST], ["GATEWAY", GAPS.RESOLVER], ["RESOLVER", GAPS.GATEWAY]), on("server", "dnsmasq", NONE), ...["pc-1", "pc-2"].map(p => on(p, "dhclient eth0", NONE)),
    checks({...OLD6, "server-runs": true, "file-has-the-range": true, "pc-1-has-a-lease": true, "pc-2-has-a-lease": true}),
    ...fill(["router,10.7.1.2", "router,10.7.1.1"], ["server,10.7.1.1", "server,10.7.1.2"], ["WEB", "10.7.3.1"]), ...restart("server", "dnsmasq"), ...["pc-1", "pc-2"].flatMap(again),
    checks({...OK6, "server-knows-www": false}),
    // A range that is too wide: the pc has an address, and keeps it until the server has started again.
    ...fill(["10.7.1.100", "10.7.1.10"]), ...restart("server", "dnsmasq"), on("pc-1", "pkill dhclient", NONE), on("pc-1", "ip addr flush dev eth0", NONE), on("server", "rm -f /run/dnsmasq.leases", NONE),
    ...restart("server", "dnsmasq"), on("pc-1", "dhclient eth0", NONE), ...fill(["10.7.1.10,", "10.7.1.100,"]), ["LAB_TIMEOUT_SCALE=2 lab-check file-has-the-range server-runs", "file-has-the-range=pass server-runs=pass"],
    ...restart("server", "dnsmasq"), ...again("pc-1"),
    ...fill(["test,10.7.3.1", "test,10.7.3.10"]), ...restart("server", "dnsmasq"), checks(OK6),
  ],
};
