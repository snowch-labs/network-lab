# Network Lab: course plan

A course that teaches networking on real Linux, in the browser, on a phone as well as a computer.
Every lab is a small network of real Linux hosts. They are built as network namespaces inside one
guest, and the learner types real commands: `ip`, `ping`, `traceroute`, `tcpdump`, `ss`, `nft`, `birdc`.

`plan.json` holds every part and chapter in order, in the same form as C Foundry's. This file plans
the lessons of each chapter. A chapter that is written has its document in [chapters/](chapters/).

"Network Lab" is a working title.

## How a network lesson uses the lesson form

The course follows the shared lesson form: read and guess, run it, what happened, then fix one fault
and check it. In C Foundry the "program" is a C file. Here it is a **network and one command**:

| Lesson form | C Foundry | Network Lab |
|---|---|---|
| The program | `main.c` in the editor | A picture of the network, and the command to run, with the host it runs on |
| Build and run | Build and run | Run (the command runs on the named host) |
| Output | What the program printed | What the command printed |
| Fix this code | A program with one fault | The same kind of network with one fault, and what should work |
| The check | Output matches | The scenario's checks pass, for example "r1 gets a reply from r4" |
| Reset | Bring back the example | Rebuild the network (`down.sh`, then `up.sh`) |

Each lab is a scenario in the shared format (`course-and-lab-shared/platform/scenario`): hosts,
networks, faults and checks in YAML, compiled to shell scripts that run in the guest. A lesson's
fix step applies one named fault; its check is a set of scenario checks; its hints are chosen by
which checks pass and which fail.

**The terminal runs on one host at a time.** Above the terminal is one tab per host (r1, r2, r3...).
A command runs on the host whose tab is chosen. This is the one control that the course adds to the
lesson form. The owner approved it on 2026-12-27, after trying it in the lesson 5.4 page on a phone.
Each tab is a button at least 44 px square that says whether it is chosen (`aria-pressed`), and the
prompt beside the input names the chosen host. Each tab shows only its own host's output, as a window of its
own would (the owner chose this on 2026-12-28). A command goes on when another tab is chosen: its tab has a
mark, and Stop names its host.

**One column at every width.** Commands print long lines, and a network's picture needs its width too, so
a lesson has one column on a desktop as on a phone. The picture stands in the step that is open.
When a run ends, the page scrolls just enough to show the output, the verdict and the way on. Output,
terminals and pictures use the whole width; text keeps lines of at most 44rem. The owner asked for this on
2026-12-27, after seeing cut-off output on a tablet, and left the desktop to best practice.

**The example is not the answer.** The fix step uses a different network, or the same network with
the fault on a different host, so repeating the example's commands does not fix it.

**Use only what was shown.** Each command is taught before a fix step needs it. The first lesson
that uses each command is listed under "New commands" for each chapter.

**Explain every part of the output the learner reads, where it is first read.** A command's output
is explained in the lesson that first shows it; later lessons explain only what is new to them. So
ping's output is explained line by line in 1.2 (`icmp_seq`, `ttl`, `time`, the statistics line and
`rtt min/avg/max/mdev`), with one sentence on ICMP (ping sends an echo request and gets an echo
reply); chapter 7 teaches ICMP and TTL in full. Where an output has words that the lesson does not need yet, a closed list
says what each one means and which chapter comes back to it, as under the first `ip addr` in 1.1.
Lesson 1.2 is online, so lesson 5.4 no longer has a note of its own on reading ping's output.

**Relies on.** Each chapter lists the ideas from earlier lessons that its lessons use, so a gap shows
before a lesson is written. A chapter gets its list when it is written.

## What the runtime has to provide

One Linux guest under v86, 32-bit (i386), with these packages. This is an exception to the shared
v64 rule: see "The engine: an exception to the v64 rule" below.

| Needed from | Packages |
|---|---|
| Part 1 | iproute2, iputils-ping, tcpdump, util-linux (nsenter, unshare), tini |
| Part 2 | traceroute, nftables, dnsmasq, isc-dhcp-client (dhclient), unbound and dig |
| Part 3 | netcat-openbsd, socat, iperf3, curl, openssl, nginx (web server and reverse proxy), tinyproxy (forward proxy) |
| Part 4 | bird2, a program for VRRP such as keepalived (21.4) |
| Part 5 | bridge (iproute2), wireguard-tools, openssh client and server (24.4), kernel modules for VLAN, GRE, VXLAN and WireGuard, and tcc and strace on the pages of chapter 26 only (`site/c-tools/`) |
| Data-centre networks (optional) | ECMP in the kernel; for chapter 28 only, BIRD 2.20.1, which its pages load themselves (not a package of Debian 12: see chapter 28) |
| eBPF (optional) | bpftool and the course's own BPF programs, on the pages of these chapters only |

Each lab opens from a snapshot taken after its network is built, so a phone does not wait for
`up.sh` (measured on a Galaxy S22 Ultra: 7 s to a ready six-router lab from a snapshot, against
about 23 s when the lab is built after opening).

---

## Part 1: One network

Project (optional): **Wire up a small office.** **Online**, from [projects/small-office.md](projects/small-office.md). Four hosts and
a switch: give each host an address, make every pair reach each other, and find the one host that has the wrong prefix. Then join a
second switch with a spare cable, and find a stranger who has the server's address. The owner approved the last two steps on
2026-12-28: chapters 1 to 4 teach most of the first three one at a time.

Practice (optional): **Find the fault, in one network.** **Online**, from [practice/find-the-fault-one-network.md](practice/find-the-fault-one-network.md). The learner's first
practice page: a farm with five hosts and two switches, broken by one of 12 faults, each from a lesson of chapters 1 to 4. The order of checking has four points: link, address, hardware address,
switch. It explains the way of working more fully than the page of Part 2.

### 1. Your first network

New commands: `ip addr`, `ping`, `ip link`. **Online**, from [chapters/first-network.md](chapters/first-network.md).

Relies on: nothing earlier.

| Lesson | The idea | Fix step |
|---|---|---|
| 1.1 A host and its addresses | A host has an address on each of its interfaces: `lo` is the host itself, and `eth0` is its link to the network | A host has no address on `eth0`: add the one given |
| 1.2 Ask for a reply with ping | `ping` prints one line for each reply that comes back. Reading its output line by line: `icmp_seq`, `ttl` (routers left to pass; Linux starts at 64), `time` (the round trip), the statistics line, `rtt min/avg/max/mdev` | One of three hosts has a different address from the picture: find the one that does not reply, and give it the right address |
| 1.3 Loopback stays inside the host | `127.0.0.1` answers even with the cable out, because it is the host itself | Loopback is off on one host, so it cannot reach itself: turn `lo` on |
| 1.4 A link that is down | An interface keeps its address when its link is down: no signal shows as `NO-CARRIER`, and turned off shows as no `UP` | Two hosts, one interface off: find which end |
| Task | Two hosts with nothing set up, and one interface off: give both addresses, and ping each way | |

### 2. Ethernet and ARP

New commands: `man` (2.1; chapter 1 only shows that the manual is there), `tcpdump` (2.2), `ip neigh` (2.3).
**Online**, from [chapters/ethernet-arp.md](chapters/ethernet-arp.md).

Relies on: addresses, `ip addr` and `ip addr add` (1.1), ping, echo request and echo reply (1.2), turning an
interface on and off (1.3), `ip link` (1.4).

2.1 is the guide's one short lesson on reading a manual page. The owner put it here on 2026-12-27, before
`tcpdump`, whose manual is hard to use without help. It reads a page of a command that the learner knows.

| Lesson | The idea | Fix step |
|---|---|---|
| 2.1 Find an answer in the manual | A manual page is for searching, not for reading through: SYNOPSIS shows how to write the command, OPTIONS says what each part does, and the rest can be skipped | A host has a wrong address beside the right one: find in `man ip-address` how to take an address away |
| 2.2 Frames carry hardware addresses | A frame has a source and destination MAC; `tcpdump -e` shows them | A host sends pings with an IP address that no host has: read from the frames which host it is, and turn its `eth0` off |
| 2.3 ARP asks who has an address | Before the first ping, the host asks the whole link for the MAC | A host's ARP entry is wrong (a static entry): remove it |
| 2.4 Watching a ping in tcpdump | One ping is an ARP request, an ARP reply, an echo request and an echo reply | The replies never arrive: tcpdump at both ends shows that they go to another host's MAC |
| 2.5 Two hosts with one address | Every host that has the address answers for it. Linux keeps the first answer, so which host gets the packets is a matter of speed | Find and fix the duplicate |
| Task | Capture a ping in a file, with the option that tcpdump's manual gives, and name each frame | |

### 3. Addresses and subnets

New commands: none. It reads the prefix in the output of `ip addr`; `ip route` comes in 5.1. **Online**, from
[chapters/subnets.md](chapters/subnets.md).

Relies on: addresses, `ip addr` and `ip addr add` (1.1), ping and its output, including `ttl` (1.2), `ip link` (1.4),
reading a manual page and `ip addr del` (2.1), frames and `tcpdump` (2.2), ARP (2.3).

Tried in the guest: a host with `/16` among hosts with `/24` still reaches them all, both ways, so 3.1's fault is the
other way round. 3.4 says in one sentence what a router is, and leaves the gateway to 5.2.

| Lesson | The idea | Fix step |
|---|---|---|
| 3.1 The prefix says who is local | `/24` means the first 24 bits name the network. Only addresses with the same network part are local | A host with `/24` where the others have `/16`: requests reach it, and it cannot reply |
| 3.2 Smaller subnets | `/25`, `/26`, `/30`: how many hosts fit | One of three hosts on a link is in the other `/25`: give it a free address in the right one |
| 3.3 Network and broadcast addresses | The first and last address of a subnet are not for hosts | A host was given the broadcast address of a `/27`: work out which address that is, and give the host another |
| 3.4 Same subnet, or through a router? | The host compares the destination with its own prefix. For an address that is not local, it asks ARP for the router's hardware address | A wrong prefix, `/16`, makes a server behind the router look local |
| Task | Plan addresses for three links of different sizes. Then find in the manual the sign that lets Linux work out the broadcast address | |

### 4. Switches and broadcasts

New commands: `bridge link`, `ip link set … master` and `nomaster` (4.1), `bridge fdb` (4.2), `bridge -d link` and
`bridge link set` (4.3), `ip link set … type bridge stp_state` (4.4). **Online**, from [chapters/switches.md](chapters/switches.md).

Relies on: addresses and `ip addr` (1.1), ping and its output, including `ttl` (1.2), turning an interface on and off
(1.3), `ip link` (1.4), reading a manual page (2.1), hardware addresses, frames and `tcpdump` (2.2), ARP and `ip neigh`
(2.3), what a router does with a frame and with `ttl` (3.4).

Tried in the guest: the switch is a host of the scenario with a bridge in it, so the learner has a tab for it, and the
shared format is unchanged. A loop is safe when its cables are slow: 0.1 seconds for each frame, and three frames at most. The plan's steps
"Read the table" and "Count who sees a broadcast" changed nothing that a check could see, so 4.2 and 4.3 have other ones.

| Lesson | The idea | Fix step |
|---|---|---|
| 4.1 A switch joins several hosts | A switch passes frames between its ports and changes nothing in them, so `ttl` stays as it is. The labs' networks are Linux bridges, one per network | One box holds two switches, and a host's port is on the wrong one |
| 4.2 A switch learns where hosts are | The forwarding table fills as frames arrive, from the address of the sender | A strange host is on the switch: find its port in the table, and turn the port off |
| 4.3 Broadcasts reach everyone | ARP requests are flooded; replies are not | The switch sends no broadcasts to one port: that host can ask others, and nobody can ask for it |
| 4.4 A loop between two switches | Without STP a loop floods forever | Both ends of one cable are in the same switch: turn STP on, or turn one of the two ports off |
| Task | Four hosts and a switch with three faults: make every pair reach each other. Then find in the manual the setting that keeps two ports apart | |

---

## Part 2: Between networks

Project (optional): **Connect two branch offices.** **Online**, from [projects/branch-offices.md](projects/branch-offices.md). A shop with a line to the internet, and a new
depot with a router of its own, joined over a line, in five steps on one network: plan two networks beside one that is in use; the ways there and back, past an old route; one line
to the internet for both; a firewall rule for one tablet that counts what it stops (its word is only in the manual); and a fault to find, a router that translates between the offices. It relies on chapters 1 to 10.

Practice (optional): **Find the fault.** **Online**, from [practice/find-the-fault.md](practice/find-the-fault.md). A lesson says roughly where to look, and a real problem does not. The
page breaks a network that the learner knows, with one of several faults chosen at random, and says only what
does not work. The learner checks in a fixed order: link, address, route, forwarding, firewall, name. Every
fault is one that a lesson of Parts 1 and 2 taught. Reset brings the same fault back, and Another fault gives a
new one. One network of seven hosts, 14 faults, and hints that look at the network as it is.

### 5. Routers and forwarding

New commands: `ip route` (5.1), `ip route add` and `ip route replace` (5.2), `traceroute` (5.3), `sysctl`
(5.4). **Online**, from [chapters/routers.md](chapters/routers.md).

Relies on: addresses, `ip addr` and `ip addr add` (1.1), ping and its output, including `ttl` (1.2), a
link that is down (1.4), reading a manual page (2.1), tcpdump (2.4), prefixes and "same subnet or
through a router?" (3.1, 3.4). 5.3 first explains that each router takes one off the TTL; 5.4 uses that.

| Lesson | The idea | Fix step |
|---|---|---|
| 5.1 A router joins two networks | A router knows each network that it has an address on: Linux adds that route by itself | The router has no address on one of its three networks |
| 5.2 The default gateway | Anything not local goes to the gateway, which must be on the host's own network | A host has no gateway: give it the right one of the router's three addresses |
| 5.3 traceroute shows each router on the way | Each router on the path answers once, in order | Read a trace to find where a path goes wrong (a route sends traffic the long way) |
| 5.4 Why can't r1 reach r4? | A router forwards only when forwarding is on; packets addressed to the router itself still get a reply | r3 has every route but does not forward |
| 5.5 When only one side has a route | A ping needs a route there and a route back | r3, on the way, has no route back to r1's network |
| Task | Three networks, two routers: set the gateways and routes, and turn forwarding on, so that both hosts reach each other. Then find one `ip route` command in the manual | |

### 6. Routing tables

New commands: `ip route get` and `ip route del` (6.1), `metric` in `ip route add` (6.2). New words: metric (6.2), routing loop
(6.3), summary (6.4). `blackhole`, a route that drops packets, is the answer of the task's manual question. **Online**, from
[chapters/routing-tables.md](chapters/routing-tables.md).

Relies on: addresses and `ip addr` (1.1), ping and its output, including `ttl` (1.2), turning an interface on and off (1.3),
reading a manual page (2.1), prefixes and where a network begins (3.1, 3.2), `ip route` and its output (5.1), the default gateway,
`ip route add` and `ip route replace` (5.2), traceroute, its options and the TTL (5.3), and a route back (5.5).

Tried in the guest: a router drops a packet that it has sent itself when the packet comes back, so a loop shows only in a trace that
starts outside it. For ping, Linux also prints a line about a shorter way (`Redirect Host`) when a router sends a packet back out of the
interface where it came in; the scenarios turn that off, because no lesson explains it.

| Lesson | The idea | Fix step |
|---|---|---|
| 6.1 When several routes fit | A `/24` route beats a `/16` route and the default route | The server's network has moved, and an old route for it still points to the other router |
| 6.2 Several routes to one place | With the same prefix, the lowest metric wins, and the other route is a backup | The backup route has the better metric |
| 6.3 A packet that nobody can deliver | Two routers point at each other until TTL runs out | Four routers in a line: find the loop with traceroute, and then which of its two routers is wrong |
| 6.4 How far does a route reach? | One `/22` instead of four `/24`s | A summary that covers a network it should not |
| Task | Route five networks with as few routes as possible: a summary, and an exception with a longer prefix. Then find in the manual the word for a route that drops packets silently | |

### 7. ICMP, TTL and packet size

New commands: `ping -s`, `ping -M do` and `ip link set … mtu` (7.3), `nft list ruleset` and `nft delete table ip NAME` (7.4). Shown, and not
needed later: `ping -t` and the setting `net.ipv4.ip_default_ttl` (7.2). New words: ICMP message (7.1), MTU, header, fragment and DF (7.3),
firewall and path MTU discovery (7.4). New messages: `Destination Port Unreachable` and `Redirect Host`, in one sentence each (7.1), `Frag needed and DF set`
and `message too long` (7.3). The option `--mtu` of traceroute is the answer of the task's manual question. **Online**, from
[chapters/icmp-mtu.md](chapters/icmp-mtu.md).

Relies on: `ip addr` (1.1), ping and its output, the echo request and echo reply (1.2), turning an interface on and off (1.3), `ip link` (1.4),
reading a manual page (2.1), tcpdump (2.2, 2.4), ARP (2.3), `ip route` (5.1), `ip route add` (5.2), traceroute and the TTL (5.3), `sysctl` (5.4), a route
back (5.5), and the messages `Destination Net Unreachable` (6.1) and `Time to live exceeded` (6.3).

Tried in the guest: a host remembers the MTU that a router told it for ten minutes, and then the same ping prints another line. The scenarios set that time to
0 (`net.ipv4.route.mtu_expires`), and 7.3 says so. An interface silently drops a packet that is bigger than its own MTU, so both ends of a link need the same
one. When `net.ipv4.icmp_ratelimit` is 0, Linux sends no `Net Unreachable` for a second after another message, so leave it as it is where a lesson needs that message.
Chapter 10 can build on 7.4, which shows one rule of a firewall, and leaves the words around it to chapter 10.

| Lesson | The idea | Fix step |
|---|---|---|
| 7.1 When a packet does not arrive | The router that drops a packet tells its sender why: unreachable and time exceeded, in ping and in tcpdump | A reply is lost, so the message goes to the server: read there which router sent it, and give that router its route |
| 7.2 What a reply's TTL tells you | The start, less the TTL in the reply, is the number of routers on the way back | The server starts its packets with 3, so only the routers get its replies |
| 7.3 When a packet is too big | A packet with its headers has to fit the MTU. If not, it is split, or refused with "frag needed" | One router's interface has an MTU of 1000 on a link that carries 1500 |
| 7.4 A narrow link behind a firewall | Path MTU discovery fails when ICMP is blocked | Two routers have a firewall: find the one that drops the message, and take its rule away |
| Task | Find the smallest MTU on a path with three narrow links, and give it to the pc. Then find in the manual the option of traceroute that does this by itself | |

### 8. DHCP and DNS

New commands: `dhclient -v` and `-r`, `pgrep -a` and `dnsmasq` (8.1), `cat`, `sed -i s/OLD/NEW/ FILE` and `pkill` (8.2), `dig NAME` and `echo LINE > FILE` (8.3),
`dig @SERVER`, `dig +trace` and `unbound` (8.4). New words: DHCP and lease (8.1), DHCP option (8.2), DNS, resolver and record (8.3), delegation, recursive and authoritative (8.4), the
TTL of an answer (8.5). New messages: `No DHCPOFFERS received` (8.1), `Temporary failure in name resolution`, `NOERROR` and `NXDOMAIN` (8.3), `SERVFAIL` (8.4). The option `-x` of dig is
the answer of the task's manual question. **Online**, from [chapters/dhcp-dns.md](chapters/dhcp-dns.md).

Relies on: `ip addr` and an address that stays `forever` (1.1), ping and its output (1.2), a prefix (3.1), the broadcast address (3.3), reading a manual page (2.1), hardware addresses (2.2), `ip route` (5.1),
the default gateway (5.2), forwarding (5.4), and the TTL of a packet (5.3, 7.2).

Tried in the guest: dhclient, dnsmasq, unbound and dig together need 10 MB more in the guest, in a compressed image. A host that has a lease does not take a new gateway until it gives the address back (`dhclient -r`).
A resolver keeps a failure for five seconds. dnsmasq names itself as the gateway and the resolver when its file names nobody. The page's terminal has no editor, so files are changed with `sed -i` and `echo`; a scenario puts such a file in
a folder of `private_dirs`, because `sed -i` cannot replace a file that is mounted by itself.

8.5 was added on 2026-12-28. DNS calls the seconds that an answer may be kept its TTL, the word that 1.2 and 5.3
use for the number of routers left to pass. 8.5 says that the two are different.

| Lesson | The idea | Fix step |
|---|---|---|
| 8.1 A host without an address | DHCP discover, offer, request, acknowledge, and an address on loan | The DHCP server of one of two networks does not run |
| 8.2 Can the pc leave its network? | DHCP hands out the address, prefix, gateway and DNS server | The server hands out its own address as the gateway |
| 8.3 Who knows the address of a name? | A host asks its resolver; `dig` shows the answer | A host asks the router for names |
| 8.4 Ask the server at the top | Recursive and authoritative servers | A delegation points at the shop's old server |
| 8.5 A name gets a new address | A resolver keeps an answer for as long as the answer allows, so a change takes time to reach everyone. `dig` shows the seconds that are left | A server has moved to a new address, and one host, which asks another resolver than the rest, still goes to the old one: find where the old answer is kept, and clear it |
| Task | Bring up a small network where every host gets its address and resolves names. Then find in the manual the option of dig that asks for the name of an address | |

### 9. Address translation

New commands: `nft add rule ip nat postrouting oifname … masquerade` and `nft flush chain ip TABLE CHAIN` (9.1), `tcpdump -i any` and `nft add rule ip TABLE CHAIN ip saddr ADDRESS accept`
(9.2), `wget -qO - ADDRESS`, `nft add rule ip nat prerouting iifname … tcp dport … dnat to …` and `tcpdump -q` (9.3). New words: private address, address translation or NAT, source address and
destination address (9.1), port forward (9.3). New messages: `Connection refused` and `Connection timed out` of wget (9.3). The word `redirect` of nft is the answer of the task's manual question.
**Online**, from [chapters/nat.md](chapters/nat.md).

Relies on: `ip addr` (1.1), ping and its output (1.2), reading a manual page (2.1), tcpdump (2.2, 2.4), `ip route` (5.1), the default gateway and `ip route add` (5.2), a route back (5.5), the message
`Destination Net Unreachable` (6.1, 7.1), and a firewall with its table, chain and rule, `nft list ruleset` and `nft delete table` (7.4).

Tried in the guest: BusyBox has a web server, `httpd`, and `wget`, so the chapter needs no new program. Debian's BusyBox crashes when `wget` gets the option `-T`. A visitor that gets no answer gives up after three
seconds with `net.ipv4.tcp_syn_retries` set to 1. A port forward names the interface where visitors come in, or it also catches
what the office sends to web servers outside.

The learner adds rules to lists that are there, and empties a list. Chapter 10 makes tables and chains, takes one rule away, and teaches the order of rules. `policy drop` has one sentence in 9.2, and that the first
rule that fits counts has one in a hint of 9.3.

| Lesson | The idea | Fix step |
|---|---|---|
| 9.1 Can the office reach the internet? | Nobody on the internet has a route to a private address. Masquerade puts the router's own address in its place | The rule names the interface on the office's side |
| 9.2 A server blocks one address | For everybody outside, all hosts behind the router are one address: tcpdump on both sides of it | A server's list of guests has the address that the pc sees on itself, and two routers translate |
| 9.3 A visitor asks for the office's web page | A port forward rewrites the destination, and leaves the source as it is | The port forward sends visitors to the printer |
| Task | Give an office internet access and publish one web server. Then find in the manual the word that sends a packet to another port of the router itself | |

### 10. Firewalls

New commands: `nft add rule ip TABLE CHAIN tcp dport PORT drop`, `nft -a list ruleset` and `nft delete rule ip TABLE CHAIN handle NUMBER` (10.1), `nft insert rule`, also with `handle NUMBER` (10.2),
`ct state established,related accept` (10.3), `iifname lo accept` and `icmp type echo-request accept` (10.4). New words: handle (10.1), connection tracking and state (10.3), default drop (10.4). No new messages. The option `-c` of nft is the answer
of the task's manual question. **Online**, from [chapters/firewalls.md](chapters/firewalls.md).

Relies on: loopback (1.3), ping and its output (1.2), reading a manual page (2.1), tcpdump (2.2, 2.4), a prefix (3.1), forwarding (5.4), a narrow link and `Frag needed` (7.3, 7.4), a firewall with its table, chain and rule, `nft list ruleset` and
`nft delete table` (7.4), `nft add rule` and `nft flush chain` (9.1), `tcpdump -i any`, `ip saddr ADDRESS accept` and the router's note about each conversation (9.2), `wget -qO - ADDRESS`, ports, `Connection refused` and `Connection timed out` (9.3).

Tried in the guest: a new list, and a new policy for a list, need braces, semicolons and quotation marks, so the networks bring the lists, and the learner types only rules. tcpdump sees a packet before the list for `hook input` does. A host with
*policy drop* also drops what it sends to 127.0.0.1. With `ct state established` and without `related`, short web pages pass a narrow link and long ones stop. The guest has the kernel module for `reject`, which 13.4 needs; no lesson before that names the word.

| Lesson | The idea | Fix step |
|---|---|---|
| 10.1 A firewall on the way | A list for *hook input* is for packets to the host itself, and one for *hook forward* for packets that it passes on. One rule is taken away by its handle | A router drops the port of the page for everybody, and not that of the page for the staff |
| 10.2 Two rules for one host | The first rule that accepts or drops a packet decides, not the more exact or the newer one | The rule for the office stands below the one that drops the port, and a stolen laptop must stay out |
| 10.3 An office that lets nobody in | A reply is a packet of its own. The state of its conversation lets it in | A shop's own firewall drops the answers that the shop asked for |
| 10.4 Only what is on the list | Default drop: everything that should work needs a rule, also what a host sends to itself | A router's list does not name the pings of a monitor |
| Task | Write a firewall for a small server, with a long page behind a narrow line. Then find in the manual the option of nft that only looks for mistakes | |

### 11. IPv6

The owner agreed on 2026-12-27 to a fuller chapter: a first lesson on reading an address, and 11.5 to 11.7. **Online**, from [chapters/ipv6.md](chapters/ipv6.md).

New commands: `ip -6 addr` (11.1), `ping -c 1 ADDRESS%INTERFACE` (11.2), `ip -6 neigh` and `bridge link set dev INTERFACE mcast_flood on` (11.3), `ip -6 route`, `ip route add default via` with an IPv6 address, and the setting `net.ipv6.conf.all.forwarding` (11.4),
`tcpdump -n -c 1 ip6 multicast` (11.5), `dig NAME AAAA` and `ip -6 route del default` (11.6), `wget -qO - [ADDRESS]`, `nft add rule inet TABLE CHAIN iifname INTERFACE ct state new drop` and `icmpv6 type echo-request drop` (11.7).
New words: group and `::` (11.1), link-local address (11.2), neighbour discovery and multicast (11.3), global address (11.4), router announcement (11.5), AAAA record (11.6), and the families `ip`, `ip6` and `inet` of a table (11.7). New messages:
`Destination unreachable: Address unreachable` (11.1, 11.2) and `Destination unreachable: No route` (11.6). The setting `use_tempaddr` is the answer of the task's manual question.

Relies on: `ip addr`, `ip addr add` and the line `inet6` (1.1), ping and its output (1.2), loopback (1.3), reading a manual page and `ip addr del` (2.1), hardware addresses and tcpdump (2.2, 2.4), ARP, `ip neigh` and `ip neigh del` (2.3), a prefix (3.1), a switch with `bridge -d link` and `bcast_flood` (4.3), `ip route` (5.1), the
default gateway and `ip route add` (5.2), `traceroute` (5.3), `sysctl` and forwarding (5.4), a route back (5.5), `metric` (6.2), DHCP (8.1), `cat`, `sed -i` and `pkill` (8.2), `dig`, a record, `dnsmasq` and `echo LINE > FILE` (8.3), private addresses and address translation (9.1), `wget` and `Connection timed out` (9.3), and nft's rules, lists, handles, states and hooks (chapter 10).

Tried in the guest: the shared scenario format knows IPv4 only and stays as it is, so each host of these scenarios has a file `/etc/lab/ipv6`, and a service sets up what stands in it. BIRD, which is in the guest, sends router announcements. It takes the network from the address of the interface, so a router
with a wrong address announces a wrong network. A pc on two networks sends a ping to a link-local address out of its first interface. A switch port without `mcast_flood` stops IPv6, and IPv4 goes on. A firewall that drops every ICMP message of IPv6 stops all of IPv6. BusyBox's wget tries only one address of a name.

| Lesson | The idea | Fix step |
|---|---|---|
| 11.1 Read an IPv6 address | An address is eight groups of hexadecimal digits, `::` stands once for groups of zeros, and the first half usually names the network (`/64`). IPv4 has too few addresses for every host | A server got the address on its label with `::` in the wrong place: write the right one |
| 11.2 Hosts that nobody gave an address | Every interface has an `fe80::` address, which works on its own link only, so the interface has to be named | A file names the store's address with the wrong interface |
| 11.3 The first packet to a server | Neighbour discovery replaces ARP. The question goes to a group: multicast, in two sentences | A switch sends nothing for groups to the printer's port, so only IPv4 finds the printer |
| 11.4 To another network | IPv6 has a list of routes and a setting for forwarding of its own, and they work as for IPv4 | A router on the way has no IPv6 route back |
| 11.5 A pc that nobody set up | The router announces the network, and each host makes its own address from that, without DHCP | The router has an address of the wrong network, and announces that one |
| 11.6 One name, two addresses | Most hosts have both, and a name can lead to either: which one is used, and what happens when one is broken | A name leads to an old IPv6 address that has no route, while IPv4 works |
| 11.7 Can a visitor reach the pc? | Hosts have addresses that everyone can reach, so the firewall protects them, not NAT. A table of the family `ip` does not see IPv6 | A rule against pings drops all ICMPv6, so the hosts no longer find each other |
| Task | Give two offices IPv6 as well, from a plan of addresses. Then find in the manual the setting that gives a host addresses with a random second half | |

---

## Part 3: Connections

Project (optional): **Find out why a download is slow.** **Online**, from [projects/slow-download.md](projects/slow-download.md). A client, a server and three links, one
of which has loss and one a long delay: measure, find both, and put a relay where it keeps them apart. Then say how fast the download will be when the server moves
further away, find the one window of three that holds it back, and tell a slow first byte from a slow link. The word `time_starttransfer` of curl's `-w` is the answer that only the manual has.

Practice (optional): **Find the fault, with programs.** **Online**, from [practice/find-the-fault.md](practice/find-the-fault.md). The same as at the end of Part 2, with one more
step at the end: is the program there, does it listen, and does it read what arrives?

### 12. Ports and UDP

New commands: `echo TEXT | nc -u -w 1 ADDRESS PORT` and `tcpdump -n udp` (12.1), `ss -lun`, `ss -lunp`, `ss -ltn` and `dig +short` (12.2), `nft add rule ip TABLE CHAIN udp dport PORT accept` (12.3), and tcpdump's filter words `host`, `port`, `src`, `dst`, `and`, `or` and `not` (12.4).
New words: port in full, UDP (12.1), to listen (12.2), filter (12.4). In the output of ss: `UNCONN`, `LISTEN`, `Recv-Q`, `Send-Q`, `Local Address:Port`, `Peer Address:Port`, `Process` and `users:` (12.2). New messages: `communications error to ADDRESS#53: connection refused` (12.2) and the same with
`timed out` (12.3) of dig, and `udp port N unreachable` of tcpdump (12.2). The word `portrange` is the answer of the task's manual question. **Online**, from [chapters/ports-udp.md](chapters/ports-udp.md).

Relies on: loopback (1.3), reading a manual page (2.1), tcpdump (2.2, 2.4), ICMP messages and `Destination Port Unreachable` (7.1), `cat`, `sed -i` and `pkill` (8.2), `dig`, `dnsmasq` and `echo LINE > FILE` (8.3), `dig @SERVER NAME` (8.4), `nft flush chain` (9.1), `tcpdump -i any` (9.2), `wget -qO - ADDRESS`, `tcpdump -q`, ports in one paragraph,
`Connection refused` and `Connection timed out` (9.3), `nft list ruleset`, `nft add rule` with `dport` and `hook forward` (10.1), and `policy drop` (10.3, 10.4).

Tried in the guest: BusyBox's `nc` has no option for UDP, so the guest has netcat-openbsd in its place. nc with UDP prints nothing, whether the message arrives, is dropped, or comes to a port where nobody listens; dig says it. The programs that listen are started by `lab-listen` with socat, because
they have to answer everybody, and ss shows them under names of their own. Both programs together make the guest 0.2 MB larger.

| Lesson | The idea | Fix step |
|---|---|---|
| 12.1 Two programs on one host | An address finds the host; a port finds the program. The text of a message counts for nothing, and the sender has a port too | A thermometer sends to the port of another program: read the port with tcpdump |
| 12.2 Who is listening? | A program listens at an address and a port. `ss -lun` shows both | A name server listens only at 127.0.0.1, and has to keep that address too |
| 12.3 An alarm for the guard | A message sent is not a message received, and UDP does not say so | Messages vanish between two routers: a rule lets in TCP for the port, and they are UDP |
| 12.4 Two tills on one line | A filter keeps the packets you ask for: `host`, `port`, `and`, `not`. A port fits both directions | One of three tills sends to a wrong port on a busy line: write the filter that shows only its packets, and let the program listen at that port too |
| Task | Send a message from an office to a program in a depot: find its port, let it listen where others can reach it, and open the firewall. Then find in the manual the word for many ports in a row | |

### 13. TCP connections

13.2 and 13.5 were added on 2026-12-28. 14.2 relies on the numbers of 13.2, and 13.5 on connection state
(10.3). The lessons say in a sentence that the repeated lines of 13.2 are TCP trying again (14.2). **Online**, from [chapters/tcp-connections.md](chapters/tcp-connections.md).

New commands: `tcpdump -n tcp`, `nc -v` and `nc -N` (13.1), `tcpdump -n -r FILE` (13.2), `ss -tan` and `ss -tanp` (13.3), `reject` in a rule of nft (13.4), and `ss -tno` (13.5).
New words: connection, flags, SYN, ACK, reset (13.1), sequence number (13.2), state of a connection, FIN (13.3), reject (13.4), keepalive (13.5). In tcpdump: `Flags` with `S`, `.`, `P`, `F` and `R` (13.1), `seq` and `ack` (13.2), and `win` and `options [mss 1460]` in a sentence each (13.1), for chapter 15. In ss: `ESTAB`,
`SYN-SENT`, `CLOSE-WAIT`, `TIME-WAIT`, `FIN-WAIT-1` and `-2`, `LAST-ACK` (13.3) and `timer:(keepalive,...)` (13.5). New messages of `nc -v`: `succeeded!`, `failed: Connection refused` (13.1) and `timed out: Operation now in progress` (task). The setting `tcp_keepalive_time` is the answer of the task's manual question.

Relies on: reading a manual page (2.1), tcpdump (2.2, 2.4), `sysctl` (5.4), ICMP messages (7.1), headers and the MTU (7.3), `cat`, `sed -i` and `pkill` (8.2), `echo LINE > FILE` (8.3), `nft flush chain` (9.1), `wget -qO - ADDRESS`, `Connection refused` and `Connection timed out` (9.3), `nft -a list ruleset` and `nft delete rule` (10.1),
`nft insert rule` (10.2), connection state (10.3), `policy drop` (10.4), `nc` and a sender's own port (12.1), `ss -ltnp` and its columns (12.2), and tcpdump's filters (12.4).

Tried in the guest: whoever starts tcpdump in the middle of a connection gets other numbers, so 13.2 reads recordings. Time stamps, selective acknowledgement and the window scale are off in these networks, or the lines of tcpdump would be too long for a phone. They stay on in chapter 15, but not in 15.2.
socat turns keepalive on (`keepalive,keepidle=N,keepintvl=N,keepcnt=N`), and each host has its own `nf_conntrack_tcp_timeout_established`, which can be five seconds. With `nf_conntrack_tcp_loose` at 0, a firewall does not pick a connection up in its middle.

| Lesson | The idea | Fix step |
|---|---|---|
| 13.1 An order over TCP | Three packets open a connection, and then comes the text: SYN, SYN-ACK, ACK in tcpdump | One of two programs listens at another port than the one that the tills use: read the reset |
| 13.2 Two orders, one connection | Each end numbers the bytes that it sends, and the other end says which byte it expects next: `seq`, `ack` and `length` in tcpdump | The last of three messages does not arrive: read from the numbers which bytes are missing, and let the sender go on from the right one |
| 13.3 After the order | Each end closes its own half. `ss -tan` shows ESTAB, TIME-WAIT, CLOSE-WAIT and others | One of three programs never closes: find it by its state |
| 13.4 Reject in place of drop | A timeout and a refusal look different, and the packets say who refused | One of two routers rejects: find it, and add a rule above `reject` |
| 13.5 After a power cut | TCP sends nothing while nobody speaks, so one end can keep a connection that the other end, or a firewall between them, has given up. Keepalive asks now and then whether the other end is still there | A firewall forgets a quiet connection: turn keepalive on, and let it ask before the firewall forgets |
| Task | Get through a firewall that drops to a program at another port, and name every packet of the connection. Then find in the manual the setting for the time before the first keepalive | |

### 14. Loss and retransmission

**Online**, from [chapters/tcp-loss.md](chapters/tcp-loss.md).

New commands: `ping -i SECONDS`, `tc qdisc show`, `tc qdisc del dev INTERFACE root` and `tc qdisc replace dev INTERFACE root netem loss PERCENT` (14.1), and `tcpdump -ttttt` (14.3).
New words: netem (14.1), retransmission (14.2), retransmission timeout (14.3). In tc: *qdisc*, *noqueue*, *netem*, *root*, *refcnt*, *limit* and *loss* in a sentence each (14.1), for chapter 25. In tcpdump: a repeated `ack` (14.2), and `sack 1 {…}` in a sentence (14.2). In ss: `timer:(on,…)` (14.3). The setting `tcp_retries2` is the answer of the task's manual question.

Relies on: ping's statistics and `-q` (1.2, 2.1), reading a manual page (2.1), tcpdump (2.2, 2.4), the default route (5.2), `sysctl` (5.4), `cat` (8.2), `echo LINE > FILE` (8.3), address translation (9.1), tcpdump's filter word `host` (12.4), a connection and its flags (13.1), `tcpdump -r`, `seq` and `ack` (13.2), and `ss -tno` (13.5).

Tried in the guest: `ss -ti` shows *retrans:0/1* among about thirty other words, so 14.2 counts retransmissions in recordings of tcpdump. Lesson 15.3 brings `ss -ti` in, and explains each of its words.
`ct original packets N drop` in a rule of nft, with `nf_conntrack_acct` at 1, loses the same packet of a connection each time. Linux puts small packets together when it sends them again, unless they are as large as the other end allows.

| Lesson | The idea | Fix step |
|---|---|---|
| 14.1 200 requests over a bad link | ping counts a loss in either direction, and only many requests show how much gets lost. netem loses packets on purpose | A forgotten setting of netem on one of two routers: find it with ping, and take it away |
| 14.2 The second of six packets | The other end repeats its `ack`, and TCP sends only the missing packet again | One of three cables loses many packets: count the retransmissions |
| 14.3 A message without an answer | Without an answer TCP waits, and each wait is twice as long as the one before | A radio is on for one second: work out when the next try comes |
| Task | Measure the loss of three lines, and send over the best one. Then find in the manual the setting for how often TCP tries | |

### 15. Throughput and congestion control

**Online**, from [chapters/tcp-throughput.md](chapters/tcp-throughput.md).

New commands: `iperf3 -c ADDRESS -t SECONDS` (15.1), `iperf3 … -w SIZE` and `ss -ti` (15.3), `iperf3 … -C NAME`, `sysctl net.ipv4.tcp_congestion_control` and `sysctl -w` for the same setting (15.4).
New words: Mbit/s, throughput (15.1), window (15.2), round trip (15.3), congestion, congestion window, slow start, congestion control, CUBIC, BBR (15.4). In tc: *tbf*, *rate*, *burst* and *lat* in a sentence each (15.1), for chapter 25. In tcpdump: `win` in full, and the window scale in a closed list (15.2). In ss: *Recv-Q* at a connection (15.2), and every word of `ss -ti` (15.3). The option `-R` of iperf3 is the answer of the task's manual question.

Relies on: ping's times (1.2), reading a manual page (2.1), the MTU (7.3), `sysctl` and `sysctl -w` (5.4, 7.2), `cat`, `sed -i` and `pkill` (8.2), `echo LINE > FILE` (8.3), ports and their programs (12.1, 12.2), a connection, its flags and `win` (13.1), `tcpdump -r`, `seq` and `ack` (13.2), `ss -tan` and `ss -tanp` (13.3), `tc qdisc show` and `tc qdisc del` (14.1), retransmission (14.2), and the retransmission timeout and `-ttttt` (14.3).

15.2 was added on 2026-12-28, because 15.3 divides by the round-trip time a window that no lesson had
explained. tcpdump prints `win` before the scale factor from the opening packets (`wscale`) is applied. So 15.2 has the factor turned off, and 15.3 reads the window in bytes with `ss -ti`.

Tried in the guest: with `netem loss`, CUBIC and BBR differ clearly in some runs of four seconds and hardly in others. 15.4 drops one packet of 32 by its IP number, and the difference is there every time. `ss -ti` needs the kernel modules `inet_diag` and `tcp_diag`.

| Lesson | The idea | Fix step |
|---|---|---|
| 15.1 Three links to the server | Throughput is what arrives per second, and the slowest link decides it | A router holds back what it sends to the server: find the link by measuring, and take the limit away |
| 15.2 A printer without paper | The receiver says how much more it has room for: the window, `win` in tcpdump. At 0 the sender waits, although nothing is wrong with the network | One of three programs hangs: find `win 0`, and the program that does not read |
| 15.3 A near server and a far one | At most one window goes over in each round trip | Work out the window for a speed over a long way, and set it |
| 15.4 Three of a hundred packets | The sender's own window. CUBIC takes a loss for a full link, and BBR measures how much the link carries | Maps come slowly to a ship: choose the congestion control, on the host that sends |
| Task | Find what holds a copy back: a limit on a router, and behind it a small window. Then find in the manual the option that turns a measurement around | |

### 16. HTTP and TLS

New commands: `curl`, `curl -v` and `curl -H LINE` (16.1), `tcpdump -A`, the filter word `greater`, `nginx -s reload`, and in hints `nginx -t` and `nginx` (16.2), `curl -k`, `openssl s_client -connect NAME:443`, `openssl x509 -noout -subject -issuer -in FILE` and `ls` (16.3), `openssl req -new`, `openssl x509 -req`, `openssl x509 -dates` and `date`
(16.4), a line with `noproxy` in `/root/.curlrc`, and `echo LINE >> FILE` (16.6), `curl -L` (16.7), `lab-ws` (16.8, 16.9), `openssl ecparam -genkey`, `openssl req -x509` and `cp` (task). New words: HTTP, request, response, header line, status (16.1), layer, OSI model, layer 2 and layer 3 switch (16.2), certificate, TLS, HTTPS, key, certificate authority, chain,
self-signed (16.3), proxy, reverse proxy, layer 7 load balancer (16.5), forward proxy (16.6), redirect (16.7), WebSocket, protocol (16.8), tunnel (16.9). The option `-checkend` is the answer of the task's manual question. **Online**, from [chapters/http-tls.md](chapters/http-tls.md).

Relies on: the envelope and tcpdump (2.2), `ip neigh` (2.3), the default gateway (5.2), `cat`, `sed -i` and `pkill` (8.2), a name server and `echo LINE > FILE` (8.3), address translation (9.1), a port forward (9.3), ports and `ss -ltn` (12.1, 12.2), filter words (12.4), a TCP connection (13.1), and keepalive (13.5). Nothing of chapters 14 and 15.

Tried in the guest: nginx is the web server, the server for HTTPS, the redirect and the reverse proxy; tinyproxy is the forward proxy, because nginx takes no `CONNECT`. Each takes about 1 MB. nginx tries the next server by itself, so the labs set `proxy_next_upstream off` and `max_fails=0`. An RSA key takes 24 seconds, so every key is an elliptic-curve
one (0.3 to 0.6 seconds). `lab-cert` in the guest makes the keys and certificates when a network is built, so no key stands in the repository. The guest's clock goes on from the time when the machine was saved, so these certificates are good on any day, and one that ended on 1 April 2025 has always expired. curl reads `/root/.curlrc`
at each command. The table of 16.7, "Where you meet this again", is in the chapter's document, with what was checked for each service.
nginx cannot be a WebSocket server, and curl 7.88 can only make the first request. So 16.8 and 16.9 bring a small client and server of the course's own, `lab-ws` and `lab-live` (12 KB, `site/ws-tools/`, built from `spike/v86/guest/ws/` by `build-ws-tools.sh`), which only their pages load.

| Lesson | The idea | Fix step |
|---|---|---|
| 16.1 Two web sites, one address | A request and a response with `curl -v`. The address finds the web server, and the line *Host* finds the site | A display asks for a name that leads to the server and that no site there has |
| 16.2 One request, four layers | A web page travels as HTTP text (layer 7) inside a TCP segment (4) inside an IP packet (3) inside a frame (2), and each layer says in its own way who it is for. A switch reads layer 2, and a router layer 3 | A page does not load, although ping works: go up from layer 2. The web server listens at another port |
| 16.3 Is this the bank? | A certificate proves a name only if somebody that the client trusts has signed it: the chain from the server to a trusted root | The server sends a self-signed certificate, and has a signed one, and one for another name |
| 16.4 When the check fails | Signed, good today, for this name: the error says which of the three failed. A certificate comes from a request that a CA signs | The certificate has ended: sign the request again, and let nginx read it |
| 16.5 A proxy in front of the server | A reverse proxy makes a connection of its own to the server. So the server sees the proxy's address, and the proxy can share the work between servers | Every second request fails with 502: find the server behind the proxy that does not listen |
| 16.6 A proxy on the client's side | A forward proxy makes the requests for a client that has no way out. Only programs that know about it can use it, so ping still fails | The client sends requests for its own network's server to the proxy too: name the exception |
| 16.7 The visitor is sent on | A port forward changes the address on the packets, and not the one inside the message | A redirect names an address that works only inside: give out the router's outside address and the forwarded port |
| 16.8 A connection that stays open | A WebSocket begins as one web request, and after status 101 both sides can speak at any time | Behind a reverse proxy the page loads, and the live messages never start: turn on the lines that pass on the request to switch |
| 16.9 The live page goes quiet | A proxy on the way ends a connection that is silent for too long. In a tunnel it sees only that bytes move. Through a forward proxy that opens tunnels to port 443 only, *wss://* works as pages do, and *ws://* does not | Two proxies end the silent connection, and one belongs to somebody else: a longer limit does not help, and a ping does |
| Task | Serve a page over HTTPS with your own certificate authority: its key, its certificate, a request, a signature, and the list of the pc. Then find in the manual the option that tells whether a certificate ends soon | |

---

## Part 4: Routing that adapts

Project (optional): **Join three independent networks.** **Online**, from [projects/three-networks.md](projects/three-networks.md). Three autonomous systems with BGP between
them, a policy for each, and a failure to survive, in five steps on one network: costs of OSPF for a wish, the sessions between the networks and
inside one of them, what three owners want as local preferences and filters, a false route to one's own network, and a radio link that falls silent. New here, and
explained on the page: a BGP session inside a network. The command `ip rule` is the answer that is only in the manual. It has five routers and not the six of the spike's ring,
because one network with several routers is enough.

Practice (optional): **Find the fault, with routing.** **Online**, from [practice/find-the-fault-routing.md](practice/find-the-fault-routing.md). A firm with two routers between two providers, broken by one of 12 faults, with what chapters 17 to 21 taught. Ten of them stop nothing: the packets take a way that nobody wanted, or a line would fail for too long.

### 17. OSPF inside one network

New commands: `ip -4 maddr` and `bird` (17.1), `birdc show ospf neighbors`, `birdc configure` and `birdc show ospf state` (17.2), `birdc show route for ADDRESS` (17.3). New words: multicast in full, OSPF and hello (17.1), neighbour of a router, router ID and the map (17.2),
cost (17.3), dead time (17.4). In the file for BIRD: `interface`, `stub`, `type ptp`, `hello` and `dead` (17.2), `cost` (17.3). New messages: `Reconfigured`, `syntax error` and `Unable to connect to server control socket` (17.2). The option `-r` of birdc is the answer of the task's manual question.
**Online**, from [chapters/ospf.md](chapters/ospf.md).

Relies on: `ip addr` (1.1), ping and its output (1.2), turning an interface on and off (1.3, 1.4), reading a manual page (2.1), tcpdump (2.2, 2.4), a switch (4.1), `ip route` (5.1), a route through a router (5.2), `traceroute` (5.3), a route back (5.5), `metric` and the backup route (6.2),
*Destination Net Unreachable* (6.1, 7.1), `cat`, `sed -i` and `pkill` (8.2), `pgrep -a` (8.1), and that a group has an address of its own (11.3). Nothing of chapters 12 to 16.

Tried in the guest: the lines about a router's interfaces are in a small file, `/etc/bird/ospf.conf`, which BIRD's own file takes in. The learner reads two or three lines, and changes one word with `sed -i`. BIRD describes a router anew at most every five seconds, so routes need about seven seconds after a start, and about twelve when a router
comes back after a stop: the first check of each network waits. When BIRD stops and starts, the old routes can show for a moment and go again. A router answers traceroute from the address where the answer goes out, so with two ways the trace shows an address that is not on the way: the networks set `net.ipv4.icmp_errors_use_inbound_ifaddr` to 1.
A router replies to a ping to a group only with `net.ipv4.icmp_echo_ignore_broadcasts` set to 0. A changed dead time shows only after the old one has run out, so a check has to read the file as well as the neighbours.

| Lesson | The idea | Fix step |
|---|---|---|
| 17.1 One ping, how many replies? | Multicast: a host joins a group, and takes the packets sent to the group's address. OSPF's routers find each other this way | BIRD does not run on one of four routers, so that router has not joined |
| 17.2 Three routers, and nobody typed a route | Neighbours, the map that they share, and the routes that each one works out from it | The file of a router names the wrong interface, so a link is left out of OSPF |
| 17.3 Two ways to one server | The costs of a way are added up, and the lowest sum wins | A cost with a zero too many sends the packets the slow way |
| 17.4 A link fails far away | The routers tell each other, and each one finds the next best way | The second way was never ready: two routers have different dead times |
| Task | Bring five routers to what a plan says. Then find in the manual the option of birdc that lets somebody only look | |

### 18. BGP sessions

New commands: `birdc show protocols` (18.1), `birdc show route export NAME` and `birdc show route protocol NAME` (18.3). New words: autonomous system, AS number, BGP, session, peer and the state *Established* (18.1), the states *Idle*, *Connect*, *Active*, *OpenSent* and *OpenConfirm* (18.2),
to announce a network (18.3). In the file for BIRD: `local as` and `neighbor` (18.1), `ipv4`, `import`, `export`, `all` and `none` (18.3). The messages are in the document. The option `-p` of bird is the answer of the task's manual question.
**Online**, from [chapters/bgp-sessions.md](chapters/bgp-sessions.md).

Relies on: ping (1.2), turning an interface on and off (1.3), the manual (2.1), `ip route` (5.1), a route through a router (5.2), a route back (5.5), *Destination Net Unreachable* (6.1, 7.1), `cat`, `sed -i` and `pkill` (8.2), a program that waits at a port (12.2), and BIRD, `birdc configure`,
`proto bird` and BIRD's list of routes (17.1 to 17.3). Nothing of chapters 13 to 16: 18.1 says in a sentence what TCP does for a session.

Tried in the guest: the lines about the neighbour are in a small file, `/etc/bird/bgp.conf`, which BIRD's own file takes in. With short times, a session is up within about six seconds after `birdc configure`. BIRD says *Reconfiguration in progress* when a number or an address has changed, and *Reconfigured* when only
`import` or `export` has. A session that BIRD has started with old settings can stay up after the file has changed, so a check has to ask BIRD as well as the file. A router names the wrong AS number only in its log. Linux limits how often a router sends *Destination Net Unreachable*, so these networks turn the limit off.

| Lesson | The idea | Fix step |
|---|---|---|
| 18.1 Three firms at one exchange | A session needs both routers to name each other, with address and AS number. Routers do not find each other as with OSPF | One router expects another AS number than its neighbour has |
| 18.2 The session is Active | Idle, Connect, Active, Established: only the last one brings routes | A router looks for its neighbour at an address that nobody has |
| 18.3 Only one router announces | A session brings only what each side announces, and the packets go the other way | The router of the pc announces nothing, so the replies have no way back |
| Task | Join a firm and its provider: fill in the form on one router, and find the wrong number on the other. Then find in the manual the option of bird that only reads the file | |

### 19. BGP routes and paths

New command: `birdc show route for ADDRESS all` (19.1). New words: AS path (19.1) and local preference (19.3). In the file for BIRD: `default bgp_local_pref` (19.3). A router with several neighbours has a short file for each, with the name of this neighbour, such as `/etc/bird/r2.conf` (19.1).
The option `-A` of traceroute is the answer of the task's manual question.
**Online**, from [chapters/bgp-paths.md](chapters/bgp-paths.md).

Relies on: ping (1.2), `ip route` (5.1), `traceroute` (5.3), a route back (5.5), *Destination Net Unreachable* (6.1, 7.1), `cat`, `sed -i` and `pkill` (8.2), BIRD, the router ID, cost and `birdc show route for ADDRESS` (17.2, 17.3), and all of chapter 18.
Nothing of chapters 12 to 16.

Tried in the guest: five routers with BGP and two hosts leave 23 of 95 MB free, and are up faster than the five routers of chapter 17's task. BIRD prints the best way first, and the others in no fixed order. A new `default bgp_local_pref` ends the session and starts it again; the way is settled within about five seconds. When a link is cut on one side only,
the other side notices after the hold time, so a trace prints lines with `*` for up to nine seconds: that is left to chapter 21, and 19.2 stops BIRD on a router, which tells its neighbours at once. The services of a scenario start host by host, so a service that waits for routes has to be on the host that starts last.

| Lesson | The idea | Fix step |
|---|---|---|
| 19.1 News from a far network | The AS path: each network puts its number in front, and refuses a route that has its own number already | Two networks use one AS number, so a route does not arrive: read the path to find out why |
| 19.2 A ring of five networks | The shortest AS path wins, also when its links are slow | A router does not take what its neighbour announces, so the packets go the long way round |
| 19.3 A number for each neighbour | Local preference decides before the length of the path, and only for the packets that this network sends | Two numbers are the wrong way round, and the packets leave by the expensive line |
| Task | Move the packets off a line before its repair, in both directions, and keep the short way ready. Then find in the manual the option of traceroute that looks up AS numbers | |

### 20. BGP policy

New commands: `cat -n FILE` and `sed -i 5s/OLD/NEW/ FILE`, for one line only (20.1), `birdc show route` (20.3). New words: filter, rule and policy (20.1), route leak (20.2), hijack and RPKI (20.3). In the file for BIRD: `import filter`, `accept`, `reject`, `if net = NETWORK then` and `bgp_local_pref = NUMBER` (20.1), `export filter` (20.2), `net ~ NETWORK`, for a network and all its parts (20.3).
The option `-I` of ping is the answer of the task's manual question.
**Online**, from [chapters/bgp-policy.md](chapters/bgp-policy.md).

Relies on: ping (1.2), smaller subnets (3.2), `traceroute` (5.3), the longest prefix (6.1), *Destination Net Unreachable* (6.1, 7.1), `cat` and `sed -i` (8.2), rules that are read from the top (10.1), and chapters 17 to 19.
Nothing of chapters 12 to 16.

Tried in the guest: a change of a filter keeps the session up, and counts within about a second. BIRD lists the networks in no fixed order. A network that a router announces without having it is a `protocol static` route to an interface in BIRD's own file; with `export where gw != ::` Linux does not get it.
Linux limits how often a router says that it has no route, so traceroute prints `*` there, and ping is the better command.

| Lesson | The idea | Fix step |
|---|---|---|
| 20.1 A filter with two rules | Import filters: the first *accept* or *reject* that fits decides | The last rule lets everything in, and a neighbour announces a network that is not its own |
| 20.2 A firm between two providers | Export filters: a firm announces only its own networks | A network announces routes it learned from another provider (a route leak) |
| 20.3 Half of a network | A more specific announcement wins, whatever the paths and the numbers are | Find the hijack, and refuse it |
| Task | Write the policy for a network with two providers. Then find in the manual the option of ping that chooses the address of the sender | |

### 21. Failure and convergence

New commands: `ping -i SECONDS` and `birdc show protocols NAME` (21.1), `birdc show bfd sessions` (21.3), `keepalived` (21.4). New words: convergence (21.1), hold time and *keepalive* of BGP (21.2), BFD (21.3), VRRP and virtual router ID (21.4). In the files for BIRD: `hold time` (21.2), `bfd on`, `interval` and `multiplier` (21.3).
In the file for keepalived: `vrrp_instance`, `interface`, `virtual_router_id`, `priority`, `advert_int` and `virtual_ipaddress` (21.4). New messages: *BGP Error: Hold timer expired* (21.2) and *Error: BFD session down* (21.3). The option `-O` of ping is the answer of the task's manual question.
**Online**, from [chapters/convergence.md](chapters/convergence.md).

Relies on: ping and its summary (1.2), interfaces (1.3, 1.4), `ping -q` and the manual (2.1), tcpdump and `ip neigh` (2.2, 2.3), a switch (4.1), `ip route` (5.1), `traceroute` (5.3), a route back (5.5), `ip route del` (6.1), `metric` (6.2), `cat`, `sed -i` and `pkill` (8.2), address translation (9.1), multicast and BIRD (17.1, 17.2),
hello and dead time (17.4), BGP sessions and their messages (18.1, 18.2), and a file for each neighbour and the second way (19.1, 19.2). Nothing of chapters 12 to 16 and 20.

Tried in the guest: BFD with 200 milliseconds stays up in a browser at a quarter of its speed, and with 100 it does not. BIRD works out the routes of OSPF only once a second, so these networks use BGP. A program of the scenario breaks the network three seconds after fast pings begin, and mends it after 25 seconds, because the terminal runs one command at a time.
Lost pings with a fixed time between them measure a failure on a slow phone too. Debian's keepalived needs 28 MB of libraries: the guest has one that `build-min.sh` builds from Debian's source, and it needs only libc.

| Lesson | The idea | Fix step |
|---|---|---|
| 21.1 The link goes off while the pc pings | A router that sees its own link go off changes to its next best way in a fraction of a second | A typed route over the dead link wins over BIRD's route |
| 21.2 Both ends of the link stay up | A switch between the routers breaks without a sign: only the hold time notices | The routers wait 90 seconds: shorten the time |
| 21.3 Five packets a second | BFD: three missing packets in a row, and BGP ends the session at once | BFD is on at one of the two routers only |
| 21.4 One gateway address, two routers | Hosts have one gateway address. With VRRP one router holds it, and the other takes it over when it hears nothing more from the first one | The two routers have different virtual router IDs, so both hold the address at once: give them the same number |
| Task | Make a network ready for the day when its switch breaks, so that the pc has its replies again within a second. Then find in the manual the option of ping that reports a missing reply | |

---

## Part 5: Inside Linux networking

Project (optional): **Build a container network by hand.** Three "containers" (namespaces) on a
bridge, with NAT to the outside and one published port: what a container runtime does for you. **Online**, from
[projects/container-network.md](projects/container-network.md), in five steps on one network: one container · two more, and a list of names for one of them (manual) ·
the way out · a port for visitors, and for the host itself · the containers come back with each other's address.
It explains `ip daddr`, `mkdir`, `$1` in a file, and `httpd -h FOLDER`. No chapter relies on it.

Practice (optional): **Find the fault, inside Linux.** **Online**, from [practice/find-the-fault-inside-linux.md](practice/find-the-fault-inside-linux.md). The same idea, with 12 faults from chapters 22 to 25: two containers on a host, two VLANs over two trunks,
a WireGuard tunnel, and a limit at each end of a thin line. It explains `httpd -h FOLDER`. No chapter relies on it.

### 22. Namespaces, veth and bridges

New commands: `ip netns`, `ip netns add NAME`, `ip netns exec NAME COMMAND` and `ip netns del NAME` (22.1), `ip link add NAME type veth peer name NAME`, `ip link set INTERFACE netns NAME` and `ip link del INTERFACE` (22.2), `ip link add NAME type bridge` and `ip addr add` on a bridge (22.3), `ip -n NAME`,
`ip link add NAME type veth peer name NAME netns NAME`, `ip link set INTERFACE master SWITCH up`, `sh FILE`, `cat -n FILE` and `sed -i 5s/OLD/NEW/ FILE` (22.4). New words: network namespace (22.1), veth pair, peer (22.2). In the output of ip and bridge: `qdisc noop` (22.1), the number after the @, `link-netnsid`, `link-netns` and
`M-DOWN` (22.2), `mode DEFAULT` (22.1), `state disabled` (22.3). New messages: *File exists* (22.4). The word `pids` is the answer of the task's manual question. **Online**, from [chapters/namespaces.md](chapters/namespaces.md).

Relies on: interfaces and `ip addr add` (1.1), ping and its messages (1.2, 1.4), loopback and `ip link set` (1.3), `ip link` (1.4), reading a manual page (2.1), a prefix (3.1), a switch, its ports, `bridge link` and `ip link set … master` (4.1), routes (5.1, 5.2), `cat` and `sed -i` (8.2), address translation (9.1),
and `wget -qO - ADDRESS` (9.3). Nothing of chapters 12 to 21.

Tried in the guest: a host of a lab can make namespaces, cables and bridges of its own, because each host has its own `/run`. So every network of this chapter has one host, box, and the learner makes the others on it. They go with box, also when a program still runs in them. `ip` takes some short names for words of its own: an interface
cannot be called a or b, for example.

| Lesson | The idea | Fix step |
|---|---|---|
| 22.1 Inside a new namespace | A namespace has interfaces, addresses and routes of its own. A new one has only a loopback, and it is off | One of two namespaces with a web page has its loopback off, as in 1.3, and now the learner knows why |
| 22.2 A cable with two ends | A veth pair is a cable, and each end is in one namespace at a time. An end that moves loses its address and is off | One end is in the wrong namespace: move it, and set it up again |
| 22.3 A switch of your own | A bridge is a switch that you make. The host that it is on joins the network only when the bridge has an address | The end of one cable is in no switch, and off |
| 22.4 How this course builds its labs | The lines of the real `up.sh` of lesson 1.2, and what each one does | A line that was copied names the wrong host: find it, mend the file, and build the network again |
| Task | Build a two-host network from nothing: two namespaces, a switch and two cables. Then find in the manual how to see which programs run in a namespace | |

### 23. VLANs and trunks

New commands: `bridge vlan`, `bridge vlan add dev INTERFACE vid NUMBER pvid untagged`, `bridge vlan del dev INTERFACE vid NUMBER` and `ip link set SWITCH type bridge vlan_filtering 1` (23.1), `tcpdump -i INTERFACE` and `bridge vlan add dev INTERFACE vid NUMBER` for a trunk (23.2), `ip link add link eth0 name eth0.10 type vlan id 10` (23.3). New words: VLAN, vid (23.1), tag, trunk (23.2), VLAN interface, router on a stick (23.3). In outputs: `PVID` and `Egress Untagged` (23.1, explained in 23.2), `vlan 10` in the table of a switch (23.1), `802.1Q (0x8100)`, `vlan 10` and `p 0` in tcpdump (23.2), `eth0.10@eth0` (23.3). The option `-statistics` of `bridge` is the answer of the task's manual question. **Online**, from [chapters/vlans.md](chapters/vlans.md).

Relies on: interfaces and `ip addr add` (1.1), ping and its messages (1.2, 1.4), turning an interface on (1.3), reading a manual page (2.1), frames and `tcpdump -e` (2.2), ARP (2.3), a prefix (3.1), a switch, its ports and two switches in one box (4.1), `bridge fdb show dynamic` (4.2), broadcasts (4.3), a router and the default gateway (5.1, 5.2), *Destination Net Unreachable* (6.1), `tcpdump -i any` (9.1), `ip link add` and `ip link del` (22.2) and *File exists* (22.4). Nothing of chapters 12 to 21.

Tried in the guest: a bridge filters VLANs, VLAN interfaces work, and `tcpdump -e` shows the tag, all without a new program or module. Hosts and switches have a tab each, as in chapter 4.

| Lesson | The idea | Fix step |
|---|---|---|
| 23.1 A number for each port | A VLAN is a number on the ports of a switch. Frames stay between ports with the same number, and the hosts know nothing of it | The port of a server has the VLAN of the phones: put it in the right one, and take it out of the other |
| 23.2 One cable between two switches | On a trunk, a frame has a tag with the number of its VLAN. The switches put it in and take it out | One end of the trunk leaves out one VLAN |
| 23.3 A router with one cable | Between VLANs packets need a router, with an interface for each VLAN on its one cable | The router has no interface for the third VLAN |
| Task | Split an office into three VLANs: one is done, and the learner does the other two on the switch, the trunk and the router. Then find in the manual how to see the traffic of each VLAN | |

### 24. Tunnels

New commands: `ip link add NAME type gre remote ADDRESS local ADDRESS ttl 64`, `ip tunnel show` and `ip link set NAME type gre remote ADDRESS` (24.1), `wg show`, `wg genkey`, `wg pubkey`, `ip link add NAME type wireguard`, `wg set NAME private-key FILE listen-port PORT` and
`wg set NAME peer KEY endpoint ADDRESS:PORT allowed-ips NETWORKS` (24.2), `ip link add NAME type vxlan id NUMBER remote ADDRESS dstport 4789 dev INTERFACE` (24.3), `ssh -f -N -o ExitOnForwardFailure=yes -L PORT:TARGET:PORT HOST` and `pkill ssh` (24.4). New words: tunnel, GRE (24.1), WireGuard, private key, public key,
peer, handshake, allowed IPs, VPN (24.2), VXLAN, VNI (24.3), SSH, forward, localhost (24.4). New messages: *Required key not available* (24.2), *Address already in use*, *Could not request local forwarding.* and *error getting response*, with or without *Connection reset by peer* (24.4). The word `persistent-keepalive` is the answer of the task's manual question.
**Online**, from [chapters/tunnels.md](chapters/tunnels.md).

Relies on: tcpdump and frames (2.2), ARP (2.3), switches and `bridge link` (4.1), routes (5.1, 5.2), `traceroute` (5.3), MTU (7.3, 7.4), `pgrep -a` and `pkill` (8.1, 8.2), private addresses and address translation (9.1, 9.2), `wget -qO -` and ports (9.3), UDP (12.1), who listens where (12.2), and `ip link add … type` (22.2). Nothing of chapters 13 to 21 and 23.

24.4 was added on 2026-12-28. It carries connections, where 24.1 to 24.3 carry packets or whole frames. It says in
a few sentences what sshuttle does: it looks like a VPN, but catches TCP connections on this host and makes new ones
at the far end, so `ping` does not go through it. sshuttle needs Python, so the guest does not have it.

Tried in the guest: a login with OpenSSH's default way to agree on keys took about 6 s on a fast computer, and about 45 s in a browser slowed to a quarter of its speed. With `curve25519-sha256`, set for all labs in the guest's `/etc/ssh`, it took about 2 s and 15 s. A forward costs about 4 MB of memory.
The page's terminal has one shell, so `ssh HOST` without a command ends at once (*StdinNull* and *RequestTTY* there). The keys of the WireGuard labs are made from a line of text in the scenario, so no secret is in the repository.

| Lesson | The idea | Fix step |
|---|---|---|
| 24.1 Two offices and a provider | GRE: the router puts a whole packet into another one, so tcpdump shows two headers | One end sends to an address that the other one no longer has |
| 24.2 What the provider can read | WireGuard encrypts the whole inner packet. Its list of allowed addresses says which packets a peer may get and send | A peer's allowed addresses leave out a network |
| 24.3 One network in two buildings | VXLAN carries whole frames, so two switches with a routed network between them act like one | The hosts send packets that are too big for the tunnel |
| 24.4 A tunnel for one port | `ssh -L` listens on this host, and the host at the other end of the SSH connection makes a new connection from there. So the target is looked up at the far end, where `localhost` is the far host | A forward to `localhost` leads to the far host itself, which has no web server, and not to the web server behind it: end that forward, and start one that names the web server |
| Task | Join two sites with WireGuard: one end is ready, and the learner makes the other. Then find in the manual how to keep a silent tunnel open through address translation | |

### 25. Traffic control

New commands: `tc -s qdisc show`, `netem` with `rate RATE` and `limit PACKETS` (25.1), `tc qdisc replace dev INTERFACE root tbf rate RATE burst SIZE latency TIME` (25.2), `netem` with `delay TIME JITTER`, and several settings in one command (25.3). New words: queue (25.1), token bucket filter (25.2), jitter (25.3).
In the output of tc: `rate`, `Sent`, `dropped`, `overlimits`, `requeues` and `backlog` (25.1), `tbf`, `burst` and `lat` (25.2), `delay` (25.3). The word `slot` is the answer of the task's manual question. **Online**, from [chapters/traffic-control.md](chapters/traffic-control.md).

Relies on: ping and its statistics (1.2), reading a manual page (2.1), ARP (2.3), routers and their interfaces (5.1, 5.2), a full-size packet (7.3), ports (12.2), sending again (14.2), `ping -i`, `tc qdisc show`, `tc qdisc del` and netem's loss (14.1), and iperf3 (15.1), whose last line 25.2 explains again. Nothing of chapters 16 to 24.

Tried in the guest: most interfaces of a lab say `noqueue`, so a lesson about a queue needs a slow line. Its queue has the same length on a fast and on a slow phone when the receiver limits what is under way. `tc qdisc replace` on netem keeps an old rate or slot that the command does not name, but not an old delay or loss.
Classes and priorities (`prio`, `htb`) are not in the chapter.

| Lesson | The idea | Fix step |
|---|---|---|
| 25.1 A ping beside a large file | Packets wait in front of the slowest place on their way, and `tc -s` shows how many | Two routers at the ends of a slow line: find the queue that is full, and make it short |
| 25.2 Limiting a rate | tbf, and a limit holds only for what leaves the interface | A limit on the wrong direction: move it to the other interface of the router |
| 25.3 Delay, jitter and loss | netem's delay is the middle of the times, and the jitter goes to both sides | Somebody typed the shortest and the longest time: find the delay and the jitter that make the times asked for |
| Task | Make one link behave like a mobile network, with another rate in each direction. Then find in the manual how packets are made to wait for their turn | |

### 26. Sockets from C

Links to C Foundry for C itself. **Online**, from [chapters/sockets-c.md](chapters/sockets-c.md).
Relies on 12.1 to 12.4 (ports, UDP, where a program listens) and 13.1 to 13.3 (connections, resets, *ack*, states).
New commands: `tcc -o PROGRAM FILE`, a program started by its path, `cat -n FILE`, `strace -e trace=network PROGRAM`, `man 7 ip`.

Tried in the guest: tcc compiles a small program in about a second, and gcc is too large. The compiler, the headers and strace are one file of
0.8 MB, which only this chapter's pages load and put into the running machine. The learner changes a program in a field on the page.
50 orders in two pieces took about two seconds, and in one piece less than a tenth of a second.

| Lesson | The idea | Fix step |
|---|---|---|
| 26.1 An order from a program in C | `socket`, `sendto`, `htons`: the call hands the bytes to the kernel, and does not hear whether anybody got them | A port without `htons`: the reports come to port 28951 |
| 26.2 A server in C | `bind`, `listen`, `accept`: one call of `accept` serves one client | The server binds to an address that its host no longer has |
| 26.3 What the program asks the kernel | `strace` on a client: each call, and what came back | A program without its source says only *Sorry.*: find the call that fails |
| 26.4 An order in two pieces | TCP holds a small piece back while an earlier one is not acknowledged (Nagle's algorithm), and the receiver may wait before it acknowledges | A server writes each answer in two pieces: set `TCP_NODELAY`, or send it in one |
| Task | Write a client and a server that exchange one line. Then find in the manual the name for 0.0.0.0 in C | |

---

## Data-centre networks (optional)

Tried in the guest: EVPN with BIRD 2.20.1, for chapter 28. FRR needs 15 to 16 MB for each router, and does not fit.

Project (optional): **Keep a small data centre running.** **Online**, from [projects/small-data-centre.md](projects/small-data-centre.md). It uses what chapters 27 to 29 taught, in five steps on one network of a web shop:
a new leaf, whose AS number the learner chooses · one network in both racks, with VXLAN and EVPN · a strong server and a weak one, with weights in one route, which only the manual shows · a spine taken out of use before a repair ·
that spine comes back with old files, and the other one fails. No chapter relies on it.

Practice (optional): **Find the fault, in a data centre.** **Online**, from [practice/find-the-fault-data-centre.md](practice/find-the-fault-data-centre.md). The same idea, in a small fabric of a weather service: ten faults from chapters 27 to 29, and half of them stop nothing.

### 27. Spine and leaf

New commands: none. New words: rack, leaf, spine and fabric (27.1), equal-cost multipath or ECMP (27.2). New in the output: `nexthop` and `weight 1` in `ip route` (27.2). In the files for BIRD: `merge paths on` and `off`, in `/etc/bird/ways.conf` (27.2).
The word `fibmatch` of `ip route get` is the answer of the task's manual question. **Online**, from [chapters/spine-leaf.md](chapters/spine-leaf.md).

Relies on: ping (1.2), `ip addr add` (1.1), `ip addr del` (2.1), `ip route` (5.1), `traceroute` (5.3), `ip route get` and `ip route del` (6.1), `metric` (6.2), *Destination Net Unreachable* (6.1, 7.1), `cat`, `sed -i` and `pkill` (8.2), BIRD (chapter 17), and chapters 18 and 19.
Nothing of chapters 12 to 16 and 20 to 26.

The fabric runs BGP, with an AS number for each leaf and one for both spines, because chapters 28 (EVPN) and 29 (anycast) build on BGP. Tried in the guest: BIRD 2.0.12 gives Linux several BGP ways with `merge paths on` in `protocol kernel`, and `birdc configure` changes it while the sessions stay up.
Two spines, three leaves, a pc and a server leave 23 of 95 MB free. Where a lesson only reads routes and sessions, the five switches are enough. With Linux's default, all packets between the same two addresses take the same way: 16 connections to one address on two servers
were split 9 and 7 only with `net.ipv4.fib_multipath_hash_policy` set to 1 (tried on 2026-12-28). That setting stays for the last project of the final part. Which way a pair of addresses gets is the same for every learner, but can change with a new machine, so no question asks for it.

| Lesson | The idea | Fix step |
|---|---|---|
| 27.1 Five switches for three racks | Every leaf has a cable to every spine, so from any rack to any other a packet passes a leaf, one spine and a leaf | A leaf has the address of another leaf on one cable, so it has only one way out, and nobody notices: find it from the sessions of the spines |
| 27.2 Two ways, three packets | A leaf uses all its equally good ways, and the packets between the same two addresses all take the same one | One leaf gives Linux only one of its two ways |
| 27.3 A spine loses one cable | A spine that cannot reach a rack stops announcing it, and the leaves drop that way for this rack only | A route that somebody typed still leads to the spine that has lost its cable |
| Task | Get a fabric ready for its second spine: a wrong number, a leaf with one way, a wrong address and an old route. Then find in the manual the word that shows all the ways of a route | |

### 28. VXLAN with EVPN

New commands: `bridge fdb show dev INTERFACE`, `birdc show route table evpntab` and `birdc restart NAME` (28.2). It shows, but does not ask for, `ip link add NAME type vxlan id N local ADDRESS dstport 4789 nolearning` (28.1). New words: EVPN and route target (28.2), virtual machine (28.3). In outputs: `extern_learn`, `dst`, `self` and `permanent` in the table of a switch, `evpn mac` and `evpn imet` in BIRD's list (28.2).
In the files for BIRD: `vni` and `route target`, in a small file about one network, such as `/etc/bird/net10.conf` (28.2). New message: *net20: restarted* (28.2). The word `ageing_time` of `ip link` is the answer of the task's manual question. **Online**, from [chapters/vxlan-evpn.md](chapters/vxlan-evpn.md).

Relies on: `ip addr add` (1.1), `ip addr del` (2.1), loopback (1.3), frames and `tcpdump` (2.2), ARP (2.3), the table of a switch and its five minutes (4.2), broadcasts (4.3), `ip route` (5.1), `traceroute` (5.3), `cat`, `sed -i` and `pkill` (8.2), `wget -qO -` (9.3), VXLAN (24.3),
chapters 17 to 19, and chapter 27. Nothing of chapters 12 to 16, 20 to 23, 25 and 26.

**The program is an exception:** Debian 12's BIRD has no EVPN, and FRR, which has it, does not fit into the guest. So this chapter's pages, and no others, load BIRD 2.20.1, built from Debian's source package bird2 2.20.1-1 with `spike/v86/guest/build-bird-evpn.sh`. Its source, licence and notice are beside it in `site/bird-evpn/`. The machine does not change.

Tried in the guest: four switches and three hosts leave 23 of 95 MB free. The leaves have an address on `lo`, 10.255.0.L, or 10.255.7.L in the networks to fix. BIRD 2.20.1 has no MAC mobility: when the old port of a host goes off, the others follow in less than a second, and when it stays on, both leaves announce the host until the old one forgets it after five minutes. 28.3 says so, and says what real switches do.
After a change of the route target, `birdc configure` leaves the *imet* entry with the old one, so 28.2 teaches `birdc restart`.

| Lesson | The idea | Fix step |
|---|---|---|
| 28.1 One network in two racks | The leaves carry a network between the racks in packets of their own, so the spines need a way only to each leaf | A leaf has lost the address that the others send to: find it from the routes of the spine |
| 28.2 A server that rack 1 has not met | A leaf learns its own hosts from their frames, and tells the others with BGP | One leaf puts another route target on its news |
| 28.3 A machine moves to rack 2 | The new leaf announces the host, the old one takes its news back, and the others follow | A machine was moved, and its old copy still runs, so two leaves announce it: turn the right port off |
| Task | Bring a third rack into the network: a wrong address, a wrong route target and an old copy. Then find in the manual how long a switch keeps an address | |

### 29. Anycast and load balancing

New commands: `curl -K FILE` (29.1), `curl -s -f` (29.3). New words: anycast, load balancer for packets, shared address (29.1), health check and watch (29.3). A server that runs BIRD and announces an address on its `lo` (29.1).
The option `-m`, or `--max-time`, of curl is the answer of the task's manual question. **Online**, from [chapters/load-balancing.md](chapters/load-balancing.md).

Relies on: `lo` (1.3), two hosts with one address (2.5), `ip addr del` (2.1), the longest prefix (6.1), `cat`, `sed -i`, `pkill` and `echo LINE > FILE` (8.2, 8.3), `curl` (16.1), the reverse proxy and nginx (16.5), BIRD (chapter 17), chapters 18 and 19, and several equally good ways (27.2).
Nothing of chapters 20 to 26 and 28.

Tried in the guest: BIRD with `protocol direct` on `lo` announces an address as soon as it is there, takes it back as soon as it is gone, and leaves 127.0.0.1 out. One host with twelve addresses stands for the visitors. Which server a visitor gets depends on the machine, so no text and no check
names it. The router chooses by the two addresses only. That it can choose by the ports as well stays for the last project of the final part, and so does the address that moves with ARP.
In 16.5, a proxy shares requests out and ends each connection. Here a router shares packets out, and knows nothing of pages: 29.1 says so in a paragraph.

| Lesson | The idea | Fix step |
|---|---|---|
| 29.1 Twelve visitors and three servers | Several servers can have one address when each of them announces it, and the router shares the visitors out between them | A new server does not have the shared address on `lo`, so it announces nothing |
| 29.2 One address in two cities | When no owner prefers another way, each router takes the shortest AS path, so visitors get the server that is the fewest networks away | The server in the other city announces half of the network, and gets everybody |
| 29.3 One page is off | An announcement says that a server is there, and not that its program works, so something has to ask | The watch on a server pings the host in place of asking for the page |
| Task | Finish a service with two servers in one city and a reserve in another: a wrong prefix, a page that is off, and a new server to join. Then find in curl's manual the option that limits the time of a request | |

## eBPF and fast paths (optional)

Runs in the course's own 32-bit guest, on the same pages as every other chapter. The plan first said that this part needs a 64-bit guest with BTF, on a
desktop. That was tried on 2026-12-29, and is not so. The guest's kernel runs BPF programs at an interface, XDP on a veth interface, kprobes, tracepoints and
`sock_ops`. It has no BTF of its own, and Debian's other 32-bit kernel has none either. So `bpftrace` (which has no 32-bit package anyway) and programs that ask for the kernel's own types
stay out, and none of the lessons needs them. Not tried on a real phone yet (issue #64).

Nothing in the machine of the lessons makes BPF code. The programs are this course's own (`spike/v86/guest/bpf/`), compiled beforehand with clang. They and `bpftool` are one file of
0.3 MB, which only the pages of this part load and put into the running machine (`site/bpf-tools/`, built by `spike/v86/guest/build-bpf-tools.sh`).

Project (optional): **Count unwanted traffic, then drop it.** **Online**, from [projects/count-and-drop.md](projects/count-and-drop.md). A server gets packets that nobody asked for, from behind the same router as its
visitors. The learner completes three short programs in C: one counts packets by port, one drops one port with XDP, and one asks a map. The last step is a word of `man bpftool-map`. Its page alone brings `bpf-cc` (`site/bpf-cc/`), a small compiler of the course that
makes BPF code in the guest.

Practice (optional): **Find the fault, with eBPF.** **Online**, from [practice/find-the-fault-ebpf.md](practice/find-the-fault-ebpf.md). The gate of a small museum counts what comes in and drops what a robot sends, with the programs of chapters 30 and 31. One of 7 faults breaks it, in one of these programs or in something older, and the learner finds out where a packet was seen last. The learner writes no C.

### 30. Watching the network with eBPF

**Online**, from [chapters/ebpf-observe.md](chapters/ebpf-observe.md). Relies on chapters 1 to 13: above all 7.1 (ICMP), 8.2 and 8.3 (changing a file, name servers), 12.1 to 12.4 (ports, *port unreachable*) and 13.1 (connections).
New commands: `bpftool map dump`, `tc filter show`, `tc filter add … bpf da obj FILE`, `tc filter del` (30.1), `bpftool prog load`, `bpftool cgroup attach`, `bpftool cgroup show`, `bpftool prog show` (30.2), `man bpftool-prog` (task).

| Lesson | The idea | Fix step |
|---|---|---|
| 30.1 A counter at the door | The kernel runs a small program for each packet that passes its hook, in one direction, and a map keeps the numbers | The program is attached for the packets that go out, so a closed shop counts its own answers and no orders |
| 30.2 Two orders from one pc | A program at a cgroup sees each connection that the kernel begins, also one that fails. Loading it and attaching it are two steps | The program is loaded, and not attached |
| 30.3 A ping of 100 milliseconds | The time between a question and its answer, measured at the server, is the server's own part. The rest is the way | The host asks two name servers, and the first one answers nothing |
| Task | Three programs, of which one fails in silence: attach a program that shows which, and mend it. Then find in the manual the option that shows what the verifier says | |

### 31. Dropping packets early with XDP

**Online**, from [chapters/xdp.md](chapters/xdp.md). Relies on chapter 30 (programs, hooks and maps), and on 7.4, 9.2 and 10.1 (nft), 10.3 (the list of conversations), 2.2 (tcpdump), 5.5 (`ping -W`), 7.3 (*Frag needed*) and 9.1 (NAT).
New commands: `ip link set dev INTERFACE xdp obj FILE sec xdp`, `ip link set dev INTERFACE xdp off` (31.1), `bpftool map update`, `bpftool map delete` (31.2), `man ip-link` (task). 31.3 has none.

| Lesson | The idea | Fix step |
|---|---|---|
| 31.1 A ping from the cafe | An XDP program gives a verdict on each packet that comes in at its interface, and knows nothing of who asked. So a host that drops ICMP gets no answers to its own pings | The program is at the wrong one of two interfaces, and drops the pings of the staff |
| 31.2 One more address | The program asks its map again for each packet, so a new address counts at once, and nobody loads the program again | The address stands in the map back to front |
| 31.3 Two visitors | XDP comes before tcpdump and nft, so what it drops, neither of them sees | The firewall accepts a customer, and the map of an XDP program has it too |
| Task | Four hosts send pings, and one sends far too many: find it and its interface, and drop it before tcpdump sees it. Then find in the manual the option that puts a new program in the place of the old one | |

The titles of the first plan were *Load an XDP program*, *Drop by address* and *Compare with nftables*. The speed was measured on 2026-12-29, and this lab has no difference that would stand for a real network card. So 31.3
compares the order in which the two see a packet. The driver of the lab's cables runs XDP programs itself, so the lessons use the word `xdp`, and need no `xdpgeneric`.

## Rebuild real systems (optional)

The owner asked for this final part on 2026-12-28. The project at the end of a part uses that part. These four join
several parts, and each builds by hand what a real tool does. The last three together show the main things that
Kubernetes does on the network, and need no Kubernetes.

Each has four or five steps that the page checks, hints and an outline when the learner asks for them, and the
answer after three wrong tries, as the shared guide says for part projects. One step in each, marked "manual"
below, has its answer only in the manual. A project uses what its chapters taught, and is written when they are
online. The home router comes first, because it needs only Parts 1 and 2.

| Project | The real thing | Steps | Needs |
|---|---|---|---|
| **A home router from nothing** | The box from an internet provider | Give the router its two addresses and a default route, and turn forwarding on · Hand out addresses with DHCP, and always the same one to the printer (manual) · Answer names · Share one outside address · Drop everything from outside except replies | Chapters 5, 8, 9 and 10 |
| **One address, many programs** | A Kubernetes Service | Send an address that no host has to one program · Share the connections between three · Find the program that does not listen, and take it out · Keep each client with the same program (manual) | Chapters 9, 10, 12, 13 and 22 |
| **Containers on two machines** | Kubernetes pod networking: routes or VXLAN between the machines, as Flannel does it, and then BGP, as Calico does | Join two containers to a bridge on each machine · Say why they reach each other on one machine only · Join the machines with routes · Do it again with VXLAN, and enter the other machine by hand (manual) · Do it again with BGP, and compare what the link between the machines carries | Chapters 2, 5, 18, 22 and 24 |
| **One address, three servers** | MetalLB, in its layer 2 mode and its BGP mode | Let one server answer ARP for the address · Stop it, and let another take the address over and announce it · Let all three announce the address with BGP · Stop one, and compare the two ways · Make the router choose a server by port as well as by address (manual) | Chapters 2, 6, 18, 21 and 27 |

Three of them are near other pages, and differ like this:

- **A home router from nothing** is one router with DHCP and names. The Part 2 project is two offices with routes
  between them.
- **Containers on two machines** starts where the Part 5 project ends: that one is a container network on one machine.
- **One address, three servers** compares two ways to move one address. Chapter 29 teaches BGP's way only.

Settled when they were written:

- **A home router from nothing:** **online**, from [projects/home-router.md](projects/home-router.md). The step for the manual is `dhcp-host` in
  `man dnsmasq`. The guest needed nothing new. In the last step a neighbour at the same provider gets in through the
  router, which shows that address translation is no firewall.
- **One address, many programs:** **online**, from [projects/many-programs.md](projects/many-programs.md). Its two kernel modules, `nft_numgen` (shares
  connections out) and `nft_hash` (keeps a client with one program), come with the page, from `site/nft-modules/`, so it needs no new
  machine. The client is on another network than the programs, or the replies would go around the translation.
- **Containers on two machines:** **online**, from [projects/two-machines.md](projects/two-machines.md). It has two hosts, and the containers are namespaces on them, as in
  chapter 22, with no router in the middle. In the guest, building it took 12 s, and 16 s for the start of the last step, and it left 27 of 95 MB free. New command on the page:
  `ip neigh replace ADDRESS lladdr HARDWARE-ADDRESS dev INTERFACE`. The page makes the VXLAN tunnel, and the learner enters the other machine by hand, as Flannel does. The word of the
  manual is `dst` of `bridge fdb add`. After a packet that is too large for the tunnel, a container remembers 1450 for ten minutes, so the step with BGP begins with
  `ip route flush cache`. Linux limits *Destination Net Unreachable* also when `net.ipv4.icmp_ratelimit` is 0, so nothing pings in the background where the learner looks for this message.
- **One address, three servers:** **online**, from [projects/three-servers.md](projects/three-servers.md). The address stays the same from ARP to BGP. In
  step 2 the router keeps an ARP entry for an hour or more, so that waiting does not mend the network, and the page explains `arping`. `merge paths on` is the learner's to
  remember from 27.2, and only a hint names the lesson. "Compare" is a choice that the page checks: with ARP all the visitors get nothing until another server takes over, and with BGP only those of the server
  that stopped. The last step is `net.ipv4.fib_multipath_hash_policy`, from the manual page `ip-sysctl`.
- **The home page:** settled on 2026-12-29. `plan.json` has this part with `projects` in place of `chapters`, and every practice page, so
  the home page shows them, planned or online. In Parts 6 and 7, which are optional as a whole, the rows of the project and of the practice page do not say Optional again.

---

## The engine: an exception to the v64 rule

The shared course design guide says every browser guest uses v64 with the amd64 guest, with no
32-bit fallback. On 2026-12-27 the owner approved an exception for this course: it runs 32-bit v86
with its own small Debian 12 guest (128 MiB, an initramfs of about 11 MB).

Why: the course must work on a phone. The spike measured v86 on a Galaxy S22 Ultra: a six-router
lab ready in 7 s from a snapshot, about 500 MB of browser memory. The shared docs record v64 at about
1.6 to 1.9 GB of browser memory for a 512 MiB guest, never measured on a phone.

What it costs: the guest's kernel has no BTF, so programs that need the kernel's own types cannot be taught. The optional
eBPF part does without them. The shared runtime does not serve this guest; the course builds it from
`spike/v86/guest`. The shared guide itself is unchanged.

## Decisions for the owner

1. **The engine.** Decided on 2026-12-27: an exception (see below).
2. **Host tabs above the terminal.** Approved on 2026-12-27.
3. **Part projects and chapter tasks.** Planned here for every part, as in C Foundry. A final part has four larger
   projects, "Rebuild real systems", and Parts 2 and 3 have an optional practice page, "Find the fault" (both added on
   2026-12-28). `plan.json` has rows for both since 2026-12-29. On that day the owner asked for the rest: each of Parts 1 to 7 has one practice
   page and one project, and Part 8 has projects only. "Write it yourself" pages are
   left out: this is a course about systems and tools, not about writing programs.
4. **The course name.** "Network Lab" is a working title.
