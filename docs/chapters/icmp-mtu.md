# Chapter 7: ICMP, TTL and packet size

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 6](routing-tables.md). The networks are scenarios in the shared format, in `scenarios/icmp-*`, `ttl-*` and `mtu-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** `ip addr` (1.1), ping and its output, the echo request and echo reply (1.2), turning an interface on and off (1.3), `ip link` (1.4), reading a manual page (2.1),
tcpdump (2.2, 2.4), ARP (2.3), `ip route` (5.1), `ip route add` (5.2), traceroute and the TTL (5.3), `sysctl` (5.4), a route back (5.5), and
the messages `Destination Net Unreachable` (6.1) and `Time to live exceeded` (6.3).

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 7.1 When a packet does not arrive | Yes, 3 choices | Nobody is there, so nobody can answer; or the pc finds it out itself | A router on the way back has no route, and it tells the server, not the pc |
| 7.2 What a reply's TTL tells you | Yes, 3 choices | A reply starts again, so it has 64; or both ways count | A server starts its packets with a TTL that is too low |
| 7.3 When a packet is too big | Yes, 3 choices | 1400 bytes of data fit in an MTU of 1400; or the pc knows every link on the way | One router's interface has a wrong, small MTU |
| 7.4 A narrow link behind a firewall | Yes, 3 choices | The router always gets its message through; or a large packet passes where a small one does | One of two firewalls drops the message that a packet is too big |
| Chapter 7 task | No (checked task) | — | Three links are narrower than the pc's own |

Commands and options this chapter teaches, in order: `ping -s` and `ping -M do` (7.3), `ip link set INTERFACE mtu NUMBER` (7.3), `nft list ruleset` and
`nft delete table ip NAME` (7.4; chapter 10 teaches `nft` itself). New settings and options that are only shown: `net.ipv4.ip_default_ttl` (7.2) and `ping -t` (7.2).
New words: **ICMP message** (7.1), **MTU**, **header**, **fragment** and **DF** (7.3), **firewall** and **path MTU discovery** (7.4). New messages:
`Destination Port Unreachable` and `Redirect Host` in one sentence each (7.1), `Frag needed and DF set` and `message too long` (7.3). The option of the task's manual question
is `--mtu` of traceroute.

Each lesson's idea in one sentence:

- **7.1** The router that drops a packet tells the packet's sender why.
- **7.2** The TTL of a reply tells how many routers it has passed.
- **7.3** A packet that is bigger than a link's MTU is split, or refused with a message that names the MTU.
- **7.4** When a firewall drops that message, large packets vanish and nobody says why.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

---

## 7.1 When a packet does not arrive

### The example network (scenario `icmp-no-host`, no fault)

```text
pc ──── net1 ──── r1 ──── net12 ──── r2 ──── net3 ──── server
10.0.1.10     10.0.1.1  10.0.12.1    10.0.12.2  10.0.3.1     10.0.3.10
```

Picture: yes. The learner matches the address in each choice with a host.

Text before the choices:

> The pc pings 10.0.3.99. That address belongs to net3, the server's network, but no host has it.
>
> Both routers know the way to net3, so the packet gets as far as r2.

The command, on the pc:

```sh
ping -c 1 10.0.3.99
```

### Prediction

**What does ping print between its first line and the statistics?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | nothing | "Nobody has the address, so there is nobody who could answer." |
| B | `From 10.0.1.10 icmp_seq=1 Destination Host Unreachable` | "The pc finds out itself, as it does on its own network." 10.0.1.10 is the pc. |
| C (answer) | `From 10.0.12.2 icmp_seq=1 Destination Host Unreachable` | — |

Feedback after the run:

- **A:** Not right. No host at 10.0.3.99 can answer, but r2 can. r2 looked for the host, did not find it, and told the pc.
- **B:** Not right. The pc says this only about its own network. For another network it hands the packet to a router, and does not see what happens to it. r2 looked for the host, and told the pc.
- **C:** Right. r2 is on net3, so it looked for the host there. It did not find one, and told the pc.
- **No guess:** Answer: C. r2 is on net3, so it looked for the host there. It did not find one, and told the pc.

### What happened

Output (verified):

```text
PING 10.0.3.99 (10.0.3.99) 56(84) bytes of data.
From 10.0.12.2 icmp_seq=1 Destination Host Unreachable

--- 10.0.3.99 ping statistics ---
1 packets transmitted, 0 received, +1 errors, 100% packet loss, time 0ms
```

> r2 asked with ARP who has 10.0.3.99. Nobody answered, so after up to three seconds r2 dropped the packet, and sent the pc a message.
>
> **ICMP** is the part of IP for such messages. Ping's echo request and echo reply are ICMP too. tcpdump on r1 shows the
> request, and then r2's message:
>
> ```text
> IP 10.0.1.10 > 10.0.3.99: ICMP echo request, id 29, seq 1, length 64
> IP 10.0.12.2 > 10.0.1.10: ICMP host 10.0.3.99 unreachable, length 92
> ```
>
> tcpdump writes *host* or *net*, and then the address that the packet was for. The message also carries the beginning of the lost packet, so it is longer than the
> words that you see.
>
> Read two things in a message about a lost packet:
>
> 1. **Who sent it.** That is where the packet ended. Here it is 10.0.12.2, r2's address on the link that leads back to the pc.
> 2. **What it says.** That is the reason.
>
> | ping prints | Who sends it, and why |
> |---|---|
> | Destination Net Unreachable | A router that has no route for the address. |
> | Destination Host Unreachable | A router that asked with ARP and got no answer: from the host, or from the next router. On your own network, your own host says this. |
> | Time to live exceeded | A router where the TTL got to 0. |
>
> Another one is *Destination Port Unreachable*: the host is there, but no program takes the packet. traceroute gets this one at the end of the way. Chapter 12
> explains ports.
>
> One message is not about a lost packet: *Redirect Host*. A router sends it when another router on your network is the shorter way. It still passes the packet on.
>
> **The message goes to the sender of the lost packet.** When a request is lost, that is the host that pings. When a *reply* is
> lost, it is the other host, because that one sent the reply. Then ping prints nothing.
>
> Watch for: when nothing comes back, ping waits about ten seconds before it prints its statistics.
>
> Watch for: nobody sends a message about a lost message, and a router limits how often it sends them. So when no message comes, something can still be wrong.
>
> Remember: the router that drops a packet tells the sender of that packet. The address says where, and the words say why.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. The pc also pings 10.0.3.99 by itself, every four seconds. Watch two packets on r1. Which line did r2 send?
>
>    ```sh
>    tcpdump -n -c 2 icmp
>    ```
>
> 2. No router has a route for 10.0.9.0/24. Which message do you expect, and from which router? Run this on the pc:
>
>    ```sh
>    ping -c 1 10.0.9.10
>    ```

For the reviewer: in 1, the message can come before the next request. 2 prints `From 10.0.12.2 icmp_seq=1 Destination Net Unreachable`. r1 has a default route to r2, and r2 has none.

### Fix the network and check it (scenario `icmp-lost-reply`, fault `no-way-back`)

```text
pc ── net1 ── r1 ── net12 ── r2 ── net23 ── r3 ── net3 ── server
10.7.1.10  10.7.1.1  .12.1    .12.2  .23.2    .23.3  10.7.3.1   10.7.3.10
```

> The pc pings the server every three seconds. It gets no reply, and no message either. All links work, and every router forwards.
>
> **Should work:** on the pc, `ping -c 1 10.7.3.10` gets a reply, and so would every other host on the pc's network, 10.7.1.0/24.
>
> 1. On the server, watch three packets:
>
>    ```sh
>    tcpdump -n -c 3 icmp
>    ```
>
> 2. One line there is a message from a router. Find out who sent it, and why. Then mend that router. This adds a route:
>
>    ```text
>    ip route add NETWORK via ADDRESS
>    ```
>
> Then choose **Check**.

The terminal starts on the pc. On the server, tcpdump prints the request, the reply, and `10.7.23.2 > 10.7.3.10: ICMP net 10.7.1.10 unreachable`.

| Check | Must |
|---|---|
| `pc-reaches-server` | pass |
| `r2-sends-net1-to-r1` | pass: r2 uses r1 for four addresses of the pc's network, from both halves |
| `r2-sends-pc-to-r1`, `r2-knows-no-way`, `request-arrives`, `pc-gets-past-r1` | not needed to pass; they only choose a hint |

A default route on r2 through r1 is right too.

Hints:

| Result | Hint |
|---|---|
| `r2-sends-net1-to-r1` passes, but `pc-reaches-server` fails | r2 knows the way back to the pc now. Something else changed on the way: choose **Reset network**, and add only the one route. |
| `pc-gets-past-r1` fails | The pc does not get as far as r1's other side now, and at first it did. Choose **Reset network**, and add only the one route. |
| `request-arrives` fails | r1's own pings do not reach the server now, and at first they did. Choose **Reset network**, and add only the one route. |
| `r2-sends-pc-to-r1` passes | r2 sends packets for the pc to r1 now, but not for every address of its network, 10.7.1.0/24. Give the route the whole network. |
| `r2-knows-no-way` fails | r2 has a route for the pc's address now, but it does not lead to r1. In the picture, the pc's network is behind r1. What is r1's address on net12? |
| `r2-knows-no-way` passes, first or second wrong check | On the server, run `tcpdump -n -c 3 icmp`. One line comes from neither the pc nor the server. Which router has the address that it begins with, and what does it say? |
| The same, later wrong checks | The message comes from 10.7.23.2, and that is r2. It says that r2 has no route for the pc's address, so r2 drops the server's reply. Give r2 a route for 10.7.1.0/24 through r1. |

Done: "Lesson 7.1 done. r2 dropped the reply, and told the server about it. Now it knows the way back to the pc."

Answer (shown after three wrong checks):

> The request arrives, and the server replies. r2 drops the reply, because it has no route to the pc's network, and tells the server. On r2:
>
> ```sh
> ip route add 10.7.1.0/24 via 10.7.12.1
> ```

Why this fix step is not the example: in the example the request is lost, and the pc gets the message. Here the reply is lost, and
the message goes to the server. The learner has to look there.

### Decisions for 7.1

1. **The title.** The plan's title, "Messages that routers send back", says who answers, and that is the question.
2. **An unknown host, not an unknown network.** Lesson 6.1 has shown `Destination Net Unreachable`. The last router and ARP are new, and the
   learner has seen the same words from the pc itself in 1.2.
3. **The text names redirects.** Chapter 6 turned them off, because no lesson explained them. A learner meets them on real networks, so
   they get two sentences.
4. **The pc pings by itself.** The page runs one command at a time, as chapter 2's document says. So in 7.1, 7.3 and 7.4 the pc sends the packets in the background, and the learner runs tcpdump on
   another host. The text says so each time.
5. **A lost reply in the fix step.** The plan says "Read which router sent the error". With a lost request, ping prints the router's address, and
   nobody needs tcpdump. The fault is the one of 5.5, but now the learner finds it from one message.

---

## 7.2 What a reply's TTL tells you

### The example network (scenario `ttl-far-server`, no fault)

```text
pc ── net1 ── r1 ── net12 ── r2 ── net23 ── r3 ── net3 ── server
10.0.1.10  10.0.1.1           │                 10.0.3.1   10.0.3.10
                             net2
                              │
                            office  10.0.2.20
```

Picture: yes. The learner counts the routers in it.

Text before the choices:

> Every packet has a TTL, and each router on the way takes one off. The server is a Linux host, and Linux starts its packets with 64.
>
> The pc pings the server once. The request passes r1, r2 and r3, and the reply comes back the same way.

The command, on the pc:

```sh
ping -c 1 10.0.3.10
```

### Prediction

**What is the TTL in the line that ping prints?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `ttl=64` | "The server sends a new packet, and new packets have 64." The learner forgets the way back. |
| B (answer) | `ttl=61` | — |
| C | `ttl=58` | "Three routers there and three back, so six are gone." |

Feedback after the run:

- **A:** Not right. The server did send its reply with 64. But the reply passed three routers on its way back, and each took one off.
- **B:** Right. The server sent its reply with 64, and three routers on the way back took one off each.
- **C:** Not right. The request and the reply are two packets, and each has its own TTL. ping shows the one of the reply: 64, less three routers on the way back.
- **No guess:** Answer: B. The server sent its reply with 64, and three routers on the way back took one off each.

### What happened

Output (verified):

```text
PING 10.0.3.10 (10.0.3.10) 56(84) bytes of data.
64 bytes from 10.0.3.10: icmp_seq=1 ttl=61 time=5.50 ms

--- 10.0.3.10 ping statistics ---
1 packets transmitted, 1 received, 0% packet loss, time 0ms
rtt min/avg/max/mdev = 5.499/5.499/5.499/0.000 ms
```

> So one ping tells you how far away a host is, without traceroute: 64 minus 61 is 3, so its reply passed three routers.
>
> **You need to know where the TTL started.** The sender chooses the number:
>
> | Sender | Starts with |
> |---|---|
> | Linux, macOS, phones | 64 |
> | Windows | 128 |
> | Many routers that do not run Linux | 255 |
>
> A way through the internet rarely has more than 30 routers. So take the smallest of the three that is not below the TTL that you see. A reply
> with 116 started with 128, and passed 12 routers. A reply with 64 started with 64, and passed none.
>
> **It counts the way back.** The reply can take another way than the request, with more routers or fewer. ping does not show how many routers the
> request passed.
>
> **When it starts too low,** the packet does not get home. With a start of 5, it passes four routers. The fifth one gets to 0, drops it, and tells the
> packet's sender: *time exceeded*.
>
> Watch for: a TTL that suddenly changes means that the packets take another way, or that another host answers.
>
> Remember: the start, less the TTL of the reply, is the number of routers on the way back.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, ping the computer in the office. With which number did its reply start, and how many routers did it pass?
>
>    ```sh
>    ping -c 1 10.0.2.20
>    ```
>
> 2. On the office computer, look at the setting. Were you right?
>
>    ```sh
>    sysctl net.ipv4.ip_default_ttl
>    ```
>
> 3. With `-t` you choose the TTL of the request. Which router drops this one? Say it before you run it on the pc:
>
>    ```sh
>    ping -c 1 -t 3 10.0.3.10
>    ```

For the reviewer: 1 prints `ttl=126`: 128, less r2 and r1. 3 prints `From 10.0.23.3 icmp_seq=1 Time to live exceeded`, from r3.

### Fix the network and check it (scenario `ttl-short-life`, fault `starts-at-3`)

```text
pc ── net1 ── r1 ── net12 ── r2 ── net23 ── r3 ── net3 ── server
10.7.1.10  10.7.1.1                             10.7.3.1   10.7.3.10
```

> All three routers get replies from the server, and the pc gets none. Every route is right, and every router forwards. One host starts its packets with a TTL that is too low.
>
> **Should work:** on the pc, `ping -c 1 10.7.3.10` gets a reply, and every host starts its packets with 64.
>
> 1. Ping the server from r3, then from r2, r1 and the pc. Write down the TTL of each reply:
>
>    ```sh
>    ping -c 1 10.7.3.10
>    ```
>
> 2. With which number did the replies start? Which host sent them?
>
> 3. This command shows the number that a host starts with. On the host that is wrong, change it:
>
>    ```text
>    sysctl net.ipv4.ip_default_ttl
>    sysctl -w net.ipv4.ip_default_ttl=N
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `pc-reaches-server` | pass |
| `server-starts-at-64` | pass |
| `pc-starts-at-64`, `r1-starts-at-64`, `r2-starts-at-64`, `r3-starts-at-64` | pass (they were right) |
| `server-start-changed` | not needed to pass; it only chooses a hint |

Hints. The first one is tried for the pc, r1, r2 and r3 in order, and HOST stands for the first that fits:

| Result | Hint |
|---|---|
| One of the others does not start at 64 | HOST started its packets with 64, and that was right. Put it back on HOST with `sysctl -w net.ipv4.ip_default_ttl=64`, and choose **Check** again. |
| `server-starts-at-64` passes, but `pc-reaches-server` fails | The server starts with 64 now. Something else changed on the way: choose **Reset network**, and change only this one setting. |
| `server-start-changed` passes | The server starts with another number than before, but not with 64. Every other host here starts with 64, so give the server the same. |
| Any other result, first or second wrong check | Ping the server from r3, then from r2 and r1. Each router on the way back takes one off. What is left when a reply for the pc gets to r1, and what does r1 do with it? |
| Any other result, later wrong checks | r3 is on the server's own network, so its reply has passed no router. The TTL that r3 sees is the number that the server starts with: 3. Three routers use that up before the pc. |

Done: "Lesson 7.2 done. The server starts with 64 now, and its replies get to the pc with 61."

Answer (shown after three wrong checks):

> r3 sees 3, r2 sees 2 and r1 sees 1. So the server starts with 3, and r1 has to drop a reply for the pc. On the server:
>
> ```sh
> sysctl -w net.ipv4.ip_default_ttl=64
> ```

Why this fix step is not the example: in the example the learner knows the start, and works out the TTL. Here the learner sees three TTLs, and works
out the start and the host.

### Decisions for 7.2

1. **The title.** The plan's "TTL counts the routers" gives away half of the answer.
2. **A server that starts too low.** The plan's fix step was "Predict the TTL of a reply". That is what the question does now, and it leaves nothing to
   mend. A start that is too low needs the same sum, and hosts with an old setting have had this fault for real.
3. **A computer that starts with 128.** It is a Linux host with that setting, and the text calls it a computer in the office. The guest has no Windows, and the
   page does not say that it has.

---

## 7.3 When a packet is too big

### The example network (scenario `mtu-narrow-link`, no fault)

```text
pc ──── net1 ──── r1 ══ net12, MTU 1400 ══ r2 ──── net3 ──── server
10.0.1.10     10.0.1.1                         10.0.3.1      10.0.3.10
```

Picture: yes. It shows which link is the narrow one.

Text before the choices:

> A link's **MTU** is the size of the biggest packet that it carries in one piece, in bytes. It is 1500 on most links, and here it is 1400
> between r1 and r2.
>
> The command sends a ping with 1400 bytes of data: `-s` sets the size. The option `-M do` says that nobody may split the packet.

The command, on the pc:

```sh
ping -c 1 -M do -s 1400 10.0.3.10
```

### Prediction

**Which line does ping print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `1408 bytes from 10.0.3.10: icmp_seq=1 ttl=62 …` | "1400 bytes fit in an MTU of 1400." |
| B (answer) | `From 10.0.1.1 icmp_seq=1 Frag needed and DF set (mtu = 1400)` | — |
| C | `ping: local error: message too long, mtu=1400` | "The pc knows how much every link on the way can carry, and does not send it." |

Feedback after the run:

- **A:** Not right. The 1400 bytes are only the data. With its headers the packet has 1428 bytes, and that is too much for the link between r1 and r2.
- **B:** Right. With its headers the packet has 1428 bytes. r1 may not split it, so it drops the packet, and tells the pc which size fits.
- **C:** Not right. The pc knows only the MTU of its own interface, 1500, and the packet fits that. r1 finds that the next link is too small, and tells the pc.
- **No guess:** Answer: B. With its headers the packet has 1428 bytes. r1 may not split it, so it drops the packet, and tells the pc which size fits.

### What happened

Output (verified):

```text
PING 10.0.3.10 (10.0.3.10) 1400(1428) bytes of data.
From 10.0.1.1 icmp_seq=1 Frag needed and DF set (mtu = 1400)

--- 10.0.3.10 ping statistics ---
1 packets transmitted, 0 received, +1 errors, 100% packet loss, time 0ms
```

> **The size counts the headers.** A *header* is the label at the front of a packet. The IP header has 20 bytes, and ping's own has 8. So the packet has 1400 + 28 = 1428 bytes, and
> ping shows both numbers in its first line. A line for a reply counts the data and ping's own header, and says 1408. For an MTU of 1400, the largest ping has 1372 bytes of data.
>
> **The message** comes from r1, the router in front of the narrow link:
>
> - *Frag needed*: the packet would have to be split. A piece of a packet is called a *fragment*.
> - *DF set*: the packet has the mark *don't fragment*. The option `-M do` set it.
> - *mtu = 1400*: the next link carries this much.
>
> **Without that mark, a packet can be split.** Then a host or a router cuts it into fragments that fit, and the host at the other end puts them together again.
> Here a ping with 3000 bytes leaves the pc as three packets:
>
> ```text
> IP 10.0.1.10 > 10.0.3.10: ICMP echo request, id 23, seq 1, length 1480
> IP 10.0.1.10 > 10.0.3.10: ip-proto-1
> IP 10.0.1.10 > 10.0.3.10: ip-proto-1
> ```
>
> Only the first one has ping's header. For the other two, tcpdump can say only that they belong to protocol 1, and that is ICMP.
>
> Splitting has a price: when one fragment is lost, all of the packet is lost. So most programs set the mark, and send smaller packets when a
> router tells them the size.
>
> **To give an interface another MTU:**
>
> ```text
> ip link set INTERFACE mtu NUMBER
> ```
>
> Both ends of a link need the same MTU. When a packet *arrives* at an interface with a smaller MTU, it is dropped, and nobody sends a
> message. The router's message comes only when it has to send the packet *out*.
>
> Watch for: on a real host, a second ping can print *message too long, mtu=1400*. For ten minutes, Linux remembers what the router said, and does not send a packet that is too big. In
> these labs it forgets at once, so that you always see the router's message.
>
> Watch for: use `-M do` for every such test. Without it, Linux still sets the mark on a packet that fits its own interface, and splits only a larger one. That can
> change from one ping to the next, when Linux remembers a size.
>
> Remember: a packet with its headers has to fit the MTU of every link on the way. If it may not be split, a router refuses it, and says which size fits.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, try the largest size that fits, and then one byte more:
>
>    ```sh
>    ping -c 1 -M do -s 1372 10.0.3.10
>    ping -c 1 -M do -s 1373 10.0.3.10
>    ```
>
> 2. The pc also sends a ping with 3000 bytes of data by itself, every four seconds, and without the mark. On r1, watch the next three packets. How many pings
>    do they belong to?
>
>    ```sh
>    tcpdump -n -c 3 icmp
>    ```
>
> 3. On r1, look at the interfaces. Which one has the MTU of 1400?
>
>    ```sh
>    ip link
>    ```

For the reviewer: in 1, the first ping gets `1380 bytes from 10.0.3.10`, and the second one r1's message. In 2, tcpdump prints the three lines above, and they are one request. In 3 it is `eth1`.

### Fix the network and check it (scenario `mtu-wrong-setting`, fault `r2-says-1000`)

```text
pc ── net1 ── r1 ── net12 ── r2 ── net23 ── r3 ── net3 ── server
10.7.1.10  10.7.1.1  .12.1    .12.2  .23.2    .23.3  10.7.3.1   10.7.3.10
```

> Every link here carries 1500 bytes. But a ping of that size does not get through, because somebody gave one interface a smaller MTU.
>
> **Should work:** on the pc, `ping -c 1 -M do -s 1472 10.7.3.10` gets a reply, and every interface has an MTU of 1500.
>
> 1. On the pc, send a packet of 1500 bytes. That is 1472 bytes of data, and 28 of headers:
>
>    ```sh
>    ping -c 1 -M do -s 1472 10.7.3.10
>    ```
>
> 2. Which router sent the message, and which MTU does it name? On that router, find the interface:
>
>    ```sh
>    ip link
>    ```
>
> 3. Give that interface the right MTU:
>
>    ```text
>    ip link set INTERFACE mtu NUMBER
>    ```
>
> Then choose **Check**.

The terminal starts on the pc, where ping prints `From 10.7.12.2 icmp_seq=1 Frag needed and DF set (mtu = 1000)`.

| Check | Must |
|---|---|
| `large-gets-through` | pass |
| `r2-link-is-1500` | pass |
| `pc-is-1500`, `r1-is-1500`, `r2-other-is-1500`, `r3-is-1500`, `server-is-1500` | pass (they were right) |
| `r2-link-is-1000` | not needed to pass; it only chooses a hint |

Hints. The first one is tried for the pc, r1, r2, r3 and the server in order, and HOST stands for the first that fits:

| Result | Hint |
|---|---|
| One of the other interfaces does not have 1500 | An MTU on HOST changed, and it was right. Choose **Reset network**, and change only the interface that the message is about. |
| `r2-link-is-1500` passes, but `large-gets-through` fails | r2's MTU is right now. Something else changed on the way: choose **Reset network**, and change only this one MTU. |
| `r2-link-is-1000` fails | r2's interface has another MTU than before, but not 1500. Every link here carries 1500 bytes, so every interface needs that number. |
| `r2-link-is-1000` passes, first or second wrong check | On the pc, run `ping -c 1 -M do -s 1472 10.7.3.10`. The address after `From` belongs to one of the routers in the picture. On that router, look for the MTU that the message names. |
| The same, later wrong checks | The message comes from 10.7.12.2, and that is r2. Its interface on net23, `eth1`, has an MTU of 1000. |

Done: "Lesson 7.3 done. Packets of 1500 bytes get through in one piece again."

Answer (shown after three wrong checks):

> r2 sent the message, and its interface to r3 has an MTU of 1000. On r2:
>
> ```sh
> ip link set eth1 mtu 1500
> ```

Why this fix step is not the example: in the example the link itself is narrow, and nothing is wrong. Here the link is fine, and one setting is wrong. The
example does not change an MTU.

### Decisions for 7.3

1. **1400 bytes for an MTU of 1400.** With a much larger ping, nobody would guess wrong. The headers are what beginners forget.
2. **Refused first, split afterwards.** The plan has both. The refusal is the one that programs meet, and 7.4 and the task build on it. The fragments come in the
   explanation and in Try it.
3. **A host forgets the size at once** (`net.ipv4.route.mtu_expires` is 0), and not after ten minutes. Otherwise the same command would print something else the second time, and a
   mended network would still look broken. The text says so.

---

## 7.4 A narrow link behind a firewall

### The example network (scenario `mtu-firewall`, no fault)

```text
pc ──── net1 ──── r1 ──── net12 ──── r2 ══ net3, MTU 1400 ══ server
10.0.1.10      firewall   10.0.12.1    10.0.12.2  10.0.3.1      10.0.3.10
```

Picture: yes. It shows that r1 stands between the pc and the router that sends the message.

Text before the choices:

> The server's link has an MTU of 1400. r1 has a **firewall**, a list of rules that say which packets may pass. It lets every ping through, and it drops each ICMP message
> that says *unreachable*. Such a rule is meant to hide the network.
>
> A small ping to the server gets a reply. The command sends a packet of 1428 bytes that nobody may split.

The command, on the pc:

```sh
ping -c 1 -M do -s 1400 10.0.3.10
```

### Prediction

**What does ping print between its first line and the statistics?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `From 10.0.12.2 icmp_seq=1 Frag needed and DF set (mtu = 1400)` | "The rule is about *unreachable*, and this message is about the size." |
| B | `1408 bytes from 10.0.3.10: icmp_seq=1 ttl=62 …` | "The firewall lets pings through, and the small one got a reply." |
| C (answer) | nothing | — |

Feedback after the run:

- **A:** Not right. r2 did send this message. But ICMP counts it as one kind of *unreachable*, so r1's firewall dropped it.
- **B:** Not right. The firewall let the ping through, but the packet is too big for the server's link. r2 dropped it, and r1 dropped the message about it.
- **C:** Right. r2 dropped the packet and sent a message. That message is one kind of *unreachable*, so r1's firewall dropped it.
- **No guess:** Answer: C. r2 dropped the packet and sent a message. That message is one kind of *unreachable*, so r1's firewall dropped it.

### What happened

Output (verified):

```text
PING 10.0.3.10 (10.0.3.10) 1400(1428) bytes of data.

--- 10.0.3.10 ping statistics ---
1 packets transmitted, 0 received, 100% packet loss, time 0ms
```

> Small packets arrive, large ones vanish, and nobody says why. tcpdump on r2 shows that the message was sent:
>
> ```text
> IP 10.0.1.10 > 10.0.3.10: ICMP echo request, id 20, seq 1, length 1408
> IP 10.0.12.2 > 10.0.1.10: ICMP 10.0.3.10 unreachable - need to frag (mtu 1400), length 556
> ```
>
> The second line is what ping calls *Frag needed*. Here you see the word *unreachable*, which the rule is about. Its length of 556 is that of the message, which carries
> the beginning of the lost packet.
>
> **Programs need this message.** Most of them mark their packets *don't fragment*. When a router says which size fits, the sender uses that size from then on.
> This is called **path MTU discovery**. Without the message, the sender goes on with packets that are too big. A web page then begins to load, and stops: the request is small, and
> the answer is large.
>
> **The rules of a firewall.** On Linux, this command shows them:
>
> ```sh
> nft list ruleset
> ```
>
> On r1 it prints this:
>
> ```text
> table ip strict {
> 	chain transit {
> 		type filter hook forward priority filter; policy accept;
> 		icmp type destination-unreachable drop
> 	}
> }
> ```
>
> The last line inside is the rule: drop every ICMP message of the type *destination unreachable*. The rest you can leave for chapter 10:
>
> | Word | What it is |
> |---|---|
> | table ip strict | A set of rules for IPv4, with the name *strict* |
> | chain transit | A list of rules inside it, with the name *transit* |
> | hook forward | The list is for packets that this router passes on |
> | policy accept | A packet that no rule names may pass |
>
> The words *type filter* and *priority filter* are there in most such lists.
>
> **To take a table away,** with all its rules, name it:
>
> ```text
> nft delete table ip NAME
> ```
>
> On a real firewall you would change only the one rule. Chapter 10 shows how.
>
> Watch for: the same rule also hides *Net Unreachable* and *Host Unreachable*. So silence can mean a firewall that drops the message.
>
> Remember: when small packets pass and large ones vanish, look for a narrow link, and for a firewall that drops the message about it.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. The pc also sends such a ping by itself, every three seconds. Watch two packets on r2, and then on r1. Which router does not pass the message on?
>
>    ```sh
>    tcpdump -n -c 2 icmp
>    ```
>
> 2. On r1, look at the rules:
>
>    ```sh
>    nft list ruleset
>    ```
>
> 3. On r1, take the table away:
>
>    ```sh
>    nft delete table ip strict
>    ```
>
>    Then ping from the pc again. What does it print now?
>
>    ```sh
>    ping -c 1 -M do -s 1400 10.0.3.10
>    ```

For the reviewer: in 1, r2 shows the request and its own message, and r1 shows two requests. After 3, ping prints `From 10.0.12.2 icmp_seq=1 Frag needed and DF set (mtu = 1400)`.

### Fix the network and check it (scenario `mtu-silent`, fault `r2-drops-unreachable`)

```text
pc ── net1 ── r1 ── net12 ── r2 ── net23 ── r3 ══ net3, MTU 1300 ══ server
10.7.1.10  10.7.1.1  .12.1    .12.2  .23.2    .23.3  10.7.3.1            10.7.3.10
```

> Small pings to the server get a reply. Large ones get none, and no message. The server's link is narrow, and that cannot be changed. The pc should hear about it, but one router drops the message.
>
> **Should work:** on the pc, `ping -c 1 -M do -s 1400 10.7.3.10` prints the message *Frag needed* from r3. Every MTU, and each rule that does no harm, stays as it is.
>
> 1. The pc sends the server a ping with 1400 bytes of data every three seconds. Watch two packets on r3. Does r3 send the message?
>
>    ```sh
>    tcpdump -n -c 2 icmp
>    ```
>
> 2. Do the same on r2, and then on r1. Each one shows the packets on the link towards the pc. Which router gets the message, and does not pass it on?
>
> 3. On that router, look at the rules, and take away the table that drops the message:
>
>    ```text
>    nft list ruleset
>    nft delete table ip NAME
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `pc-hears-too-big` | pass: ping prints r3's message with the MTU of 1300 |
| `r1-firewall-as-it-was` | pass: r1 still drops redirects |
| `narrow-link-as-it-was`, `server-link-as-it-was`, `pc-is-1500`, `r1-is-1500`, `r2-is-1500`, `r3-other-is-1500` | pass (they were right) |
| `r2-still-drops` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| `narrow-link-as-it-was` or `server-link-as-it-was` fails | The MTU of the server's link changed. This link cannot carry more than 1300 bytes, whatever its ends are set to. Choose **Reset network**, and mend only the router that drops the message. |
| `pc-is-1500`, `r1-is-1500`, `r2-is-1500` or `r3-other-is-1500` fails | An MTU on the way changed, and all of them were right. A smaller one on the pc would help only the pc, and no other host. Choose **Reset network**, and mend only the router that drops the message. |
| `r1-firewall-as-it-was` fails | r1's rule dropped only redirects, and that does no harm. Choose **Reset network**, and take away only the table that drops *destination unreachable*. |
| `r2-still-drops` fails | r2 does not drop the message any more. Something else changed on the way: choose **Reset network**, and take away only that one table. |
| `r2-still-drops` passes, first or second wrong check | Watch the link towards the pc with `tcpdump -n -c 2 icmp`, first on r3, then on r2 and r1. r3 sends a message to the pc. On which router do you not see it any more? |
| The same, later wrong checks | The message leaves r3, and it does not leave r2. On r2, run `nft list ruleset`. The name after `table ip` is the one to take away. |

Done: "Lesson 7.4 done. The pc hears that its packets are too big, and which size fits."

Answer (shown after three wrong checks):

> r3 sends the message, and r2 drops it. r1 has a firewall too, but that one drops only redirects. On r2:
>
> ```sh
> nft delete table ip core
> ```

Why this fix step is not the example: here two routers have a firewall, and only one of them is wrong. Its table has another name, so the example's command does not take it away.

### Decisions for 7.4

1. **The title.** The plan's "A path that drops large packets" says that the packet does not arrive. The new title says only what is on the way.
2. **A firewall before chapter 10.** The plan asks for a blocked ICMP message, and a firewall is what blocks it in practice. The lesson explains the word, one rule and two commands, and leaves
   the rest to chapter 10. The learner writes no rule.
3. **A second firewall that does no harm.** Without it, listing the rules on every router would show the fault at once. With it, the learner has to know which message matters.
4. **`nft delete table`, not `nft flush ruleset`.** It takes away only what the learner names, and the example's command cannot mend the network to fix.

---

## Chapter 7 task: Find the smallest MTU on a path

### The network (scenario `mtu-task`, fault `narrow-links`)

```text
pc ── net1 ── r1 ── net12 ── r2 ── net23 ── r3 ── net3 ── server
10.7.1.10  10.7.1.1  .12.1    .12.2  .23.2    .23.3  10.7.3.1   10.7.3.10
```

Picture: yes. It shows the way, and not the MTUs.

> The pc sends large packets to the server, and nobody may split them. Some links on the way are narrower than the pc's own.

The terminal starts on the pc. The task has two parts.

**Part 1: a size that fits**

> Find the largest packet that gets from the pc to the server in one piece. Then give the pc's interface that MTU, so that the pc never sends a larger one. Test from the pc, as if the routers belonged to somebody else.
>
> **Done when:** `eth0` on the pc has the smallest MTU of the way, and no other MTU has changed.
>
> Leave r1 as it is, although it is at the other end of the pc's link. Everything that comes from the server has already passed the narrowest link, so it is small
> enough for the pc.
>
> Where to look: the largest ping for an MTU is in 7.3, and so is the command that sets one. A router names only the MTU of its own next link, so ask again after each answer.

| Check | Must |
|---|---|
| `pc-sends-what-fits` | pass: the pc's MTU is 1316 |
| `largest-gets-through` | pass |
| `r1-links-as-they-were`, `r2-links-as-they-were`, `r3-links-as-they-were`, `server-link-as-it-was` | pass (the links stay narrow) |
| `pc-is-1500`, `pc-is-1420`, `pc-is-1360`, `pc-is-1288`, `pc-not-too-large` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| One of the links changed | An MTU on a router or on the server changed. This task changes only the pc. Choose **Reset network**, and set only the MTU of the pc's `eth0`. |
| `pc-sends-what-fits` passes, but `largest-gets-through` fails | The pc's MTU is right now. Something else changed: choose **Reset network**, and change only the pc's MTU. |
| `pc-is-1500` passes | The pc's `eth0` still has an MTU of 1500. Ping the server with a packet of that size, `ping -c 1 -M do -s 1472 10.7.3.10`. Which MTU does the message name? |
| `pc-is-1420` or `pc-is-1360` passes | An MTU of 1420 (or: 1360) fits the link that the message was about, but a later one is narrower. Take 28 off for the headers, and ping with that size. Which router answers now? |
| `pc-is-1288` passes | 1288 is only the number of data bytes. The MTU counts the headers too, and they have 28 bytes. How big is the whole packet? |
| `pc-not-too-large` fails | The pc's MTU is still larger than that of the narrowest link. Choose **Reset network**, and ping with 1472 bytes of data. Take the MTU that the message names, less 28 for the headers, and ping again, until the server replies. |
| Any other result | The pc's MTU is smaller than it has to be, so the pc itself refuses larger pings. Choose **Reset network**, and ping again, beginning with 1472 bytes of data. The last MTU that a router's message names is the one that you need. |

Passed: "Right. Part 1 is done. The narrowest link has an MTU of 1316, and the pc sends nothing larger now."

Answer (shown after three wrong checks):

> Three routers name an MTU, one after the other: 1420, 1360 and 1316. With 1288 bytes of data, which makes 1316, the server replies. On the pc:
>
> ```sh
> ip link set eth0 mtu 1316
> ```

**Part 2: find an option in the manual**

> traceroute can do this search by itself. One of its options shows, in a single run, where on the way a smaller size begins.
>
> **Which option?** Type it as the manual writes it.
>
> The answer is in the manual page for traceroute. Look through the options:
>
> ```sh
> man traceroute
> ```

The learner types the option. The page takes `--mtu`, also in capitals, in quotation marks, with the long dash that some phones make of two short ones, and in a whole command.

| Typed | Reply |
|---|---|
| `--mtu` with other words around it | Almost. The right option is in there. Type it alone. |
| `mtu` or `-mtu` | Almost. The manual writes it with two dashes in front. |
| `-F`, `-f`, `--dont-fragment` | Not this one. -F only forbids splitting, and -f sets the first line. Look for the option that finds the size. |
| `packet_len` or a number | Not this one. That sets the size of the probes. Look for the option that finds the size. |
| `-m`, `-M`, `--max-hops` | Not this one. -m sets how many routers traceroute tries at most, and -M chooses the kind of probe. Look for the option that finds the size. |
| `tracepath` | Not this one. That is another program that finds the size too. Here it is an option of traceroute. |
| Anything else | Not this one. In the manual, look for an option that finds something out along the path. |

Right: "**Right: --mtu.** When part 1 is done, choose **Reset network**, so that the pc has its 1500 again. Then run this on the pc:", with
`traceroute --mtu -n -q 1 -w 1 10.7.3.10` in a block. "A number after *F=* is the largest packet that gets as far as this line. It stands there each time that it gets smaller."

Answer (shown after three wrong tries): "The option is `--mtu`."

Done: "Chapter 7 done. You found the narrowest link from the outside, and the option that finds it for you."

### Decisions for the task

1. **Three narrow links.** With one, the first message would be the whole answer, as in 7.3. Here each router names only its own next link, so the learner has to go on until the server replies.
2. **The MTUs have no pattern.** 1420, 1360 and 1316 do not let anybody guess the next one.
3. **The pc's MTU is the thing to check.** It shows that the learner found the number, and people do this in practice, for example for a VPN. The page could take a typed number, but the smallest MTU
   is worth something only when the pc uses it.
4. **The learner could read the MTUs on the routers.** The tabs are there, as in every lesson. The page asks for a test from the pc, and the number is the same either way.
5. **Only the pc's end of its link changes.** 7.3 says that both ends need the same MTU, so the page says why this works here: nothing larger comes from the server.
6. **Part 2 does not say MTU.** The option's name is that word, so the question speaks of a size.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `tcpdump -n -c 2 icmp` | Prints a line for each of two ICMP packets: pings, or the messages of routers. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |
| `ip route add NETWORK via ADDRESS` | Adds a route. | `man ip-route` | [ip-route(8)](https://manpages.debian.org/bookworm/iproute2/ip-route.8.en.html) |
| `ping -t 3 ADDRESS` | Sends the request with a TTL of 3. | `man ping` | [ping(8)](https://manpages.debian.org/bookworm/iputils-ping/ping.8.en.html) |
| `ping -M do -s 1400 ADDRESS` | Sends 1400 bytes of data, and nobody may split the packet. | `man ping` | the same page |
| `sysctl -w NAME=VALUE` | Changes a setting of the kernel until the host restarts. | `man sysctl` | [sysctl(8)](https://manpages.debian.org/bookworm/procps/sysctl.8.en.html) |
| `ip link set INTERFACE mtu NUMBER` | Sets the biggest packet that the interface sends in one piece. | `man ip-link` | [ip-link(8)](https://manpages.debian.org/bookworm/iproute2/ip-link.8.en.html) |
| `nft list ruleset` | Shows all rules of the firewall on this host. | `man nft` | [nft(8)](https://manpages.debian.org/bookworm/nftables/nft.8.en.html) |
| `nft delete table ip NAME` | Takes a table away, with all its rules. | `man nft` | the same page |

The course has these pages already. In 7.3 and 7.4 the panel does not say which line the example prints. In the task it does not name the option.

---

## The pages

`site/lessons/7-1/` to `7-4/` and `7-task/`, with `site/chapters/icmp-mtu/`. They follow the text above. Commands with spaces stand
in blocks, as the shared guide asks, so some sentences say "look at the rules" where a hint here names the command. Every network of the
chapter is built in the page; the saved machine starts with chapter 1's.

`tests/chapter7-browser.cjs` does each lesson from the guess to the done mark in Chromium, with the real hosts. On each network to fix it first runs commands of the example, and the first Check still fails. It runs each example again after Try it, types right and wrong options in the
task, and checks that the page shows neither the sizes nor the option before the learner has found them.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), built with
`spike/v86/guest/build-min.sh` and with the scenarios compiled by `course-and-lab-shared/platform/scenario`. This runs every
command below and compares the result:

```sh
node bench/first-network.mjs --steps ./icmp-mtu-steps.mjs
```

Each of its 161 steps says what it expects, and each gave it. Each section had a guest of its own. The outputs quoted in the lessons come from these runs or an earlier
one of the same commands in the same guest. The page leaves out the times at the front of tcpdump's lines. Times change from run to run.

**The example is not the answer (issue #20).** For 7.1 to 7.4, the steps file runs the example's command and the Try it commands on
every host of the network to fix, and then the checks. The result was the same as before each time.

- **7.1** r2 answers for 10.0.3.99 after three seconds with `Destination Host Unreachable`, and for 10.0.9.10 with `Destination Net Unreachable`. tcpdump on r1
  shows both packets. Other messages: `Time to live exceeded` with `-t 1`; the port message at the end
  of traceroute. In the network to fix, ping prints nothing, and the server's tcpdump shows the request, the reply and r2's message. Accepted: a route for the whole
  network; a default route through r1. Refused: a route for the pc alone; a default route through r3. In a network with four routers on one link (`routes-three-ways`), ping prints
  `Redirect Host`, and the reply comes too.
- **7.2** The server's reply has 61, and the office computer's 126. With `-t 3`, r3 drops the request. In the network to fix, r3, r2 and r1 see 3, 2 and 1, the pc
  gets nothing, and r1 tells the server `time exceeded`. Accepted: 64 on the server. Refused: 128 or 2 on the server; another number on the pc or on a router.
- **7.3** 1400 bytes are refused by r1, 1372 get a reply, and 1373 are refused. Without `-M do`, a ping of 1400 bytes is refused in the same words. With Linux's own ten minutes, a second ping prints `message too long, mtu=1400`. When only the receiving interface has a smaller MTU, a packet is lost without a message. A ping of 3000 bytes leaves the pc as
  three packets. In the network to fix, r2 names 1000. Accepted: 1500. Refused: 1400 or 9000 on r2; 1500 there with a smaller MTU on r1.
- **7.4** ping prints nothing, and tcpdump on r2 shows its message. Without r1's table, ping prints it. In the network to fix, the message is on r3's link towards the pc, and not on r2's
  or r1's. Accepted: r2's table taken away. Refused: r1's table taken away; a smaller MTU on the pc; the server's link set to 1500; another MTU on r1, r2 or r3.
- **Task** The messages name 1420, 1360 and 1316, 1288 bytes get a reply, and 1289 are refused. `traceroute --mtu` prints the four sizes. Accepted: 1316. Refused: 1500, 1420, 1360, 1344,
  1288, 1000, and 1316 with another MTU on r1.

**In the guest.** No package, program or kernel module is new; `nft` was there. The nine networks are in `scenarios/`.

**The manual pages.** Read in the course's own set: traceroute(1) has `--mtu`, "Discover MTU along the path being traced", and says what `F=` means.

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The TTL that other systems start with is common knowledge, not a measurement: the guest runs only Linux.
- The links to manpages.debian.org: this session's network does not allow that host.
- Nothing was run on a real phone. No learner has tried the text.
