# Chapter 24: Tunnels

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 11](ipv6.md). The networks are scenarios in the shared format, in `scenarios/tun-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** ping and its output (1.2), loopback and 127.0.0.1 (1.3), tcpdump and frames (2.2), ARP and `ip neigh` (2.3), networks and prefixes (3.1), switches and `bridge link` (4.1), routes (5.1, 5.2), `traceroute` and its marks (5.3), which router drops a packet (5.4), MTU, `ping -M do -s` and `ip link set … mtu` (7.3), large packets
that vanish (7.4), `pgrep -a` (8.1), `cat` and `pkill` (8.2), names (8.3), private addresses and address translation (9.1), the note that a router keeps about a conversation (9.2), `wget -qO -`, ports, *Connection refused* and `ADDRESS:PORT` (9.3, 10.1), UDP and its ports (12.1), who listens where (12.2), and `ip link add … type` and `ip link del` (22.2).
It relies on nothing of chapters 13 to 21 and 23.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 24.1 Two offices and a provider | Yes, 3 choices | The provider passes the packet on as it is, or r1 changes its addresses as NAT does | One router still sends to an address that the other one no longer has |
| 24.2 What the provider can read | Yes, 3 choices | Encryption hides the content, and the addresses inside stay readable | A network is missing in the list of a peer |
| 24.3 One network in two buildings | Yes, 3 choices | A router between two hosts always shows, or stops them from being on one network | The hosts send packets that are too big for the tunnel |
| 24.4 A tunnel for one port | Yes, 3 choices | *localhost* is the host where the command was typed | The forward leads to the far host itself, and not to the web server behind it |
| Chapter 24 task | No (checked task) | — | One end of the tunnel is there, and the other one is not |

Commands this chapter teaches, in order: `ip link add NAME type gre remote ADDRESS local ADDRESS ttl 64`, `ip tunnel show` and `ip link set NAME type gre remote ADDRESS` (24.1), `wg show`, `wg genkey`, `wg pubkey`, `ip link add NAME type wireguard`, `wg set NAME private-key FILE listen-port PORT` and
`wg set NAME peer KEY endpoint ADDRESS:PORT allowed-ips NETWORKS` (24.2), `ip link add NAME type vxlan id NUMBER remote ADDRESS dstport 4789 dev INTERFACE` (24.3), `ssh -f -N -o ExitOnForwardFailure=yes -L PORT:TARGET:PORT HOST` and `pkill ssh` (24.4).
New words: **tunnel** and **GRE** (24.1), **WireGuard**, **private key**, **public key**, **peer**, **handshake**, **allowed IPs** and **VPN** (24.2), **VXLAN** and **VNI** (24.3), **SSH**, **forward** and **localhost** (24.4).
New messages: `Required key not available` (24.2), `Address already in use`, `Could not request local forwarding.` and `error getting response`, with or without `: Connection reset by peer` (24.4). The answer to the task's manual question is `persistent-keepalive`.

Each lesson's idea in one sentence:

- **24.1** A tunnel puts a whole packet into another one, and the routers on the way read only the outer addresses.
- **24.2** WireGuard encrypts the whole inner packet, and its list of allowed addresses says which packets a peer may get and send.
- **24.3** VXLAN puts a whole frame into a packet, so two switches with a routed network between them act like one.
- **24.4** `ssh -L` listens on this host, and the far host makes the connection to the target.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

---

## 24.1 Two offices and a provider

### The example network (scenario `tun-two-offices`, no fault)

```text
pc ──── north ──── r1 ──── line ──── isp ──── line ──── r2 ──── south ──── server
10.0.1.10      10.0.1.1  203.0.113.2    .1   198.51.100.1   .2     10.0.2.1     10.0.2.20
```

Picture: yes. It has every address, because the choices name them.

Text before the choices:

> A firm has two offices. Each has private addresses, and a router with a line to the internet provider. The provider's router, isp, has no route to the offices, as in 9.1.
>
> Still, the pc in the north pings the server in the south every two seconds, and gets its replies. Somebody has joined r1 and r2 with a **tunnel**. On r1, `ip route` has this line:
>
> ```text
> 10.0.2.0/24 dev tun1 scope link
> ```
>
> No cable belongs to `tun1`. isp stands between r1 and r2, and watches two packets. The word *ip* leaves out ARP.

The command, on isp:

```sh
tcpdump -n -c 2 ip
```

### Prediction

**What does isp see of a ping? The choices leave out the time and the numbers at the end.**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `IP 10.0.1.10 > 10.0.2.20: ICMP echo request` | "Routers pass a packet on as it is." |
| B | `IP 203.0.113.2 > 198.51.100.2: ICMP echo request` | "r1 puts other addresses into the packet, as address translation does." |
| C (answer) | `IP 203.0.113.2 > 198.51.100.2: … IP 10.0.1.10 > 10.0.2.20: ICMP echo request` | — |

Feedback after the run:

- **A:** Not right. isp could not pass this packet on, because it has no route to 10.0.2.20. So r1 has put it into another packet, from its own address to r2's.
- **B:** Not right. The pc's addresses are still there. r1 has not changed the packet, but put all of it into another one, from its own address to r2's.
- **C:** Right. r1 has put the pc's whole packet into another one, from its own address to r2's. isp can deliver that one.
- **No guess:** Answer: C. r1 has put the pc's whole packet into another one, from its own address to r2's. isp can deliver that one.

### What happened

Output (verified):

```text
tcpdump: verbose output suppressed, use -v[v]... for full protocol decode
listening on eth0, link-type EN10MB (Ethernet), snapshot length 262144 bytes
08:15:13.617300 IP 203.0.113.2 > 198.51.100.2: GREv0, length 88: IP 10.0.1.10 > 10.0.2.20: ICMP echo request, id 17, seq 3, length 64
08:15:13.618600 IP 198.51.100.2 > 203.0.113.2: GREv0, length 88: IP 10.0.2.20 > 10.0.1.10: ICMP echo reply, id 17, seq 3, length 64
2 packets captured
2 packets received by filter
0 packets dropped by kernel
```

> **Each line has two packets, one inside the other.** Read the first one from the left:
>
> | Part | What it is |
> |---|---|
> | `IP 203.0.113.2 > 198.51.100.2` | The outer packet, from r1 to r2 |
> | `GREv0, length 88` | A short header that says: a packet follows. *GRE* is the name of this kind of tunnel, and *v0* is its version. The 88 bytes are 4 for this header and 84 for the packet inside |
> | `IP 10.0.1.10 > 10.0.2.20: ICMP echo request …` | The inner packet, as the pc sent it |
>
> It is like a letter in a second envelope. isp reads only the outer one. r2 takes the inner packet out, and passes it on to the server.
>
> **To make a tunnel,** each router gets an interface that has no cable. On r1:
>
> ```sh
> ip link add tun1 type gre remote 198.51.100.2 local 203.0.113.2 ttl 64
> ip link set tun1 up
> ip route add 10.0.2.0/24 dev tun1
> ```
>
> *local* is this router's own address, and *remote* is the one at the far end. They become the outer addresses. *ttl 64* gives the outer packet a TTL of its own. The route sends the packets for the south into the tunnel. r2 has the same three, with the two addresses the other way round.
>
> **To see the tunnels of a host:**
>
> ```sh
> ip tunnel show
> ```
>
> ```text
> tun1: gre/ip remote 198.51.100.2 local 203.0.113.2 ttl 64
> ```
>
> **Less room.** The outer IP header has 20 bytes and GRE's has 4. So a packet in this tunnel can have 1476 bytes, and Linux gives `tun1` this MTU by itself.
>
> **GRE hides nothing.** tcpdump on isp shows who talks with whom, and it can show the content too. Lesson 24.2 has a tunnel that hides it.
>
> Watch for: nothing is agreed between the two ends. An interface like `tun1` is up as soon as you turn it on, even when nobody is at the far end.
>
> Remember: a tunnel puts a whole packet into another one, and the routers on the way read only the outer addresses.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `gre/ip` | GRE, with IPv4 outside. |
> | `tun1@NONE` | With `ip link`, the name stands like this. After the @ comes the interface that it belongs to, and it belongs to none. |
> | `POINTOPOINT` | There is only one other end, so nobody has to be found. |
> | `NOARP` | For the same reason, it does not use ARP. |
> | `state UNKNOWN` | It has no cable, so Linux cannot say whether one is plugged in. `lo` says this too. |
> | `link/gre 203.0.113.2 peer 198.51.100.2` | Where a hardware address stands for `eth0`, a tunnel has its two outer addresses. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, list the routers on the way. Which one is missing?
>
>    ```sh
>    traceroute -n 10.0.2.20
>    ```
>
> 2. On isp, look at the routes. Is one of them for an office?
>
>    ```sh
>    ip route
>    ```
>
> 3. On r1, look at the tunnel:
>
>    ```sh
>    ip tunnel show
>    ```

For the reviewer: 1 prints 10.0.1.1, 10.0.2.1 and 10.0.2.20, so isp is missing: it lowers the TTL of the outer packet only. 2 prints the two lines of the provider, and no office. 3 prints the line above.

### Fix the network and check it (scenario `tun-silent-office`, fault `old-address`)

```text
pc ──── east ──── r1 ──── line ──── isp ──── line ──── r2 ──── west ──── server
10.7.1.10     10.7.1.1  203.0.113.7    .1   198.51.100.1   .80    10.7.2.1    10.7.2.20
```

> Two libraries have joined their networks with a GRE tunnel. Last night the provider worked on its lines. Since then the pc in the east gets no reply from the server in the west.
>
> **Should work:** the pc gets replies from 10.7.2.20, through the tunnel. The provider's router stays as it is.
>
> 1. The pc pings the server every two seconds. On r1, watch what goes out to the provider, and what comes back:
>
>    ```sh
>    tcpdump -n -i eth1 -c 6 ip
>    ```
>
> 2. On r1 and on r2, look at the two ends of the tunnel, and compare them with the picture:
>
>    ```sh
>    ip tunnel show
>    ```
>
> 3. On the router with the wrong address, give the tunnel the right one:
>
>    ```text
>    ip link set NAME type gre remote ADDRESS
>    ```
>
> Then choose **Check**. If you run ping on the pc, send five. The first ones can still say *Destination Host Unreachable*: r1 passes on what it heard before.

The terminal starts on r1.

| Check | Must |
|---|---|
| `pc-reaches-server` | pass |
| `goes-through-a-tunnel` | pass: r1's route to the server leads into a GRE tunnel |
| `provider-knows-no-library`, `r1-reaches-r2`, `r2-is-as-it-was` | pass (they were right) |
| `r1-tunnel-is-there`, `r1-sends-to-r2`, `r1-has-the-route` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `provider-knows-no-library`, `r1-reaches-r2` or `r2-is-as-it-was` fails | Something on isp or r2, or r1's own line, is not as it was, and it was right. Choose **Reset network**, and change only the tunnel on r1. |
| `r1-tunnel-is-there` fails | r1 has no tunnel *gre7* that is on. If you turned it off, run `ip link set gre7 up`. Its route has gone too, so add it again: `ip route add 10.7.2.0/24 dev gre7`. If you deleted the tunnel, choose **Reset network**. |
| `r1-sends-to-r2` fails, first or second wrong check | tcpdump on r1 shows a message from 203.0.113.1: a host is *unreachable*. Which address does it name, and which one does r2 have in the picture? |
| The same, later wrong checks | r1's tunnel *gre7* does not send to r2 yet. r2 has the address 198.51.100.80. On r1, `ip tunnel show` has the address of the far end after *remote*. |
| `r1-has-the-route` fails | The tunnel is right, but r1 has no route into it. Add one: `ip route add 10.7.2.0/24 dev gre7`. |
| Any other result | r1 sends to the right address, but the pc gets no reply. On r1, `ip tunnel show` has to say *local 203.0.113.7*. If it does, wait ten seconds and choose **Check** again. If that does not help, choose **Reset network**, and change only the tunnel. |

Done: "Lesson 24.1 done. Both ends of the tunnel name each other again."

Answer (shown after three wrong checks):

> r2 has the address 198.51.100.80 now, and r1's tunnel still sends to the old one. On r1:
>
> ```sh
> ip link set gre7 type gre remote 198.51.100.80
> ```

Why this fix step is not the example: the example looks at a tunnel that works. Here four addresses have to be compared, and one is wrong. No command of the example changes a tunnel that is there.

### Decisions for 24.1

1. **The title.** "GRE: a network inside a network" is the answer to the question. The new title says who is there.
2. **The provider is the place to look from.** On r1 the learner would see both `tun1` and the line, and which packet is meant would be a matter of the interface.
3. **`ttl 64` stands in the command.** Without it, Linux copies the TTL of the inner packet to the outer one. Then the probe of traceroute that should reach r2 ends at isp, and the line for r2 has only stars (tried).
4. **The fault has a cause from real life:** the provider gave one end another address. isp still answers for the old one, so tcpdump names it.
5. **The first ping after the mend can fail.** Linux keeps count of the errors that it heard about a tunnel, and reports one for each packet that it sends. The text says so, and the check sends twelve pings.
6. **IPv6 is off on the tunnels of both networks.** In its first minute, Linux asks for an IPv6 router through a new GRE tunnel. tcpdump then shows lines that no lesson explains, and the other end can refuse them.

---

## 24.2 What the provider can read

### The example network (scenario `tun-wg-offices`, no fault)

The hosts and addresses are those of 24.1. The tunnel is another one.

Picture: yes, the same as in 24.1.

Text before the choices:

> The two offices of 24.1 have a new tunnel, made with **WireGuard**. Nobody on the way should be able to read what goes through it, so WireGuard encrypts it. For that, each router has two keys:
>
> - a **private key**, which never leaves the router
> - a **public key**, which is made from the private one, and which everybody may see
>
> r1 knows the public key of r2, and r2 knows that of r1. With these keys the two routers prove who they are, and only they can read what goes through the tunnel.
>
> The pc pings the server every two seconds again, and isp watches.

The command, on isp:

```sh
tcpdump -n -c 2 ip
```

### Prediction

**What does isp see of a ping?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `IP 203.0.113.2 > 198.51.100.2: … IP 10.0.1.10 > 10.0.2.20: encrypted, length 64` | "Only the content is secret. The two packets are there as before." |
| B (answer) | `IP 203.0.113.2.51820 > 198.51.100.2.51820: UDP, length 128` | — |
| C | `IP 10.0.1.10 > 10.0.2.20: encrypted, length 64` | "The packet stays as it is, with a content that nobody can read." |

Feedback after the run:

- **A:** Not right. WireGuard encrypts the whole inner packet, with its addresses. isp sees only that r1 sends something to r2.
- **B:** Right. WireGuard encrypts the whole inner packet, with its addresses. isp sees only that r1 sends something to r2.
- **C:** Not right. isp has no route to 10.0.2.20, so the packet needs outer addresses here too. And WireGuard encrypts the whole inner packet, with its addresses.
- **No guess:** Answer: B. WireGuard encrypts the whole inner packet, with its addresses. isp sees only that r1 sends something to r2.

### What happened

Output (verified):

```text
tcpdump: verbose output suppressed, use -v[v]... for full protocol decode
listening on eth0, link-type EN10MB (Ethernet), snapshot length 262144 bytes
08:31:15.654499 IP 203.0.113.2.51820 > 198.51.100.2.51820: UDP, length 128
08:31:15.657000 IP 198.51.100.2.51820 > 203.0.113.2.51820: UDP, length 128
2 packets captured
2 packets received by filter
0 packets dropped by kernel
```

> **The outer packet is an ordinary UDP message,** from port 51820 of r1 to port 51820 of r2. Nobody on the way can read its content. The provider still learns something: which two routers talk, when, and how much.
>
> If your run shows the lengths 148 and 92, you have met the **handshake**. In it, the two routers prove who they are and agree on a key for the next minutes. They do it again every two minutes while there is something to send.
>
> **To see a WireGuard tunnel,** on r1:
>
> ```sh
> wg show
> ```
>
> ```text
> interface: wg0
>   public key: dWg2k6qm4GFcckFc0jiIUsMzvij92uBnHWl0/sR8ZwY=
>   private key: (hidden)
>   listening port: 51820
>
> peer: eviuLM04IIWQDfL/A41gp6RAhe9gCBEclWPBtVepOWg=
>   endpoint: 198.51.100.2:51820
>   allowed ips: 10.0.2.0/24
>   latest handshake: 2 seconds ago
>   transfer: 532 B received, 476 B sent
> ```
>
> The first part is about r1 itself. Then comes a part for each **peer**, a router or host at the other end:
>
> | Line | Meaning |
> |---|---|
> | `peer` | The public key of the other end. It is the peer's name here |
> | `endpoint` | The address and port where the encrypted packets go |
> | `allowed ips` | The addresses that this peer may have inside the tunnel |
> | `latest handshake` | When the two last agreed on a key. Without this line, they never have |
> | `transfer` | How many bytes came and went. *B* is bytes, *KiB* is 1024 bytes |
>
> **The line *allowed ips* works in both directions.** When r1 sends a packet into `wg0`, it goes to the peer that may have its destination address. When a packet comes out of the tunnel, its sender has to be an address that the peer may have. Otherwise WireGuard drops it.
>
> **To make such a tunnel,** r1 first needs its keys. The first command makes a private key and writes it into a file. The second one reads the file and prints the public key, for the other side:
>
> ```text
> wg genkey > /etc/wireguard/private.key
> wg pubkey < /etc/wireguard/private.key
> ```
>
> Then come the interface and its key, the peer, and the route:
>
> ```text
> ip link add wg0 type wireguard
> wg set wg0 private-key /etc/wireguard/private.key listen-port 51820
> wg set wg0 peer KEY endpoint 198.51.100.2:51820 allowed-ips 10.0.2.0/24
> ip link set wg0 up
> ip route add 10.0.2.0/24 dev wg0
> ```
>
> **VPN** means *virtual private network*: a private network over lines that others can watch. WireGuard is one way to make one.
>
> Watch for: WireGuard says nothing to a stranger. When a key is wrong, no error comes back, and the other side looks as if it were off. The sign is a missing handshake.
>
> Remember: WireGuard encrypts the whole inner packet, and its list of allowed addresses says which packets a peer may get and send.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `private key: (hidden)` | wg does not show it, so that nobody near you can read it. |
> | `link-type RAW (Raw IP)` | tcpdump on `wg0` prints this. This tunnel carries bare packets, without the frames of Ethernet. |
> | `length 128` | The ping has 84 bytes. WireGuard rounds this up to 96, and adds 32 of its own. |
> | `mtu 1420` | `ip link` shows this for `wg0`. The rest is for the outer headers. |
> | `link/none` | `ip link` shows this too. The interface has no hardware address. |
> | `Required key not available` | ping says this on the router itself, when no peer may have the address. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On r1, look at the tunnel. How long ago was the last handshake?
>
>    ```sh
>    wg show
>    ```
>
> 2. On r1, watch the tunnel's own interface. What can you read here, before it is encrypted?
>
>    ```sh
>    tcpdump -n -i wg0 -c 2
>    ```
>
> 3. On r2, look at the same tunnel from the other end. Which key is now the one of the peer?
>
>    ```sh
>    wg show
>    ```

For the reviewer: 2 prints the ping and its reply with the inner addresses. In 3 the peer is r1, with the key that 1 shows as r1's own.

### Fix the network and check it (scenario `tun-wg-archive`, fault `one-network-short`)

```text
                                                              ┌── office ──── server
pc ──── hall ──── r1 ──── line ──── isp ──── line ──── r2 ────┤  10.7.2.1      10.7.2.20
10.7.1.10     10.7.1.1  203.0.113.7    .1   198.51.100.1  .80 └── archive ─── store
                                                                 10.7.3.1      10.7.3.30
```

> A town hall has a WireGuard tunnel to its second building. Two networks are there: the office, and since this week the archive. The pc in the hall gets replies from the server in the office, and none from store, the host of the archive.
>
> **Should work:** the pc gets replies from 10.7.2.20 and from 10.7.3.30. r1 takes nothing else from r2.
>
> 1. Ping both hosts from the pc. Who sends the message?
>
>    ```sh
>    ping -c 1 10.7.2.20
>    ```
>
>    ```sh
>    ping -c 1 10.7.3.30
>    ```
>
> 2. On that router, look at the routes, and at the tunnel:
>
>    ```sh
>    ip route
>    ```
>
>    ```sh
>    wg show
>    ```
>
> 3. Mend the tunnel there. The command names the peer by its public key. Tap it below the terminal, and add the rest:
>
>    ```text
>    wg set wg0 peer KEY allowed-ips NETWORK,NETWORK
>    ```
>
>    This list takes the place of the old one. There is a comma between the networks, and no space.
>
> Then choose **Check**.

The terminal starts on the pc. The chip for step 3 is `wg set wg0 peer sMo82IJOSCdO8R1ZSrgyZTuzTKhsBTN1kf2IirEJ0nA= allowed-ips`.

| Check | Must |
|---|---|
| `pc-reaches-store` | pass |
| `only-these-networks` | pass: the list has no address outside the two networks |
| `pc-reaches-server`, `provider-knows-no-building`, `r2-is-as-it-was`, `r1-has-one-peer`, `r1-has-its-routes` | pass (they were right) |
| `archive-is-allowed` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| `provider-knows-no-building` or `r2-is-as-it-was` fails | Something on isp or r2 is not as it was, and it was right. Choose **Reset network**, and change only the tunnel on r1. |
| `r1-has-one-peer` fails | r1's tunnel is off, or it does not have exactly one peer any more. With another key, `wg set` makes a second peer. Choose **Reset network**, and tap the command, so that the key is right. |
| `r1-has-its-routes` fails | r1 does not send both networks into the tunnel any more. Its routes were right. Choose **Reset network**, and change only the tunnel. |
| `only-these-networks` fails | r1 now takes more from r2 than packets of the two networks. Name only these two: `10.7.2.0/24,10.7.3.0/24`. |
| `pc-reaches-server`, `pc-reaches-store` and `archive-is-allowed` fail | r1's list fits neither network now. The new list takes the place of the old one, so name both networks, each with its `/24`. |
| `pc-reaches-server` fails, `pc-reaches-store` passes | store replies now, and the server does not any more. The new list has taken the place of the old one. Name both networks, each with its `/24`, with a comma and no space between them. |
| `pc-reaches-server` fails | The archive is in the list, but neither host replies. Something else on the way has changed. Choose **Reset network**, and change only the list. |
| `archive-is-allowed` fails, first or second wrong check | The message comes from 10.7.1.1, and that is r1. It has a route to 10.7.3.0/24 into `wg0`. But which peer may have the address 10.7.3.30? On r1, `wg show` says it in the line *allowed ips*. |
| The same, later wrong checks | r1's list for its peer needs 10.7.2.0/24 and 10.7.3.0/24, each with its `/24`. Without that, an address stands for one host only. |
| Any other result | The list has the archive now, but store does not reply. Wait ten seconds, and choose **Check** again. If that does not help, choose **Reset network**, and change only the list. |

Done: "Lesson 24.2 done. The peer may have both networks now, and nothing else."

Answer (shown after three wrong checks):

> r1 has a route to the archive, but no peer may have its addresses. So r1 drops the packet and tells the pc. On r1:
>
> ```sh
> wg set wg0 peer sMo82IJOSCdO8R1ZSrgyZTuzTKhsBTN1kf2IirEJ0nA= allowed-ips 10.7.2.0/24,10.7.3.0/24
> ```

Why this fix step is not the example: the example's tunnel is right, and its key is another one. The learner has to see that a route alone is not enough.

### Decisions for 24.2

1. **The title** says what the question is about, and not the name of the program, which the text gives.
2. **The question is what the provider sees,** in the same place as in 24.1. So the learner compares two tunnels with everything else the same.
3. **The network is ready only when the tunnel is.** Its last service waits for a ping through it. So the run nearly always shows a ping, and not the handshake. The text explains the handshake for the rare run that shows it.
4. **The learner does not type a key.** It has 44 characters. A chip has the command with the key in it, and the hint for a second peer covers a mistake.
5. **The keys are for the lab only.** Each private key is the SHA-256 sum of a line of text that stands in the scenario, and that calls itself a test key. So no secret is in the repository, and the public keys on the page are always the same.
6. **`0.0.0.0/0` is refused in the fix step.** People use it when all traffic should go through a tunnel. Here it would let r2 send packets with any address.

---

## 24.3 One network in two buildings

### The example network (scenario `tun-one-network`, no fault)

```text
pc ──── sw1 ──────── r1 ──────── sw2 ──── printer
10.0.5.10   10.0.1.2   10.0.1.1  10.0.2.1   10.0.2.2   10.0.5.20
```

Picture: yes. r1 stands between the two switches.

Text before the choices:

> A firm has moved its printer to a second building. The printer has kept its address, 10.0.5.20/24, and the pc in the first building has 10.0.5.10/24.
>
> sw1 and sw2 are the switches of the two buildings. A router, r1, is between them, and each switch has an address on the way to it. Somebody has given the two switches a tunnel, of a third kind.
>
> The pc lists the way to the printer. In such a list, `!H` after a time means: this host cannot be reached.

The command, on the pc:

```sh
traceroute -n 10.0.5.20
```

### Prediction

**What stands below the first line?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A (answer) | ` 1  10.0.5.20  …` | — |
| B | ` 1  10.0.1.1  …` and ` 2  10.0.5.20  …` | "A router is on the way, so it is in the list." |
| C | ` 1  10.0.5.10  … !H` | "The pc asks for the printer with ARP, and ARP does not pass a router." |

Feedback after the run:

- **A:** Right. The tunnel carries whole frames from one switch to the other. For the pc, the printer is on the same switch, and there is no router.
- **B:** Not right. r1 passes on only the outer packets, between the two switches. For the pc, the printer is on the same switch, because the tunnel carries whole frames.
- **C:** Not right. ARP does not pass a router by itself. But this tunnel carries whole frames from one switch to the other, and an ARP question is one of them.
- **No guess:** Answer: A. The tunnel carries whole frames from one switch to the other. For the pc, the printer is on the same switch, and there is no router.

### What happened

Output (verified):

```text
traceroute to 10.0.5.20 (10.0.5.20), 30 hops max, 60 byte packets
 1  10.0.5.20  2.000 ms  1.900 ms  6.250 ms
```

> **This tunnel carries frames, not packets.** GRE and WireGuard took an IP packet from a router. Here a switch hands over a whole frame, with its hardware addresses (2.2). The pc pings the printer every two seconds, and tcpdump on r1 shows one of these pings:
>
> ```text
> IP 10.0.1.2.58498 > 10.0.2.2.4789: VXLAN, flags [I] (0x08), vni 7
> IP 10.0.5.10 > 10.0.5.20: ICMP echo request, id 25, seq 1, length 64
> ```
>
> The first line is the outer packet: a UDP message from sw1 to port 4789 of sw2. The second line is what is in the frame inside. The kind of tunnel is called **VXLAN**, *virtual extensible LAN*. A *LAN* is a network of hosts on the same switches.
>
> **One port more.** On sw1, `bridge link` lists the tunnel as a port, like the one with the pc:
>
> ```text
> 2: eth0@if7: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 master br0 state forwarding priority 32 cost 2
> 5: vxlan7: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1450 master br0 state forwarding priority 32 cost 2
> ```
>
> So everything of chapter 4 goes on as before. The switches learn hardware addresses, and a broadcast, such as an ARP question, comes out in both buildings.
>
> **To make the tunnel,** on sw1:
>
> ```text
> ip link add vxlan7 type vxlan id 7 remote 10.0.2.2 dstport 4789 dev eth1
> ip link set vxlan7 master br0
> ip link set vxlan7 up
> ```
>
> | Part | Meaning |
> |---|---|
> | `id 7` | The number of this network, in tcpdump `vni 7`. Both ends need the same one. Many networks can share the way, each with a number of its own |
> | `remote 10.0.2.2` | The other end |
> | `dstport 4789` | The port for VXLAN, at the other end |
> | `dev eth1` | The interface where the outer packets go out |
>
> **The tunnel has less room than the way.** Outside the pc's packet there are now a frame header of 14 bytes, VXLAN's own 8, UDP's 8, and an IP header of 20. That makes 50. The way carries 1500, so `vxlan7` has an MTU of 1450. The pc and the printer have 1450 here too.
>
> **Where it is used.** Clouds and data centres give each customer such networks, over routers that all of them share.
>
> Watch for: two buildings on one network also share its trouble. A loop or a wrong DHCP server in one of them is felt in the other.
>
> Remember: VXLAN puts a whole frame into a packet, so two switches with a routed network between them act like one.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `flags [I] (0x08)` | The mark that says that a number of a network follows. It is always there. |
> | `vni` | *VXLAN network identifier*: the number of the network. |
> | `.58498` | The port that the message comes from. The switch picks it, one for each conversation inside. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On r1, watch one packet. It has two lines. The second one is a ping, or an ARP question or answer, because these go through the tunnel too:
>
>    ```sh
>    tcpdump -n -c 1 udp
>    ```
>
> 2. On the pc, look at the hardware address behind 10.0.5.20:
>
>    ```sh
>    ip neigh
>    ```
>
>    Then look at the printer's own address, on the printer. Is it the same?
>
>    ```sh
>    ip link
>    ```
>
> 3. On sw1, look at the ports. Which one has the smaller MTU?
>
>    ```sh
>    bridge link
>    ```

For the reviewer: in 2 both show 02:00:00:00:00:14. In 3 it is `vxlan7`, with 1450.

### Fix the network and check it (scenario `tun-long-page`, fault `too-big-for-the-tunnel`)

```text
pc ──── sw1 ──────── r1 ──────── sw2 ──── web
10.7.5.10   10.7.1.2   10.7.1.1  10.7.2.1   10.7.2.2   10.7.5.80
```

> A library has moved its web server, web, to a second building. The way between the buildings belongs to a provider. A VXLAN tunnel joins the two switches.
>
> The pc still gets the short page at 10.7.5.80. But the long list does not come. At first, this command on the pc prints nothing, and does not end until you choose **Stop**:
>
> ```sh
> wget -qO - 10.7.5.80/shelves.txt
> ```
>
> **Should work:** the pc gets the list, down to *This is the last shelf.* A ping with 3000 bytes of data gets a reply too. Both hosts send only packets that fit into the tunnel. The switches and r1 stay as they are.
>
> 1. On the pc, send the largest packet that its interface allows. Then try smaller ones. Who tells the pc what is wrong?
>
>    ```sh
>    ping -c 1 -M do -s 1472 10.7.5.80
>    ```
>
> 2. On sw1, look at the MTU of each interface:
>
>    ```sh
>    ip link
>    ```
>
> 3. Set an MTU that fits, on each host that sends packets that are too big:
>
>    ```text
>    ip link set INTERFACE mtu NUMBER
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `pc-gets-the-long-list` | pass |
| `large-ping-both-ways` | pass: a ping with 3000 bytes of data and its reply go through in pieces that fit |
| `pc-fits`, `web-fits` | pass: the interface has an MTU of 1450 or less |
| `pc-reaches-web`, `way-is-as-it-was`, `switches-as-they-were`, `sw2-as-it-was` | pass (they were right) |

Hints:

| Result | Hint |
|---|---|
| `way-is-as-it-was`, `switches-as-they-were` or `sw2-as-it-was` fails | An interface of r1 or of a switch has changed. They only pass on what others send. Choose **Reset network**, and look for the hosts that send. |
| `pc-reaches-web` fails | Even a small ping gets no reply now, and at first it did. Choose **Reset network**, and change only an MTU. |
| `pc-fits` passes, `web-fits` fails | The pc sends packets that fit now. But `eth0` on web still has an MTU above 1450. |
| `web-fits` passes, `pc-fits` fails | web sends packets that fit now. But `eth0` on the pc still has an MTU above 1450. The pc can remember a smaller size for ten minutes (7.3), so a ping can work for now. |
| `pc-fits` and `web-fits` fail, first or second wrong check | A switch drops in silence what does not fit into the tunnel. On sw1, `ip link` shows the MTU of `vxlan20`. Which two hosts can send packets that are larger? |
| The same, later wrong checks | The tunnel takes 1450 bytes. The interface `eth0` on the pc and on web still has a larger MTU. Give both of them 1450. |
| Any other result | Both hosts send packets that fit, but the list or a large ping does not get through. Choose **Reset network**, and change only the MTU of `eth0` on the pc and on web, to 1450. |

Done: "Lesson 24.3 done. Both hosts send packets that fit into the tunnel."

Answer (shown after three wrong checks):

> The tunnel takes packets of 1450 bytes, and the two hosts sent up to 1500. On the pc, and then on web:
>
> ```sh
> ip link set eth0 mtu 1450
> ```

Why this fix step is not the example: in the example both hosts have the right MTU, and nothing of the example changes one. The learner has to find out that it is the ends that send too much, and that there are two of them.

### Decisions for 24.3

1. **The title.** "A layer 2 network over a routed one" gives the answer, and the course has not explained the word *layer* here. The new title says what the owner of the network wants.
2. **traceroute asks the question.** The learner knows that it lists routers. That a router stands between the two and does not show is the idea of the lesson.
3. **The mistake about ARP is a choice of its own.** After chapters 2 to 5 it is the best reason to think that this cannot work.
4. **The fault is at the hosts, not at the tunnel.** Linux gives the tunnel the right MTU by itself, because the command names `dev`. It refuses a larger one. What goes wrong in practice is a host that does not know of the tunnel.
5. **The large ping is a check of its own.** With only one of the two hosts mended the list comes, because the two ends of a TCP connection tell each other what they take. A large ping needs both.
6. **A switch sends no message, with one exception.** Linux's VXLAN answers *Frag needed* for a packet that is one to four bytes too big, and drops a larger one in the bridge before. A learner who tries `-s 1423` sees *From 10.7.5.80 … mtu = 1450*. The pc then remembers this size for ten minutes (7.3), and the list and its large pings can arrive although its MTU is still 1500. So the check also asks for the MTU of both hosts.

---

## 24.4 A tunnel for one port

### The example network (scenario `tun-ssh-localhost`, no fault)

```text
pc ──── lan ──── gate
10.0.1.10        10.0.1.22
```

Picture: yes. It shows the pc and gate, each with the note "web server at port 80".

Text before the choices:

> **SSH** is an encrypted connection to another host. It gives you a terminal on that host, which the terminal on this page cannot show. The pc may log in to gate.
>
> SSH can also carry other connections. Somebody has run this on the pc:
>
> ```sh
> ssh -f -N -L 8080:localhost:80 gate
> ```
>
> Now ssh listens at port 8080 of the pc. What comes in there goes through a tunnel, and then to *localhost*, port 80. The name **localhost** stands for 127.0.0.1, the loopback address (1.3).
>
> The pc has a web server at port 80, and gate has one too. The pc asks at port 8080.
>
> This network needs a little longer to start than others, because ssh logs in first.

The command, on the pc:

```sh
wget -qO - 127.0.0.1:8080
```

### Prediction

**What does wget print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `This page is on the pc.` | "*localhost* is the host where I type the command." |
| B (answer) | `This page is on gate.` | — |
| C | `wget: can't connect to remote host (127.0.0.1): Connection refused` | "No web server listens at port 8080, so nobody answers." |

Feedback after the run:

- **A:** Not right. The connection comes out of the tunnel on gate, and gate looks up *localhost* there. On gate, that is gate itself.
- **B:** Right. The connection comes out of the tunnel on gate, and gate looks up *localhost* there. On gate, that is gate itself.
- **C:** Not right. ssh listens at port 8080 of the pc. It hands the connection to gate, and gate looks up *localhost* there: on gate, that is gate itself.
- **No guess:** Answer: B. The connection comes out of the tunnel on gate, and gate looks up *localhost* there. On gate, that is gate itself.

### What happened

Output (verified):

```text
This page is on gate.
```

> **There are three roles:** one host listens, one makes the connection, and one is the target. One host can have two of them, as gate has here. Read the option `-L` from the left:
>
> | Part | Meaning |
> |---|---|
> | `8080` | The port on this host, the pc, where ssh listens |
> | `localhost:80` | The target. The far host makes a new connection to it |
> | `gate` | The far host, at the other end of the tunnel |
>
> This is called a **forward**. The target can be another host that gate reaches, by its address or by a name that gate knows. It need not be one that the pc knows. The target sees a connection from gate, and nothing of the pc.
>
> **Only the pc itself can use port 8080.** ssh listens at 127.0.0.1, so no other host gets in (12.2).
>
> **Two options keep it in the background:**
>
> | Option | Meaning |
> |---|---|
> | `-f` | Log in, and then go on in the background, so that the terminal is free again |
> | `-N` | Run no command on the far host. Only forward |
>
> **To end a forward,** end its ssh. The first command shows which ones run, and the second one ends them all:
>
> ```sh
> pgrep -a ssh
> pkill ssh
> ```
>
> On a server that others log in to, `pkill ssh` can end their logins too. The name fits every program with *ssh* in it.
>
> **To start one.** With one more option, ssh ends with an error when it cannot listen at the port. Without it, ssh would stay in the background and be of no use:
>
> ```sh
> ssh -f -N -o ExitOnForwardFailure=yes -L 8080:localhost:80 gate
> ```
>
> If an old forward still has the port, it says this:
>
> ```text
> bind [127.0.0.1]:8080: Address already in use
> channel_setup_fwd_listener_tcpip: cannot listen to port: 8080
> Could not request local forwarding.
> ```
>
> **It carries connections, not packets.** The tunnels of 24.1 to 24.3 took every packet of a network. This one takes TCP connections to one port, so a ping does not go through it. A program called *sshuttle* does the same for whole networks, and looks like a VPN: it catches the TCP connections of this host, and makes new ones at the far end. A ping does not go through that either.
>
> Watch for: when nobody listens at the target, the forward itself still works. wget then connects to port 8080, and the connection ends at once: *error getting response: Connection reset by peer*. The second half can be missing.
>
> Remember: `ssh -L` listens on this host, and the far host makes the connection to the target.

> **Why does ssh ask for no password?** (closed on the page)
>
> The pc has a private key, as in 24.2, and gate has a list of public keys that may log in: `/root/.ssh/authorized_keys`. gate has a key too, so that nobody else can say that it is gate. The pc keeps gate's public key in `/root/.ssh/known_hosts`.
>
> On a computer of your own, ssh asks about this at the first login: *Are you sure you want to continue connecting?* The network of this lesson has written the key down already.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `-o NAME=VALUE` | Sets one of the many settings of ssh. |
> | `bind` | To take a port. A program does this before it listens. |
> | `channel_setup_fwd_listener_tcpip` | The part of ssh that reports the error. *fwd* is short for *forward*. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, ask at port 80, without the tunnel. Whose page is it?
>
>    ```sh
>    wget -qO - 127.0.0.1
>    ```
>
> 2. End the forward, and ask at port 8080 again:
>
>    ```sh
>    pgrep -a ssh
>    ```
>
>    ```sh
>    pkill ssh
>    ```
>
>    ```sh
>    wget -qO - 127.0.0.1:8080
>    ```
>
> 3. Start it again. The login takes some seconds.
>
>    ```sh
>    ssh -f -N -o ExitOnForwardFailure=yes -L 8080:localhost:80 gate
>    ```

For the reviewer: 1 prints *This page is on the pc.* wget in 2 prints *Connection refused*. After 3 the example runs again. A learner who stops after 2 gets the page's own line, *This run does not show what the question is about*, with a button that puts the network back.

### Fix the network and check it (scenario `tun-ssh-forward`, fault `leads-to-gate`)

```text
pc ──── office ──── gate ──── inside ──── web
10.7.1.10      10.7.1.22  10.7.2.1      10.7.2.80
```

> A café has a *rota*, the plan of who works when. It is on a web server, web, at port 80. Only gate has a cable to it. gate is no router, and passes nothing on. The pc may log in to gate with ssh.
>
> Somebody has started a forward on the pc, so that the rota is at 127.0.0.1:8080. But no page comes.
>
> **Should work:** on the pc, `wget -qO - 127.0.0.1:8080` prints the rota. web and gate stay as they are.
>
> 1. On the pc, ask for the page, and then look at the forward:
>
>    ```sh
>    wget -qO - 127.0.0.1:8080
>    ```
>
>    ```sh
>    pgrep -a ssh
>    ```
>
> 2. End this forward, and start one that leads to the right place:
>
>    ```text
>    pkill PROGRAM
>    ssh -f -N -o ExitOnForwardFailure=yes -L PORT:TARGET:PORT gate
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `pc-gets-the-rota` | pass |
| `gate-passes-nothing-on`, `gate-has-no-web-server`, `gate-gets-the-rota`, `gate-takes-logins` | pass (they were right) |
| `something-listens`, `old-forward-runs`, `another-forward-runs` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `gate-passes-nothing-on`, `gate-has-no-web-server`, `gate-gets-the-rota` or `gate-takes-logins` fails | Something on gate or web is not as it was, and it was right. Choose **Reset network**, and change only the forward on the pc. |
| `old-forward-runs` passes, first or second wrong check | A forward still leads to gate itself, and gate has no web server. Look at what stands after `-L`. Which host makes the connection to the target, and what is *localhost* there? |
| The same, later wrong checks | The target has to be web, 10.7.2.80, at port 80. The old forward still has port 8080. End it first, with `pkill ssh`. |
| `something-listens` fails, `another-forward-runs` passes | A forward runs, but not at port 8080 of the pc. The first number after `-L` is the port on the pc. End this ssh, and start it with 8080. |
| `something-listens` fails | No forward runs on the pc now. Start one. If ssh printed an error, read its first line. If you left out `-f`, the forward ended when you chose Stop or **Check**. |
| Any other result | ssh listens at port 8080, but no rota comes out. On the pc, `pgrep -a ssh` shows the target. It has to be 10.7.2.80, and the port 80. If it is, choose **Reset network**, and change only the forward. |

Done: "Lesson 24.4 done. gate connects to web, and the pc gets the rota at its own port 8080."

Answer (shown after three wrong checks):

> The forward led to *localhost*, and at the far end that is gate itself. On the pc:
>
> ```sh
> pkill ssh
> ssh -f -N -o ExitOnForwardFailure=yes -L 8080:10.7.2.80:80 gate
> ```

Why this fix step is not the example: here a third host has the page, and the target of the example is the fault. The example's command does not even start, because the old forward has the port.

### Decisions for 24.4

1. **The title is the plan's.** It says what the tunnel is for, and not where the target is looked up.
2. **Two web servers with different pages** make the word *localhost* something to see. With one page, a wrong idea would give the right output.
3. **OpenSSH, not a smaller program.** Dropbear was as fast and has a free licence too. But the command, the messages and the manual page of OpenSSH are the ones that the learner meets on almost every machine. Most of what it needs was in the guest already.
4. **No terminal on gate.** The page sends each command to one shell, so a second shell on gate would take the next command. The guest's `/etc/ssh/ssh_config` has *StdinNull yes* and *RequestTTY no*, so `ssh gate` ends at once. `ssh gate hostname` works.
5. **An older way to agree on keys.** Since version 9.0, OpenSSH also uses one that is made against future quantum computers. In this guest a login then takes three times as long. `/etc/ssh` in the guest names `curve25519-sha256` instead, for all labs.
6. **`pkill ssh` ends every ssh of the host.** The learner knows `pkill` from 8.2, where it ended a server. On the pc nothing else is called ssh. The text says that it ends them all.
7. **sshuttle is named only.** It needs Python, which the guest does not have.

---

## Chapter 24 task: Join two sites with WireGuard

### The network (scenario `tun-task`, fault `one-end-only`)

```text
pc ──── valley ──── r2 ──── line ──── isp ──── line ──── r1 ──── hill ──── server
10.7.2.10      10.7.2.1  100.64.0.2    .1    203.0.113.1   .7    10.7.1.1   10.7.1.80
```

Picture: yes. It has every address, and at isp the note "translates addresses".

> Two farms want one private network. The one on the hill has finished its end of a WireGuard tunnel, on r1. You are in the valley, and make the other end, on r2.

The terminal starts on r2. The task has two parts.

**Part 1: the tunnel**

> The hill has sent you the public key of r1:
>
> ```text
> lJ6xK869rVLW70Elc6ng/6UMM+AqrHjuhkMcKQtbcX0=
> ```
>
> - r1 has the address 203.0.113.7, and its WireGuard uses port 51820.
> - The network on the hill is 10.7.1.0/24.
> - r2 has its private key already, in the file `/etc/wireguard/private.key`. The hill has the public key that belongs to it, so make no new one.
> - r2 takes from r1 only packets of the hill's network.
> - Change only r2.
>
> **Done when:** on the pc, `wget -qO - 10.7.1.80` prints *Milk today: 412 litres.*
>
> **Where to look:** the commands for a WireGuard tunnel, and what *allowed ips* means, are in 24.2. A route into a tunnel is in 24.1 too.

The chips have `wg set wg0 peer lJ6xK869rVLW70Elc6ng/6UMM+AqrHjuhkMcKQtbcX0=`, so that nobody has to type the key.

| Check | Must |
|---|---|
| `pc-gets-the-page`, `goes-through-wireguard` | pass |
| `only-the-hill` | pass: no address outside the hill's network is allowed |
| `provider-is-as-it-was`, `r1-is-as-it-was` | pass (they were right) |
| `file-has-its-key`, `r2-has-an-interface`, `r2-has-its-key`, `r2-knows-r1`, `r2-knows-the-way`, `hill-is-allowed`, `r2-interface-is-on`, `r2-has-the-route` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `provider-is-as-it-was` or `r1-is-as-it-was` fails | Something on isp or r1 is not as it was, and it was ready. Choose **Reset network**, and change only r2. |
| `file-has-its-key` fails | The file on r2 has another key now, or is gone, and the hill does not know the new one. Choose **Reset network**, and make no new key. |
| `r2-has-an-interface` fails | r2 has no WireGuard interface yet. Which command of 24.2 makes one? |
| `r2-has-its-key` fails | r2's interface does not have its private key yet, or there are two interfaces. The option *private-key* takes the name of the file. |
| `r2-knows-r1` fails | r2 has no peer yet, or not only the right one. `wg show` lists the peers, and the key of r1 stands in part 1. If a wrong one is there, delete the interface with `ip link del` and its name, and begin again. |
| `only-the-hill` fails | The peer may have addresses that are not on the hill. The list *allowed-ips* needs only the hill's network. |
| `hill-is-allowed` fails | The peer has no list with the hill's network yet. Give it one with *allowed-ips*. |
| `r2-knows-the-way` fails | r2 knows the peer's key, but not the right place to send to. The *endpoint* is the address and the port of r1, with a colon between them. |
| `r2-interface-is-on` fails | The tunnel has all it needs, but its interface is off. |
| `r2-has-the-route` fails | The tunnel is ready, but r2 does not send the packets for the hill into it. Which command sends a network into an interface? |
| Any other result | Everything is in place, but the page does not come. The first packet has to wait for the handshake, so choose **Check** again in ten seconds. If that does not help, choose **Reset network**, and make only the tunnel. |

Passed: "The two farms have one private network."

Answer (shown after three wrong checks):

> On r2:
>
> ```sh
> ip link add wg0 type wireguard
> wg set wg0 private-key /etc/wireguard/private.key
> wg set wg0 peer lJ6xK869rVLW70Elc6ng/6UMM+AqrHjuhkMcKQtbcX0= endpoint 203.0.113.7:51820 allowed-ips 10.7.1.0/24
> ip link set wg0 up
> ip route add 10.7.1.0/24 dev wg0
> ```
>
> If a command says *File exists*, you have done that step already.

**Part 2: find a word in the manual**

> The provider translates the addresses of the valley. So r1 does not know where r2 is until r2 sends something. After that, isp keeps its note about this conversation for a while (9.2). When the tunnel is silent for longer, the note is gone, and the server on the hill cannot reach the pc.
>
> WireGuard can help: r2 can send r1 an empty packet every 25 seconds, so that the note stays. This is a setting of the peer, in the command `wg set`.
>
> **Which word do you write before the 25?** The answer is in the manual page for wg, in the part about `set`:
>
> ```sh
> man wg
> ```

The answer is `persistent-keepalive`. Taken too: the word with anything after it, such as `persistent-keepalive 25`, `PersistentKeepalive` (the word for a file), and a whole `wg set` command with the word in it.

| What was typed | Reply |
|---|---|
| `keepalive`, `persistent`, `persistent keepalive` | Almost. The word has two parts, joined by a dash. |
| `endpoint` | Not this one. It says where r1 is, and r2 knows that already. |
| `listen-port`, `allowed-ips`, `preshared-key`, `private-key`, `fwmark`, `remove`, `peer` | Not this one. It is a setting of `wg set`, but it sends nothing by itself. |
| Anything else | Not this one. In the manual page, look at the command `set`. One of the settings of a peer takes a number of seconds. |

After three wrong tries: "The word is `persistent-keepalive`."

Reply to the right word:

> **Right: `persistent-keepalive`.** When part 1 is done, run this on r2. If your interface has another name, write that one:
>
> ```sh
> wg set wg0 peer lJ6xK869rVLW70Elc6ng/6UMM+AqrHjuhkMcKQtbcX0= persistent-keepalive 25
> ```
>
> `wg show` then has one line more: *persistent keepalive: every 25 seconds*. Only the side behind the translation needs it.

Done: "Chapter 24 done. You made one end of an encrypted tunnel, and joined two networks over a provider that can read neither."

### Decisions for the task

1. **One end is ready.** Both ends would be the same five commands twice. In practice the other end often belongs to somebody else, who sends a key, an address and a network.
2. **The provider translates addresses.** This is so for many real lines, and it gives part 2 a reason. r1 has no endpoint for r2, so `wg show` on r1 fills in this line by itself after the first packet.
3. **The port of r2 is free.** The text does not ask for one, and nobody has to know it. Any number passes.
4. **The answer does not name `listen-port`,** although 24.2 does, for the same reason.

---

## Manuals panel for this chapter

The notes can be read before the guess, so they say only what a command is for.

| Command | One line | Page |
|---|---|---|
| `tcpdump -n -c 2 ip` | Prints two packets, and leaves out ARP. | tcpdump(8) |
| `ip tunnel show` | Shows the tunnels of this host. | ip-tunnel(8) |
| `ip link add … type gre` | Makes a tunnel. | ip-link(8) |
| `wg` | Shows and sets WireGuard tunnels. | wg(8) |
| `traceroute -n` | Lists the way to a host. | traceroute(1) |
| `bridge link` | Lists the ports of a switch. | bridge(8) |
| `ssh` | Logs in to another host, or carries connections to it. The options are in alphabetical order. | ssh(1) |

The course gets three of these pages with this chapter: ip-tunnel(8), wg(8) and ssh(1). ssh_config(5) is left out: no lesson needs it, and with it the file for the search in the manuals would be over its limit.

---

## In the guest

- **New programs:** `wg` from wireguard-tools (GPL 2), and `ssh`, `sshd` and `ssh-keygen` from OpenSSH (a licence of the BSD kind). They are in `/sw.img`. OpenSSH's largest libraries were there already, for Unbound and dig. `lab.bin.gz` grows from 35.5 to 36.2 MB.
- **Settings:** `/etc/ssh/ssh_config` and `/etc/ssh/sshd_config`, the same in every lab. A scenario gives sshd its host key with `-h`.
- **Two lines in `init-min`:** without the first one, the module for GRE gives every host the interfaces *gre0*, *gretap0* and *erspan0*. The second one turns off the colours of wg.
- **No new kernel module.** `ip_gre`, `wireguard` and `vxlan` were there.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), built with
`spike/v86/guest/build-min.sh`. This runs every command below and compares the result:

```sh
node bench/first-network.mjs --steps ./tunnels-steps.mjs
```

Each step that has an expectation gave it. Each section had a guest of its own. The outputs quoted in the lessons come from these runs or an earlier
one of the same commands in the same guest. In the text, the times at the front of tcpdump's lines are left out where only a line or two are quoted. Numbers after *id*, ports of the sender, and times change from run to run.

**The example is not the answer (issue #20).** For 24.1 to 24.4, the steps file runs the example's commands and those of Try it on
hosts of the network to fix, and then the checks. The network was still broken each time.

- **24.1** The two lines on isp, the routes of isp, and traceroute with r1, r2 and the server. The three commands of the text make the tunnel again after it was deleted. Accepted: `ip link set`, `ip tunnel change`, and a new tunnel with another name. Refused: the tunnel off; the tunnel on again without its route; the right end on r1 with a wrong one on r2.
- **24.2** The length 128 on isp, and the bare ping on `wg0`. The commands of the text make the tunnel again. Accepted: the two networks; 10.7.2.0/23, which is both; the archive's host alone beside the office. Refused: only the archive, where the office is lost; `0.0.0.0/0`; the archive without its `/24`; the right list for another key. A space after the comma gives an error, and changes nothing.
- **24.3** One line from traceroute, and `!H` for an address that nobody has. The tunnel made again by the commands of the text. Accepted: 1450 and 1400 on both hosts. Refused: only one of the two; 1451 on web; a smaller MTU on sw1; a way that the learner has made wider, because the bridges of the lab still take 1500; and the pc at 1500 after a ping with `-s 1423`, when its large pings arrive.
- **24.4** gate's page at port 8080, the pc's at port 80, and *Connection refused* for another host at port 8080. `ssh gate` ends at once, and the next command runs on the pc. Accepted: 10.7.2.80 or *web* as the target, an address in place of the name gate, and the options in one word. Refused: port 8081, a target where nobody is, and gate's own address.
- **Task** Accepted: the commands of the answer; the same in another order, with another name, a port and an address; persistent-keepalive as well. Refused: every state on the way through the answer, with a check after each step; a wrong port; `0.0.0.0/0`; another network; no private key; a second peer; a new key in the file. The server on the hill reaches the pc after the first packet, and `wg show` on r1 then has the provider's address as the endpoint.

**Time and memory.** On the cloud computer, a login with ssh took 1.8 to 2.7 s, and 12 to 17 s in a browser slowed to a quarter of its speed. With OpenSSH's default way to agree on keys it was 6 to 7 s, and 43 to 48 s. Dropbear took 1.9 s. With a forward up, `free` shows 24 of 95 MB free, and 28 before the login. `sshd -r` then took a sixth off each login.

**The time to build a network,** in a browser slowed to a quarter of its speed, with two such browsers side by side: 52 to 61 s for the examples of 24.1 to 24.3 with five hosts, 69 s for the six hosts of the fix step of 24.2, and 54 to 61 s for the two and three hosts of 24.4. In the same test, the four hosts of 9.1 took 42 s and the six of the task of chapter 10 took 74 s. So a host costs about as much as
in earlier chapters, and only 24.4 is slower for its size: it makes two keys, starts sshd and logs in. Its page says so. A trace of the first half of a build shows no single slow step, only many short programs at about 0.1 s each. They come from the shared compiler.

**The manual page.** wg(8) says of `persistent-keepalive`, under `set`: "it represents, in seconds, between 1 and 65535 inclusive, how often to send an authenticated empty packet to the peer, for the purpose of keeping a stateful firewall or NAT mapping valid persistently."

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- What sshuttle does, where VXLAN is used, that `pkill ssh` can end logins on a server, and what ssh asks at a first login are common knowledge, and were not run here.
- Nothing was run on a real phone. No learner has tried the text.
