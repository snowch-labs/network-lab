# Chapter 29: Anycast and load balancing

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 11](ipv6.md). The networks are scenarios in the shared format, in `scenarios/svc-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** `ip addr`, `ip addr add` and the interface `lo` (1.1, 1.3), ping (1.2), `ip addr del` and reading a manual page (2.1), ARP and two hosts with one address (2.3, 2.5), prefixes (3.1, 3.2), `ip route` and its parts (5.1), a route back (5.5), the longest prefix (6.1), `cat FILE`, `sed -i s/OLD/NEW/ FILE` and `pkill PROGRAM` (8.2), `echo LINE > FILE` (8.3), `curl`, *Hello* pages, and the status of a response (16.1), layers (16.2), the reverse proxy, `nginx` and its list of requests (16.5), *Failed to connect* (16.7). From chapter 17: BIRD, `pgrep -a bird` and `bird`, `birdc configure` and *syntax error*. From chapter 18: AS number, session, `birdc show protocols`, *Established*, to announce, `import` and `export`. From chapter 19: a file for each neighbour, `birdc show route for ADDRESS all`, the AS path, and that the shorter path wins (19.2). From chapter 27: rack, leaf, several equally good ways and `nexthop` in `ip route`, and that the two addresses in a packet choose the way (27.2).

Chapters 20 to 26 and 28 are not needed. Where a lesson takes up an idea of chapter 20 or 21, it says in a sentence what it needs.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 29.1 Twelve visitors and three servers | Yes, 3 choices | An address belongs to one host, so one server gets everything, or the servers take turns | One server does not have the shared address, so it announces nothing and has no visitors |
| 29.2 One address in two cities | Yes, 3 choices | All the servers of one address always share the visitors, or a network can be in one place only | The server in Rome announces half of the network, and gets the visitors of Oslo too |
| 29.3 One page is off | Yes, 3 choices | The network notices that a program has stopped, or one dead server takes the whole address down | The watch on a server asks a question that a dead web server passes |
| Chapter 29 task | No (checked task) | — | A new server that is not set up, one without its page, and one with the wrong prefix |

Commands this chapter teaches, in order: `curl -K FILE` (29.1), `curl -s -f` (29.3).
New words: **anycast**, **load balancer** for packets, and *shared address* (29.1), **health check** and *watch* (29.3). An address that a server has on `lo` and announces with BIRD (29.1). No new messages. The option of the task's manual question is `-m`, or `--max-time`, of curl.

Each lesson's idea in one sentence:

- **29.1** Several servers can have one address when each of them announces it, and the router shares the visitors out between them.
- **29.2** As long as no owner prefers another way, each router takes the shortest one, so visitors get the server that is the fewest networks away.
- **29.3** An announcement says only that a server is there, so something on the server has to ask whether its program works.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

---

## 29.1 Twelve visitors and three servers

### The example network (scenario `svc-three-servers`, no fault)

```text
visitors ───── leaf1 ─────┬── web1  10.0.1.11
10.0.9.11 to   AS 65001   ├── web2  10.0.1.12
10.0.9.22                 └── web3  10.0.1.13
                 each also has 10.0.50.1
```

Picture: yes. It has the address of each server in the rack, and the one that all three have.

Text before the choices:

> Three web servers stand in one rack, behind leaf1. Each has an address of its own. All three also have the address 10.0.50.1, and each of them announces it to leaf1 with BGP. leaf1 uses all equally good ways, as in 27.2.
>
> The host visitors stands for twelve computers, with the addresses 10.0.9.11 to 10.0.9.22. The file `/etc/visitors` tells curl what to do: each of the twelve asks for the page at 10.0.50.1, one after the other. With `-K`, curl takes its orders from a file. Each server puts its own name on its page.

The command, on visitors:

```sh
curl -K /etc/visitors
```

### Prediction

**Which servers send the twelve pages?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | One server sends all twelve | "An address belongs to one host. The first one that answers gets everything, as in 2.5." |
| B | The three take turns: web1, web2, web3, web1, and so on | "The work is shared as the proxy in 16.5 shares it." |
| C (answer) | More than one of them, in no regular order | — |

Feedback after the run:

- **A:** Not right. leaf1 has a way to this address through each server, and all the ways are equally good. For each visitor it picks one of them, by the two addresses in the packet.
- **B:** Not right. leaf1 does not count the visitors. It picks a server for each of them by the two addresses in the packet, and that gives no regular order.
- **C:** Right. leaf1 has an equally good way through each server. For each visitor it picks one of them, by the two addresses in the packet.
- **No guess:** Answer: C. leaf1 has an equally good way through each server. For each visitor it picks one of them, by the two addresses in the packet.

### What happened

Output (verified; which server a visitor gets can change with another machine):

```text
Hello, 10.0.9.11. This is web2.
Hello, 10.0.9.12. This is web3.
Hello, 10.0.9.13. This is web3.
Hello, 10.0.9.14. This is web1.
Hello, 10.0.9.15. This is web1.
Hello, 10.0.9.16. This is web1.
Hello, 10.0.9.17. This is web2.
Hello, 10.0.9.18. This is web2.
Hello, 10.0.9.19. This is web2.
Hello, 10.0.9.20. This is web3.
Hello, 10.0.9.21. This is web3.
Hello, 10.0.9.22. This is web2.
```

> Your output can have other servers on the same lines. With only twelve visitors, the shares can be very unequal. With many thousands, each server gets about a third.
>
> **To leaf1, three servers with one address look like three ways to one host.** On leaf1:
>
> ```sh
> ip route
> ```
>
> ```text
> 10.0.50.1 proto bird metric 32
> 	nexthop via 10.0.1.11 dev eth0 weight 1
> 	nexthop via 10.0.1.12 dev eth0 weight 1
> 	nexthop via 10.0.1.13 dev eth0 weight 1
> ```
>
> The page leaves out the lines for leaf1's own networks. For a single address, Linux leaves out the /32. This is the list of 27.2, with a server at the end of each way in place of a spine. The receiver is always 10.0.50.1, so here the address of the visitor decides. The same visitor gets the same server again, as long as the list stays as it is.
>
> An address that several hosts have, and that each of them announces, is called an **anycast** address. A packet to it gets to one of them.
>
> **Why is this not the fault of 2.5?** There, two hosts on one link had the same address, and both answered when ARP asked for it. Here nobody asks for 10.0.50.1 with ARP. leaf1 has a route for it, and sends the packet to 10.0.1.11, 10.0.1.12 or 10.0.1.13, which are three different addresses.
>
> **Where the shared address is.** It belongs to the server itself, and to none of its links. So it stands on `lo`, beside 127.0.0.1. On web1:
>
> ```sh
> ip addr show dev lo
> ```
>
> ```text
> 1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000
>     link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00
>     inet 127.0.0.1/8 scope host lo
>        valid_lft forever preferred_lft forever
>     inet 10.0.50.1/32 scope global lo
>        valid_lft forever preferred_lft forever
>     inet6 ::1/128 scope host
>        valid_lft forever preferred_lft forever
> ```
>
> With `/32`, all 32 bits are fixed, so this network has one address only.
>
> **The server speaks BGP itself.** BIRD runs on it, as on a router. It announces the address that it finds on `lo`, and leaves out 127.0.0.1, which never leaves a host. On web1:
>
> ```sh
> cat /etc/bird/leaf1.conf
> ```
>
> ```text
> local as 65050;
> neighbor 10.0.1.1 as 65001;
> ipv4 { import none; export all; };
> ```
>
> The three servers share one AS number. They take no routes, because they send everything to leaf1, their gateway.
>
> **Two kinds of load balancer.** What shares the work out between servers is called a **load balancer**. The proxy in 16.5 was one for layer 7: it took each connection, read the request, and made a connection of its own to a server. leaf1 reads only the addresses, which are layer 3. It passes the packets on as they are, and knows nothing about pages. So it is fast, and the server sees the address of the visitor.
>
> Watch for: each server also needs an address of its own. BGP uses it for the session, and you need it to reach this one server.
>
> Remember: several servers can have one address when each of them announces it, and the router shares the visitors out between them.

> **What do the lines in /etc/visitors mean?** (closed on the page)
>
> | Words | Meaning |
> |---|---|
> | `interface` | The address of the visitor who asks. curl sends from this address. |
> | `url` | What this visitor asks for. |
> | `next` | Here the lines for the next visitor begin. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On visitors, let the twelve ask again. Does anyone get another server?
>
>    ```sh
>    curl -K /etc/visitors
>    ```
>
> 2. On web1, look at the list of its requests. Whose addresses are in it?
>
>    ```sh
>    cat /var/log/nginx/access.log
>    ```
>
> 3. On web3, stop BIRD. Count to three, and let the visitors ask again. Who serves those of web3 now?
>
>    ```sh
>    pkill bird
>    ```
>
>    ```sh
>    curl -K /etc/visitors
>    ```
>
> 4. On web3, start BIRD again:
>
>    ```sh
>    bird
>    ```

For the reviewer: in 1 every line is as before. In 2 there are the visitors' own addresses, and not that of leaf1. In 3 web1 and web2 share all twelve; some visitors who had web2 can have web1 now.

### Fix the network and check it (scenario `svc-idle-server`, fault `no-address`)

```text
visitors ───── leaf1 ─────┬── web1  10.7.1.11
10.7.9.11 to   AS 65010   ├── web2  10.7.1.12
10.7.9.22                 └── web3  10.7.1.13
                 shared address: 10.7.50.1/32
```

> web3 is new in this rack. Its web server runs, and so does BIRD. But not one visitor has come to web3 yet.
>
> **Should work:** leaf1 has a way to 10.7.50.1 through each of the three servers.
>
> 1. On leaf1, look at the sessions. Then see which servers announce the shared address:
>
>    ```sh
>    birdc show protocols
>    ```
>
>    ```sh
>    birdc show route for 10.7.50.1
>    ```
>
> 2. BIRD on a server announces what it finds on `lo`. Compare web3 with another server:
>
>    ```sh
>    ip addr show dev lo
>    ```
>
> 3. Mend web3:
>
>    ```text
>    ip addr add ADDRESS/PREFIX dev INTERFACE
>    ```
>
> Then choose **Check**.

The terminal starts on leaf1.

| Check | Must |
|---|---|
| `leaf1-has-three-ways`, `web3-has-the-address` | pass |
| `every-visitor-gets-a-page`, `web1-has-the-address`, `web2-has-the-address`, `web3-eth0-is-as-planned`, `nobody-typed-a-route-on-leaf1`, `leaf1-has-no-service-address`, `visitors-have-no-service-address`, `web1-page-runs`, `web2-page-runs`, `web3-page-runs` | pass (they were right) |
| `web3-has-another-prefix`, `web3-has-another-address`, and `-runs-bird` for leaf1 and the three servers | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| any of the four `-runs-bird` fails | BIRD does not run on every host any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. Otherwise count to ten, and choose **Check** again. |
| `nobody-typed-a-route-on-leaf1` fails | leaf1 has a route that somebody typed. It would stay when web3 is gone. Choose **Reset network**, and let web3 announce the address itself. |
| `leaf1-has-no-service-address` or `visitors-have-no-service-address` fails | The shared address is on leaf1 or on visitors now. It belongs only to the servers. Choose **Reset network**, and look at the name before the line where you type. |
| `web1-has-the-address`, `web2-has-the-address` or one of the three `-page-runs` fails | An address or a web server has changed that was right. Choose **Reset network**, and change only web3. |
| `web3-eth0-is-as-planned` fails | eth0 of web3 does not have just its own address any more. The shared one belongs on `lo`, because BIRD looks only there. If it is on eth0, take it away there. If that does not help, choose **Reset network**. |
| `web3-has-another-address` passes | web3 has an address on `lo` that is not in the plan. It needs no new one: all three servers have the same, 10.7.50.1. Take the other one away with *ip addr del*. |
| `web3-has-another-prefix` passes | web3 has the shared address with another number after the slash. In the plan it has /32, and the longest prefix wins. Take the other one away with *ip addr del*. If web3 does not have the one with /32 yet, add it. |
| `web3-has-the-address` passes | web3 has the shared address now, and BIRD needs a moment to announce it. Choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | All three servers have a session with leaf1, and only two of them announce something. What do web1 and web2 have on `lo` that web3 does not have? |
| Any other result, later wrong checks | web3 does not have the shared address. All three servers need the same one, 10.7.50.1/32, on `lo`. |

Done: "Lesson 29.1 done. web3 announces the shared address, so leaf1 can send visitors to it."

Answer (shown after three wrong checks):

> web3 does not have the shared address, so it has nothing to announce. On web3:
>
> ```sh
> ip addr add 10.7.50.1/32 dev lo
> ```

Why this fix step is not the example: in the example all three servers have the address, and none of its commands adds one.

### Decisions for 29.1

1. **The title.** The plan had "One address on several servers". The new one says who asks and who answers, and not how the work is shared.
2. **One rack, and no spine.** The servers of a real service stand in several racks, and then the spines share the visitors out in the same way. For this lesson the rack is enough, and four BIRDs in place of seven start faster. The picture is one leaf of chapter 27, with its addresses.
3. **One host stands for the visitors,** as in 27.2 one host stood for eight servers. Twelve addresses in one command show at a glance how they are shared. `curl -K` does it without a program of the lab's own.
4. **The question asks for no server by name.** Who gets which server depends on the machine that the site has.
5. **B is the lesson of 16.5 taken one step too far,** and A that of 2.5. The answer takes up both.
6. **The fault is a missing address,** because this is the new thing: a server announces what it has on `lo`. All sessions are *Established*, so the learner has to look one step further than in chapter 18.
7. **Ports are left out.** Some load balancers choose by the ports as well. 27.2 says so in a sentence, and the setting for it stays for the last project of the final part.

---

## 29.2 One address in two cities

### The example network (scenario `svc-two-cities`, no fault)

```text
visitors ──── r1 ──────────────── r2 ──── pc
10.0.9.11     Oslo, AS 65001      Rome, AS 65002   10.0.8.10
to .22         │                   │
              web1                web2
              10.0.50.1           10.0.50.1
```

Picture: yes. It has the city of each router, and the shared address at both servers.

Text before the choices:

> A service has a server in Oslo and one in Rome. Both have the address 10.0.50.1, and each announces it to the router of its city. The two routers have a BGP session, and pass on to each other all that they know. Like leaf1 in 29.1, they may use several ways at once.
>
> The twelve visitors of this lesson are in Oslo. Each page says which server it comes from, and where that server is.

The command, on visitors:

```sh
curl -K /etc/visitors
```

### Prediction

**What do the twelve visitors in Oslo get?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | Pages from both cities | "Two servers with one address share the visitors, as in 29.1." |
| B (answer) | Pages from Oslo only | — |
| C | No pages, only errors | "A network can be in one place only, so the routers do not know where to send the packets." |

Feedback after the run:

- **A:** Not right. leaf1 in 29.1 shared the visitors out because its ways were equally good. Here they are not: for r1, the AS path to web1 has one number, and the one to web2 has two. The shorter path wins.
- **B:** Right. r1 knows a way to each server. The AS path to web1 has one number, and the one to web2 has two. The shorter path wins, so r1 does not share the visitors out.
- **C:** Not right. A router does not mind that the same network is announced in two places. It knows two ways, and takes the better one: the AS path to web1 has one number, and the one to web2 has two.
- **No guess:** Answer: B. r1 knows a way to each server. The AS path to web1 has one number, and the one to web2 has two. The shorter path wins, so r1 does not share the visitors out.

### What happened

Output (verified):

```text
Hello, 10.0.9.11. This is web1, in Oslo.
Hello, 10.0.9.12. This is web1, in Oslo.
Hello, 10.0.9.13. This is web1, in Oslo.
Hello, 10.0.9.14. This is web1, in Oslo.
Hello, 10.0.9.15. This is web1, in Oslo.
Hello, 10.0.9.16. This is web1, in Oslo.
Hello, 10.0.9.17. This is web1, in Oslo.
Hello, 10.0.9.18. This is web1, in Oslo.
Hello, 10.0.9.19. This is web1, in Oslo.
Hello, 10.0.9.20. This is web1, in Oslo.
Hello, 10.0.9.21. This is web1, in Oslo.
Hello, 10.0.9.22. This is web1, in Oslo.
```

> r1 knows both servers. Ask it:
>
> ```sh
> birdc show route for 10.0.50.1 all
> ```
>
> ```text
> BIRD 2.0.12 ready.
> Table master4:
> 10.0.50.0/24         unicast [web1 09:33:26.058] * (100) [AS65050i]
> 	via 10.0.1.11 on eth0
> 	Type: BGP univ
> 	BGP.origin: IGP
> 	BGP.as_path: 65050
> 	BGP.next_hop: 10.0.1.11
> 	BGP.local_pref: 100
>                      unicast [r2 09:33:25.777] (100) [AS65050i]
> 	via 10.0.12.2 on eth1
> 	Type: BGP univ
> 	BGP.origin: IGP
> 	BGP.as_path: 65002 65050
> 	BGP.next_hop: 10.0.12.2
> 	BGP.local_pref: 100
> ```
>
> 65050 is the AS number of the service, in both cities. A router shares packets out only between ways that are equally good. In 29.1, all three paths had one number. Here the way to Rome has one more, so r1 does not use it. r2 decides in the same way, and takes web2. So each visitor gets the server that is nearest, and nobody had to set up which visitor belongs to which city.
>
> **Near means few networks, and not few kilometres.** BGP counts the numbers in the path (19.2). On the internet, a visitor in Milan can get the server in Paris, although there is one in Rome. An owner can also prefer a longer way, with the local preference (19.3).
>
> **Where you use this every day.** The root servers of the domain name system (8.4) have only thirteen names, with one IPv4 address for each. Behind them stand far more than a thousand machines, all over the world. Large public name servers and many networks that deliver web pages work like this too. The way is often short, so the answer often comes fast.
>
> **The other city is also a reserve.** When web1 stops announcing, r1 still has the way to Rome, and takes it. Try it below.
>
> **Why /24 this time?** In 29.1, the shared address had /32, and only leaf1 had to know. Between different owners, most networks take nothing smaller than a /24. So the service has a whole network for its one address. Both servers have 10.0.50.1/24 on `lo`, and BIRD announces the network 10.0.50.0/24.
>
> Watch for: the visitor does not choose the server, and cannot see from the address which one it is. When somebody reports a fault, find out first which server answered.
>
> Remember: when no owner prefers another way, each router takes the shortest one, so a visitor gets the server that is the fewest networks away.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. The pc is in Rome. Ask from there:
>
>    ```sh
>    curl http://10.0.50.1
>    ```
>
> 2. On web1, stop BIRD. Count to three, and let the visitors in Oslo ask again:
>
>    ```sh
>    pkill bird
>    ```
>
>    ```sh
>    curl -K /etc/visitors
>    ```
>
> 3. On web1, start BIRD again. Count to ten, and let them ask once more:
>
>    ```sh
>    bird
>    ```
>
>    ```sh
>    curl -K /etc/visitors
>    ```

For the reviewer: in 1 the page is from web2, in Rome. In 2 all twelve pages are from Rome. In 3 they are from Oslo again.

### Fix the network and check it (scenario `svc-far-city`, fault `other-prefix`)

```text
visitors ──── r1 ──────────────── r2 ──── pc
10.7.9.11     Oslo, AS 65010      Rome, AS 65020   10.7.8.10
to .22         │                   │
              web1                web2
              10.7.1.11           10.7.2.12
              shared address: 10.7.50.1/24
```

> In this service, the visitors in Oslo should get web1. But since yesterday, all of them get their pages from Rome. The routers and all sessions work, and nobody has changed anything in Oslo.
>
> **Should work:** the visitors in Oslo get web1, and the pc in Rome gets web2. Both servers have the shared address of the plan, so that each city is the reserve of the other.
>
> 1. On visitors, see who answers:
>
>    ```sh
>    curl -K /etc/visitors
>    ```
>
> 2. On r1, look at the routes. More than one of them fits 10.7.50.1:
>
>    ```sh
>    ip route
>    ```
>
> 3. Find the server that announces something else than the plan says:
>
>    ```sh
>    ip addr show dev lo
>    ```
>
> 4. Take the wrong address away, and give the server the right one:
>
>    ```text
>    ip addr del ADDRESS/PREFIX dev lo
>    ip addr add ADDRESS/PREFIX dev lo
>    ```
>
> Then choose **Check**.

The terminal starts on visitors.

| Check | Must |
|---|---|
| `oslo-answers-oslo`, `r1-still-knows-the-way-to-rome`, `web2-has-the-planned-address` | pass |
| `rome-answers-rome`, `web1-has-the-planned-address`, `nobody-typed-a-route-on-r1`, `nobody-typed-a-route-on-r2`, `r1-has-no-service-address`, `r2-has-no-service-address`, `visitors-have-no-service-address`, `web1-page-runs`, `web2-page-runs` | pass (they were right) |
| `web2-has-the-half`, `web2-has-the-whole`, and `-runs-bird` for r1, r2, web1 and web2 | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| any of the four `-runs-bird` fails | BIRD does not run on every host any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. Otherwise count to ten, and choose **Check** again. |
| `nobody-typed-a-route-on-r1` or `nobody-typed-a-route-on-r2` fails | A router has a route that somebody typed. It would stay when a server is gone. Choose **Reset network**, and change only an address on a server. |
| `r1-has-no-service-address`, `r2-has-no-service-address` or `visitors-have-no-service-address` fails | The shared address is on a router or on visitors now. It belongs only to the servers. Choose **Reset network**, and look at the name before the line where you type. |
| `web1-has-the-planned-address` or one of the two `-page-runs` fails | Something has changed that was right: the address of web1, or a web server. Choose **Reset network**, and change only the address that is not in the plan. |
| `web2-has-the-half` and `web2-has-the-whole` pass | web2 has the address of the plan now. But it also has the one with /25, and still announces it. Take that one away with *ip addr del*. |
| `web2-has-the-planned-address` passes | web2 is right now. The routers need a moment. Count to three, and choose **Check** again. If that does not help, choose **Reset network**. |
| `web2-has-the-whole` passes | web2 has the address of the plan on `lo`, and one more that is not in the plan, on `lo` or on eth0. Take that one away. |
| `web2-has-the-half` fails | The address with /25 is gone from web2. Now web2 needs the one of the plan, 10.7.50.1/24, on `lo`, and no other one. |
| Any other result, first or second wrong check | On r1, one route for the service leads to web1, and another one to r2. Compare the numbers after the slash. Linux takes the route with the longest prefix that fits, before anybody compares paths. Who announces this one? |
| Any other result, later wrong checks | r2 has the route for 10.7.50.0/25 from web2. On web2, the shared address has /25, which is half of the network. In the plan it has /24. |

Done: "Lesson 29.2 done. Both cities announce the same network, and each visitor gets the nearest server."

Answer (shown after three wrong checks):

> web2 has the shared address with /25, so it announces half of the network, and the longest prefix wins. On web2:
>
> ```sh
> ip addr del 10.7.50.1/25 dev lo
> ip addr add 10.7.50.1/24 dev lo
> ```

Why this fix step is not the example: in the example both servers have the same prefix, and its commands change no address.

### Decisions for 29.2

1. **The title.** The plan had "The nearest one answers", which is the answer.
2. **Two cities, and not two racks.** Anycast is best known from services that are all over the world. A fabric does the same: a visitor in the rack of a server gets this one, because the others are a spine and a leaf further away.
3. **The routers may use several ways,** and the text says so. Without it, a learner would guess B because BGP takes one way, and not because the ways are of different length.
4. **The fault is a smaller network.** It is the fault that costs a service with several cities most: one server draws the visitors of the whole world. 20.3 has it as an attack, and here it is a slip of the owner. The lesson needs only the longest prefix of 6.1.
5. **Oslo's address alone is not enough.** A learner can take the address away from web2. Then Oslo is right again, but Rome has no server. "Should work" names both cities.
6. **Two servers with /25** would also send everybody to the nearest one. It is refused, because the plan says /24 and the text says why.

---

## 29.3 One page is off

### The example network (scenario `svc-page-off`, fault `page-off`)

```text
visitors ───── leaf1 ─────┬── web1  10.0.1.11
10.0.9.11 to   AS 65001   └── web2  10.0.1.12
10.0.9.22        each also has 10.0.50.1
```

Picture: yes. It is that of 29.1 with two servers.

Text before the choices:

> Two servers share the address 10.0.50.1, and leaf1 shares the visitors out between them, as in 29.1.
>
> A minute ago, nginx on web2 stopped. nginx is the web server, the program that sends the page. The host web2 itself is well, and BIRD still runs there. The twelve visitors ask for the page.

The command, on visitors:

```sh
curl -K /etc/visitors
```

### Prediction

**What do the twelve visitors get?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | Twelve pages, all from web1 | "The network notices that web2 has no page, and sends everybody to web1." |
| B (answer) | Some get a page from web1, and the others get an error | — |
| C | Twelve errors | "It is one address. When a part of it is broken, the whole address is." |

Feedback after the run:

- **A:** Not right. leaf1 passes packets on, and does not know what a page is. BIRD on web2 still announces the address, so leaf1 still sends web2 its share of the visitors.
- **B:** Right. BIRD on web2 still announces the address, so leaf1 still sends web2 its share of the visitors. There, no program answers them.
- **C:** Not right. The visitors who get to web1 notice nothing. But BIRD on web2 still announces the address, so leaf1 sends the others there, and no program answers them.
- **No guess:** Answer: B. BIRD on web2 still announces the address, so leaf1 still sends web2 its share of the visitors. There, no program answers them.

### What happened

Output (verified; the errors can be on other lines with another machine):

```text
curl: (7) Failed to connect to 10.0.50.1 port 80 after 53 ms: Couldn't connect to server
curl: (7) Failed to connect to 10.0.50.1 port 80 after 32 ms: Couldn't connect to server
curl: (7) Failed to connect to 10.0.50.1 port 80 after 15 ms: Couldn't connect to server
Hello, 10.0.9.14. This is web1.
Hello, 10.0.9.15. This is web1.
Hello, 10.0.9.16. This is web1.
curl: (7) Failed to connect to 10.0.50.1 port 80 after 20 ms: Couldn't connect to server
curl: (7) Failed to connect to 10.0.50.1 port 80 after 5 ms: Couldn't connect to server
Hello, 10.0.9.19. This is web1.
curl: (7) Failed to connect to 10.0.50.1 port 80 after 23 ms: Couldn't connect to server
curl: (7) Failed to connect to 10.0.50.1 port 80 after 18 ms: Couldn't connect to server
Hello, 10.0.9.22. This is web1.
```

> Your errors can be on other lines. Each line with *Failed to connect* is a visitor whom leaf1 has sent to web2. Trying again does not help: the same visitor gets the same server. So one person says that the site is down, and the next one says that it works.
>
> **A server can fail in two ways:**
>
> | What fails | What leaf1 notices |
> |---|---|
> | The host, its cable or BIRD | The BGP session ends, and the way to this server is gone. The visitors go to the others. That takes a moment. When the server just falls silent, it takes some seconds here, and often more than a minute elsewhere. |
> | Only the program that serves the page | Nothing. The session is up, and the address is still announced. |
>
> The proxy of 16.5 sees the second kind, because it asks for the page itself. leaf1 does not. So somebody else has to ask.
>
> **A watch on each server.** Many services have a small program on each server that asks for its page again and again. This is called a **health check**. When the answer is bad, it stops the announcement. In the network that you mend next, each server has such a watch. It is this file:
>
> ```text
> while sleep 1
> do
>   if sh /etc/watch/question
>   then ip addr add 10.7.50.1/32 dev lo
>   else ip addr del 10.7.50.1/32 dev lo
>   fi
> done
> ```
>
> Every second, it runs the command that stands in the file `/etc/watch/question`. If the command succeeds, the shared address comes on `lo`, or stays there. If the command fails, the address goes away, and BIRD takes its announcement back. On web1, the question is this:
>
> ```text
> curl -s -f http://10.7.1.11
> ```
>
> | Option | Meaning |
> |---|---|
> | `-s` | Do not show how far the transfer is. |
> | `-f` | Count a bad status, 400 or more, as a failure. Without it, curl takes any answer as good, also *500*. |
>
> The question goes to the server's own address, and not to the shared one. Every server has the shared address, so another one might answer.
>
> Watch for: when a server goes or comes back, leaf1 shares all the visitors out anew. So a visitor of a healthy server can get another one too. An open connection of such a visitor breaks, because the new server does not know it. For short requests this does no harm.
>
> Remember: an announcement says that a server is there, and not that its program works. So something has to ask.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On leaf1, count the ways to 10.0.50.1:
>
>    ```sh
>    ip route
>    ```
>
> 2. Still on leaf1, ping web2 at its own address. Then ask for its page:
>
>    ```sh
>    ping -c 1 10.0.1.12
>    ```
>
>    ```sh
>    curl http://10.0.1.12
>    ```
>
> 3. On web2, take the shared address away, as a watch would. Count to three, and let the visitors ask again:
>
>    ```sh
>    ip addr del 10.0.50.1/32 dev lo
>    ```
>
>    ```sh
>    curl -K /etc/visitors
>    ```

For the reviewer: in 1 there are two ways. In 2 the reply to the ping comes, and curl says *Failed to connect*. In 3 all twelve pages are from web1. The example is then mended, and the page offers to put the network back before another run.

### Fix the network and check it (scenario `svc-wrong-question`, fault `asks-the-wrong-thing`)

```text
visitors ───── leaf1 ─────┬── web1  10.7.1.11
10.7.9.11 to   AS 65010   └── web2  10.7.1.12
10.7.9.22        shared address: 10.7.50.1/32
```

> Here each server has a watch. The web server on web2 is off, because somebody is repairing its pages until tonight. The watch should have taken web2 out by itself. But some visitors still get an error.
>
> **Should work:** every visitor gets a page. The watch takes web2 out whenever web2 does not send its page, and puts it back by itself when the page comes again.
>
> 1. On visitors, see how many get an error:
>
>    ```sh
>    curl -K /etc/visitors
>    ```
>
> 2. On both servers, look at the question of the watch:
>
>    ```sh
>    cat /etc/watch/question
>    ```
>
> 3. On web2, write a question that fails when web2 does not send its page:
>
>    ```text
>    echo QUESTION > /etc/watch/question
>    ```
>
> Leave the web server on web2 off. Then choose **Check**.

The terminal starts on visitors.

| Check | Must |
|---|---|
| `web2-is-taken-out`, `web2-asks-for-its-page`, `every-visitor-gets-a-page` | pass |
| `web2-page-is-still-off`, `leaf1-has-the-way-to-web1`, `web1-watch-runs`, `web2-watch-runs`, `web1-watch-is-unchanged`, `web2-watch-is-unchanged`, `web1-page-runs`, `nobody-typed-a-route-on-leaf1` | pass (they were right) |
| `web2-asks-at-the-shared-address`, and `-runs-bird` for leaf1, web1 and web2 | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| any of the three `-runs-bird` fails | BIRD does not run on every host any more. Without BIRD, a server gets no visitors, but somebody has to remember to start it again. The watch should do this work. Start BIRD on the host where this prints nothing: `pgrep -a bird`. To start it, type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. Otherwise count to ten, and choose **Check** again. |
| `web1-watch-runs`, `web2-watch-runs`, `web1-watch-is-unchanged`, `web2-watch-is-unchanged`, `web1-page-runs`, `leaf1-has-the-way-to-web1` or `nobody-typed-a-route-on-leaf1` fails | Something has changed that was right: a watch, web1, or the routes of leaf1. Choose **Reset network**, and change only the question on web2. |
| `web2-page-is-still-off` fails | The web server on web2 runs. Its pages are being repaired, so it has to stay off until tonight. On web2, stop it: `pkill nginx` |
| `web2-asks-at-the-shared-address` passes | The watch on web2 asks at 10.7.50.1, and web1 has this address too. When web2 loses the address, the question goes to web1, and web1 answers well. So the address on web2 comes and goes. Ask at the own address of web2, 10.7.1.12. |
| `web2-asks-for-its-page` passes | The question on web2 is right now, and the watch asks once a second. Count to three, and choose **Check** again. If that does not help, choose **Reset network**. |
| `web2-is-taken-out` passes | web2 gets no visitors now. But the file should have one line only: a curl that asks web2 for its page. Another question can fail for another reason, or succeed when there is no page. The question on web1 shows how to ask. The address of web2 is 10.7.1.12. The sign `>` writes the file anew. |
| Any other result, first or second wrong check | The web server on web2 is off, and the watch there still notices nothing. What does its question ask? Who gives the answer, the web server or the host? |
| Any other result, later wrong checks | At the start, the question on web2 was a ping. The host answers a ping, whether its web server runs or not. Write a question like the one on web1, with the address of web2, 10.7.1.12. |

Done: "Lesson 29.3 done. The watch asks for the page itself, so web2 is out while its page is off."

Answer (shown after three wrong checks):

> The watch on web2 pings, and the host answers a ping without its web server. On web2:
>
> ```sh
> echo curl -s -f http://10.7.1.12 > /etc/watch/question
> ```

Why this fix step is not the example: in the example there is no watch. Taking the shared address away, as in its Try it, does not last here: the watch puts it back within a second.

### Decisions for 29.3

1. **The title.** The plan had "A server that fails". The new one says what fails, and not what follows.
2. **The program fails, and not the host.** When a host goes, its session goes, and everybody guesses that the others take over. It is step 3 of Try it in 29.1. That a dead program goes on being announced is what surprises people.
3. **The watch is a file of seven lines,** which the learner sees whole. Real ones are a part of the load balancer, or of the program that starts the servers. They do the same: they ask, and take a server out.
4. **The question is in a file of its own,** so that the learner changes one line. There is no editor in the terminal.
5. **A ping as a health check** is a common mistake. The learner has seen in Try it that the host answers it.
6. **The web server has to stay off.** To start it would hide the fault: the next time, the watch would again notice nothing. As in 21.1, there is a reason for it in the story.
7. **How long it takes until a silent server is noticed** is chapter 21. The lesson has it in one sentence.
8. **A question without `-f` is accepted.** It mends what is wrong here: a web server that is off. The text says what `-f` adds.
9. **A question that looks for the program and not for the page,** such as *pgrep nginx*, is refused, though it would mend this fault. A program can run and send no page.

---

## Chapter 29 task: A service in two cities

### The network (scenario `svc-task`, fault `not-finished`)

```text
visitors ──── r1 ──────────────── r2
10.7.9.11     Oslo, AS 65010      Rome, AS 65020
to .22       ┌─┴──┐                │
            web1  web2            web3
       10.7.1.11  10.7.1.12       10.7.2.13
```

Picture: yes. It has the cities, the AS numbers and the own address of each server.

> A service has two servers in Oslo, and a third one in Rome as a reserve. web2 is new. Somebody began to set the servers up, and went home before it was done.
>
> The twelve visitors in Oslo do get their pages, but all of them come from Rome.
>
> | The plan | |
> |---|---|
> | Shared address of the three servers | 10.7.50.1/24, on `lo` |
> | AS number of the service, on all three servers | 65060 |
> | r1, in Oslo | AS 65010, at 10.7.1.1 for its servers |
> | r2, in Rome | AS 65020, at 10.7.2.1 for its server |
>
> r1 and r2 are right as they are. Each of the three servers needs something.

The terminal starts on visitors. The task has two parts. This is the form on web2, in `/etc/bird/r1.conf`:

```text
local as MY-AS;
neighbor THEIR-ADDRESS as THEIR-AS;
ipv4 { import none; export all; };
```

**Part 1: finish the service**

> **Done when:** web1 and web2 share the visitors in Oslo, and all twelve get a page. r1 still knows the way to Rome, in case both fail. All three servers are as in the plan.
>
> Where to look: the shared address and what a server announces are in 29.1, and which city answers is in 29.2. What a visitor gets when only the page is off is in 29.3. How to start a web server is in 16.5. On web2, BIRD does not run yet. Its file about r1 is `/etc/bird/r1.conf`, and still has words in capitals where values belong. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `web2-has-a-session`, `r1-has-both-ways-in-oslo`, `oslo-answers-oslo`, `r1-still-knows-the-way-to-rome`, `web2-has-the-planned-address`, `web3-has-the-planned-address`, `web2-file-is-as-planned`, `web1-page-runs` | pass |
| `web1-has-the-planned-address`, `web2-page-runs`, `web3-page-runs`, `web1-keeps-its-files`, `web3-keeps-its-files`, `r1-keeps-its-files`, `r2-keeps-its-files`, `nobody-typed-a-route-on-r1`, `nobody-typed-a-route-on-r2`, `r1-has-no-service-address`, `r2-has-no-service-address`, `visitors-have-no-service-address` | pass (they were right) |
| `web2-form-is-filled`, `web2-file-has-no-mistake`, and `-runs-bird` for r1, r2 and the three servers | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `-runs-bird` fails for r1, r2, web1 or web3 | BIRD does not run any more on a host where it ran at the start. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. Otherwise count to ten, and choose **Check** again. |
| `nobody-typed-a-route-on-r1` or `nobody-typed-a-route-on-r2` fails | A router has a route that somebody typed. The servers should announce the ways. Choose **Reset network**, and begin again. |
| one of the three `-no-service-address` fails | The shared address is on a router or on visitors now. It belongs only to the servers. Choose **Reset network**, and look at the name before the line where you type. |
| one of the four `-keeps-its-files` fails | A file of BIRD has changed that was right. Only the one on web2 is not finished. Choose **Reset network**, and begin again. |
| `web1-has-the-planned-address`, `web2-page-runs` or `web3-page-runs` fails | Something has changed that was right at the start: the shared address of web1, or the web server on web2 or web3. Choose **Reset network**, and begin again. |
| `web3-has-the-planned-address` fails | web3 should be only the reserve. r1 has a way to web1 that is shorter, and yet it sent everybody to Rome. What decides before the length of the path? Compare the shared address of web3 with the plan, digit by digit. It stands on `lo`, and nowhere else. |
| `web1-page-runs` fails, first or second wrong check | r1 can send the visitors in Oslo to web1 now. What do they get there? Let them ask, and think of what an announcement does not say. |
| `web1-page-runs` fails, later wrong checks | No program listens at port 80 of web1. The web server is nginx, and its name is also the command that starts it. |
| `web2-form-is-filled` fails | In the file on web2, there is still a word in capitals. The plan has what belongs in its place. |
| `web2-file-has-no-mistake` fails | BIRD cannot read the file on web2. When you start BIRD, its message names the line and the place. Read this line. If you do not find it, choose **Reset network**. |
| `web2-file-is-as-planned` fails | In the file on web2, the first line has the number of the service. The second line has the address and the number of r1. The third line stays as it was. Compare them with the plan. |
| `web2-runs-bird` fails | The file on web2 is right. But no BIRD runs there to read it. Start it on web2: type `bird`. |
| `web2-has-the-planned-address` fails | BIRD on web2 is ready. But BIRD announces only what the server has on `lo`, and the shared address belongs nowhere else. Compare web2 with web1, digit by digit. |
| `web2-has-a-session` fails | The file on web2 is right, but BIRD may still use what it read before. Let it read the file again: `birdc configure`. Then count to ten, and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result | Everything is as in the plan now. The routers may need a moment, so count to ten, and choose **Check** again. If that does not help, choose **Reset network**. |

Passed: "Right. Part 1 is done. Oslo has two servers that share the visitors, and Rome is the reserve."

Answer (shown after three wrong checks):

> web3 announces half of the network, so everybody goes there. On web3:
>
> ```sh
> ip addr del 10.7.50.1/25 dev lo
> ip addr add 10.7.50.1/24 dev lo
> ```
>
> The web server on web1 does not run. On web1:
>
> ```sh
> nginx
> ```
>
> web2 needs the shared address, the values of the plan, and BIRD. On web2:
>
> ```sh
> ip addr add 10.7.50.1/24 dev lo
> sed -i s/MY-AS/65060/ /etc/bird/r1.conf
> sed -i s/THEIR-ADDRESS/10.7.1.1/ /etc/bird/r1.conf
> sed -i s/THEIR-AS/65010/ /etc/bird/r1.conf
> bird
> ```
>
> If you have changed something else before, choose **Reset network** first.

**Part 2: find an option in the manual**

> The service gets a watch like the one in 29.3. Its question is a curl. But a web server can also hang: it takes the connection, and never sends a page. Then curl waits, the watch waits with it, and the server stays announced.
>
> So curl should give up when the whole request takes longer than two seconds.
>
> **Which option do you give curl for this?** Type it as the manual writes it.
>
> The answer is in the manual page of curl, under `OPTIONS`. The page is long, so search it for *maximum time*:
>
> ```sh
> man curl
> ```

The learner types the option. The page takes `-m` and `--max-time`, also with a number, in quotation marks, and in a whole command with `curl`.

| Typed | Reply |
|---|---|
| `m`, `max-time`, `-max-time`, `--maxtime`, `--m`, `--MAX-TIME` | Almost. A short option begins with one dash, and a long one with two. Type it as the manual writes it. |
| `-M`, `--manual` | Not this one. Capitals matter here: this option prints curl's whole manual. |
| `--connect-timeout` | Not this one. It counts only until the connection is up. A web server that hangs still gets its connections, because Linux takes them. Look for an option that is about the whole transfer. |
| `--retry`, `--retry-max-time`, `--retry-delay` | Not this one. It is about trying again after a failure. |
| `-y`, `-Y`, `--speed-time`, `--speed-limit` | Not this one. It ends a transfer that is slow for a while. Look for an option that is about the whole transfer. |
| Any other option that begins with a dash | Not this one. Look for an option whose text begins with the words *Maximum time*. |
| Anything else | Not this one. Search the page for *maximum time*. More than one option has these words. Which one is about the whole transfer? |

Right: "**Right: `-m`.** Its long name is `--max-time`. The number after it is in seconds. Try it on visitors:", with `curl -m 2 http://10.7.50.1` in a block. "This server answers at once, so you see no difference. When curl gives up, it counts as a failure, and the watch takes the server out."

Answer (shown after three wrong tries): "The option is `-m`, or `--max-time`."

Done: "Chapter 29 done. You can give several servers one address, and you know who gets which server, and why."

### Decisions for the task

1. **One mistake from each lesson.** They hide each other: as long as everybody goes to Rome, nobody sees that web1 has no page. So the learner finds the next one only after the first is mended.
2. **It works at the start,** in the wrong way. That is how a service looks when only its reserve is right.
3. **A form in place of an empty file,** as in the task of chapter 18. The learner types every value, and knows the three lines.
4. **The hints go from the outside in:** first why all go to Rome, then what web1 lacks, then the new server, in the order of its work.
5. **The text says that each server needs something,** so that nobody stops when Oslo answers with web1 alone.
6. **The manual question** goes on from 29.3. curl's manual has two options that look right, and only one of them helps against a server that hangs.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `curl -K FILE` | Takes its options and addresses from a file. | `man curl` | [curl(1)](https://manpages.debian.org/bookworm/curl/curl.1.en.html) |
| `birdc` | Talks to BIRD while BIRD runs. | `man bird` | [bird(8)](https://manpages.debian.org/bookworm/bird2/bird.8.en.html) |
| `ip addr` | Shows, adds and takes away addresses. | `man ip-address` | [ip-address(8)](https://manpages.debian.org/bookworm/iproute2/ip-address.8.en.html) |
| `ip route` | Shows the routes of a host. | `man ip-route` | [ip-route(8)](https://manpages.debian.org/bookworm/iproute2/ip-route.8.en.html) |

The course has these pages, curl's since chapter 16. Before the guess, no note says how leaf1 chooses (29.1), which way wins (29.2), or what leaf1 notices (29.3). In the task, no note names the option.

---

## In the guest

- **No new program and no new module.** curl and nginx came with chapter 16.
- **BIRD's own file** `/etc/bird/bird.conf` is in each scenario, and no lesson shows it. On a server it has `protocol direct` with the interface `lo`, and no `protocol kernel`: the server takes no routes. BIRD leaves 127.0.0.1 out by itself, and notices at once when an address comes or goes on `lo`.
- **A server's way back** is its gateway, a fixed route. It answers from the shared address, because that is the address that was asked.
- **Who gets which server** depends on the machine that the site has. So no text and no check names it. The chance that all twelve visitors get one server is 1 in 177 147 with three servers, and 1 in 2048 with two. The browser test would show it. That web1 gets nobody happens on 1 of 130 machines, and that test would show it too. The same is true of web3, and there no test shows it.
- **The hosts start in this order:** servers, routers, visitors. The last router waits until it knows the way to every server.
- **The watch** runs `sh` and one more program every second, and its output goes nowhere. That is little enough for a phone at rest.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), on the machine that has nginx and curl, with `spike/v86/bench/load-balancing-steps.mjs`:

- **The outputs** of every quoted command, each fix, each wrong answer that a hint names, and other right answers.
- **The example is not the answer (issue #20).** The commands of each example and of its Try it ran on the hosts of the network to fix, and did not mend it.
- **29.1** A second run gave every visitor the same server as the first. Accepted: the address typed without its /32, which Linux adds. Refused: /24, another address, the address on eth0, on leaf1 or on visitors, and a route that somebody typed.
- **29.2** Refused: /25 taken away and nothing in its place, both addresses at once, one more on `lo` or eth0, and /25 on both servers.
- **29.3** Accepted: a question with `wget`, with `-m`, with *timeout* in front, with 127.0.0.1, with a file name after the address, and without `-f`. Refused: the shared address in the question, with which the address on web2 came and went about once a second; the address of web1; a question that always fails; *pgrep nginx*; a ping with a curl on the next line; BIRD stopped; and the web server started. With the right question and the web server on again, leaf1 had both ways back within four seconds.
- **When a server goes,** visitors of another one can move too: with three servers, one visitor of web2 had web1 after web3 was gone, and nobody moved from web1.
- **Task** Accepted: the steps in another order. Refused: each part left out, web2 with /32, and a wrong number in its file.
- **Memory.** With the task's network up, five BIRDs and three web servers, `free` shows 22 of 95 MB available.

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org.
- What is said about the internet: the root servers, that most networks take nothing smaller than a /24, and that a visitor in Milan can get a server in Paris, is common knowledge, and not from a source that this document names.
- That a web server which hangs still gets its connections (task, part 2) is how Linux takes connections for a program that listens. No server hangs in this lab.
- Nothing was run on a real phone. No learner has tried the text.

---

## What I left out

- **Choosing a server by the ports too,** so that two connections of one visitor can get two servers. The setting for it stays for the last project of the final part.
- **Moving an address with ARP,** from one server to another on the same link. It is the first half of the project "One address, three servers", and 21.4 does it for a gateway.
- **Keeping the visitors of healthy servers where they are** when another server goes. Large load balancers do this with a table of their own (*consistent hashing*). Issue #87.
- **Taking a server out without breaking its open connections.** Issue #87.
- **A shared address in the whole fabric,** with servers in several racks. 29.2 has the idea in its decisions.
