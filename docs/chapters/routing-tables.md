# Chapter 6: Routing tables

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 5](routers.md). The networks are scenarios in the shared format, in `scenarios/routes-*`. Every command and
output below was run in a real guest: see "What I verified".

**Relies on:** addresses and `ip addr` (1.1), ping and its output, including `ttl` (1.2), turning an interface on and off
(1.3), reading a manual page (2.1), prefixes and where a network begins (3.1, 3.2), `ip route` and its output (5.1), the
default gateway, `ip route add` and `ip route replace` (5.2), traceroute, its options and the TTL (5.3), and a route back (5.5).

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 6.1 When several routes fit | Yes, 3 choices | The first line that fits is used; or the bigger network wins | An old route sends one network to a router that no longer leads there |
| 6.2 Several routes to one place | Yes, 3 choices | The higher metric is the better one; or Linux shares the packets out | The backup route has the lower metric, so it carries everything |
| 6.3 A packet that nobody can deliver | Yes, 3 choices | A router notices that a packet comes back; or a router without the route stops it | One router in a line sends packets back |
| 6.4 How far does a route reach? | Yes, 3 choices | A route covers only the network whose number it shows | A summary covers a network behind another router |
| Chapter 6 task | No (checked task) | — | Five networks behind two routers, and no route to them |

Commands this chapter teaches, in order: `ip route get` and `ip route del` (6.1), `metric` in `ip route add` (6.2). The words
**metric** (6.2), **routing loop** (6.3) and **summary** (6.4) are new too, and so is the message `Destination Net Unreachable` (6.1). The word for a route that drops packets,
`blackhole`, is the answer of the task's manual question.

Each lesson's idea in one sentence:

- **6.1** Of all the routes that fit an address, the one with the longest prefix is used.
- **6.2** Of several routes to the same network, the one with the lowest metric is used.
- **6.3** When routers point at each other, a packet goes round until its TTL is used up.
- **6.4** One route with a shorter prefix can stand for several networks.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

---

## 6.1 When several routes fit

### The example network (scenario `routes-three-ways`, no fault)

```text
              ┌──── r2   10.0.1.2
r1 ─── net1 ──┼──── r3   10.0.1.3
10.0.1.1      └──── r4   10.0.1.4
```

Picture: yes. The learner matches the address in each route with a router.

Text before the choices:

> r1 can send packets on to three other routers. These are three of the routes in its list:
>
> ```text
> default via 10.0.1.2
> 10.7.0.0/16 via 10.0.1.3
> 10.7.3.0/24 via 10.0.1.4
> ```
>
> The command asks r1 which route it would use for the address 10.7.3.5. It sends no packet.

The command, on r1:

```sh
ip route get 10.7.3.5
```

### Prediction

**Which router does r1 choose for 10.7.3.5?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | r2: `via 10.0.1.2` | "Linux reads the list from the top, and the first line fits." |
| B | r3: `via 10.0.1.3` | "10.7.0.0/16 is the bigger network, so it counts for more." |
| C (answer) | r4: `via 10.0.1.4` | — |

Feedback after the run:

- **A:** Not right. The default route fits every address, but r1 uses it only when no other route fits. The order of the lines does not count.
- **B:** Not right. The address does begin with 10.7, so this route fits. But 10.7.3.0/24 fits too, and its prefix is longer.
- **C:** Right. All three routes fit 10.7.3.5, and 10.7.3.0/24 has the longest prefix.
- **No guess:** Answer: C. All three routes fit 10.7.3.5, and 10.7.3.0/24 has the longest prefix.

### What happened

Output (verified):

```text
10.7.3.5 via 10.0.1.4 dev eth0 src 10.0.1.1 uid 0 
    cache
```

> For 10.7.3.5, r1 would send to 10.0.1.4, which is r4, through `eth0`, and from its own address 10.0.1.1. The rest you can
> leave out: *uid 0* is the user who asked, and *cache* is about how Linux stores the answer.
>
> **A route fits when the network part is the same.** The prefix says how much of the address r1 compares: two numbers for `/16`,
> three for `/24`, and nothing for the default route.
>
> | Route | 10.7.3.5 | 10.7.9.1 |
> |---|---|---|
> | default | fits | fits |
> | 10.7.0.0/16 | fits | **fits** |
> | 10.7.3.0/24 | **fits** | no |
>
> For each address, the route with the longest prefix is in bold.
>
> The word *default* stands for 0.0.0.0/0. A prefix of 0 compares nothing, so this route fits every address. It also has the
> shortest prefix there is, so it is used only when nothing else fits.
>
> **The longest prefix wins.** A longer prefix makes a smaller network, so that route says more about the address. The
> order of the lines does not count, and neither does which route was there first.
>
> This is useful: one route covers most addresses, and a second one with a longer prefix makes an exception.
>
> **To take a route away,** name its network:
>
> ```text
> ip route del NETWORK
> ```
>
> Packets for that network then take the route with the next longest prefix. When there is no such route to take away, Linux prints
> this:
>
> ```text
> RTNETLINK answers: No such process
> ```
>
> Watch for: a wrong route with a long prefix wins over a right one with a shorter prefix.
>
> Remember: of all the routes that fit, the longest prefix wins.

### Try it (optional)

> The lesson is done when you mend the network in the last step. Run these on r1.
>
> 1. Which routers get packets for these two addresses? Say it before you ask:
>
>    ```sh
>    ip route get 10.7.9.1
>    ip route get 10.8.1.1
>    ```
>
> 2. Take the route that r1 used in the example away, and ask for 10.7.3.5 again. Which route has the longest prefix now?
>
>    ```sh
>    ip route del 10.7.3.0/24
>    ip route get 10.7.3.5
>    ```
>
> 3. Reload this page to put the example back.

For the reviewer: 1 prints r3's address, and then r2's. 2 prints r3's.

### Fix the network and check it (scenario `routes-old-way`, fault `old-route`)

```text
                                  ┌── net12 ── r2 ── net7 ── server
pc ──── net1 ──── r1 ─────────────┤   10.6.12.2  10.6.7.1    10.6.7.10
10.6.1.10     10.6.1.1            └── net13 ── r3
                                      10.6.13.3
```

> The server and its whole network, 10.6.7.0/24, were behind r3. They have moved, and are behind r2 now. Since then the pc
> gets no reply from the server.
>
> **Should work:** on the pc, `ping -c 1 10.6.7.10` gets a reply, and r1 sends packets for the whole network 10.6.7.0/24 to r2.
>
> 1. On the pc, ping the server. This line comes from a router that has no route for the address, and it begins with the address of that
>    router:
>
>    ```text
>    From 10.6.13.3 icmp_seq=1 Destination Net Unreachable
>    ```
> 2. On r1, look at the routes, and ask which one it uses for the server:
>
>    ```sh
>    ip route
>    ip route get 10.6.7.10
>    ```
>
> 3. Mend the one that is wrong.
>
> Then choose **Check**.

The terminal starts on the pc, where ping prints `From 10.6.13.3 icmp_seq=1 Destination Net Unreachable`.

| Check | Must |
|---|---|
| `pc-reaches-server` | pass |
| `r1-sends-net7-to-r2` | pass: r1 uses r2 for four addresses of 10.6.7.0/24, from both halves of the network |
| `r1-default-to-r2` | pass: r1 still sends packets for all other networks to r2 |
| `r1-sends-server-to-r2` | not needed to pass; it only chooses a hint |

There are two right answers: take the old route away, so that the default route is used, or change it to go through r2.

Hints:

| Result | Hint |
|---|---|
| `r1-default-to-r2` fails | r1's default route went to r2, and that was right. Choose **Reset network**, and mend only the route that sends the server's packets the wrong way. |
| `r1-sends-net7-to-r2` passes, but `pc-reaches-server` fails | r1 sends packets for the server's network to r2 now. Something else changed on the way: choose **Reset network**, and change only one route on r1. |
| `r1-sends-server-to-r2` passes | r1 sends packets for the server to r2 now, but not for every address of 10.6.7.0/24. On r1, run `ip route`. The old route for the network is still there. Take it away, or change it. |
| Any other result | r1 does not send packets for the server to r2 yet. Its default route would, but another route also fits 10.6.7.10. On r1, run `ip route get 10.6.7.10`, and look for the line of `ip route` with the same address after `via`. |

Done: "Lesson 6.1 done. No longer prefix leads to r3 any more, so the server's packets go to r2."

Answer (shown after three wrong checks):

> r1 has a route for 10.6.7.0/24 through r3, and its prefix is longer than the default route's. Take it away, on r1:
>
> ```sh
> ip route del 10.6.7.0/24
> ```
>
> Then the default route leads to r2. Or change the route:
>
> ```sh
> ip route replace 10.6.7.0/24 via 10.6.12.2
> ```

Why this fix step is not the example: the example only asks, and nothing is wrong there. Its networks, 10.7.0.0/16 and
10.7.3.0/24, are not in this network.

### Decisions for 6.1

1. **Titles that do not answer the question.** The plan's titles were "The longest prefix wins" (6.1), "A routing loop" (6.3) and
   "Summarising routes" (6.4). Each gives the answer away before the guess, so they are called "When several routes fit", "A packet that
   nobody can deliver" and "How far does a route reach?" now.
2. **`ip route get` is taught here.** The task of chapter 5 has it as the answer to its manual question. A learner may have
   skipped that, so this lesson explains the command and its whole output again.
3. **The example sends nothing.** The question is which route r1 chooses, and this command answers exactly that. So the
   example needs no networks behind the three routers.
4. **Three routes, and not two.** With only the default route and a `/24`, a learner who thinks that the default is a last
   resort is right without the idea of the longest prefix.

---

## 6.2 Several routes to one place

### The example network (scenario `routes-two-links`, with `two-routes`)

```text
        ┌── net12 ── r2 ──┐
        │   10.0.12.2     │
r1 ─────┤                 ├── net2 ── server
        │                 │           10.0.2.10
        └── net13 ── r3 ──┘
            10.0.13.3
```

Picture: yes. The learner sees that both ways lead to the same network, and matches the first line of the trace with a router.

Text before the choices:

> r1 has two links, and each leads to the server's network. So it has two routes to the same network. Both have the same
> prefix, and a number called the **metric**:
>
> | Route for | Through | Metric |
> |---|---|---|
> | 10.0.2.0/24 | 10.0.12.2, r2 | 100 |
> | 10.0.2.0/24 | 10.0.13.3, r3 | 200 |
>
> The command shows the way that packets take to the server. This time it sends three probes for each line.

The command, on r1:

```sh
traceroute -n -w 1 10.0.2.10
```

### Prediction

**Which router is on line 1?** (The times are left out.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `1  10.0.13.3` | "200 is more than 100, so this route is the better one." |
| B (answer) | `1  10.0.12.2` | — |
| C | `1  10.0.12.2  10.0.13.3  10.0.12.2` | "There are two ways, so Linux shares the packets out." |

Feedback after the run:

- **A:** Not right. The metric is like a cost: the lowest one wins. So r1 uses the route through 10.0.12.2, which is r2.
- **B:** Right. The metric is like a cost, and the lowest one wins. All three probes went through r2.
- **C:** Not right. All three probes went through r2. Linux uses only the route with the lowest metric. The other one waits.
- **No guess:** Answer: B. The metric is like a cost, and the lowest one wins. All three probes went through r2.

### What happened

Output (verified):

```text
traceroute to 10.0.2.10 (10.0.2.10), 30 hops max, 60 byte packets
 1  10.0.12.2  9.901 ms  0.800 ms  0.480 ms
 2  10.0.2.10  3.750 ms  5.050 ms  0.900 ms
```

> Each line has three times, one for each probe. An address stands there once when all three answers came from it.
>
> **How Linux chooses a route:**
>
> 1. The longest prefix wins.
> 2. When several routes have the same prefix, the **lowest metric** wins.
>
> So a metric never helps a route against one with a longer prefix. A route without a metric counts as 0, and comes
> first.
>
> **What the second route is for.** It is a backup. When you turn a link off, Linux takes away every route that uses it. Then
> the route with metric 200 is the only one left, and packets go through r3. Many laptops work like this. They have two default
> routes, and the one for the cable has a lower metric than the one for Wi-Fi.
>
> **To change a metric,** take the route away, and add it again with the new number. With `via` you say which one of the
> two you mean:
>
> ```text
> ip route del NETWORK via ADDRESS
> ip route add NETWORK via ADDRESS metric NUMBER
> ```
>
> For a default route, the word `default` stands in place of the network.
>
> Watch for: with `replace` and another metric, the old route does not change. Linux adds one more, because it takes a
> route with another metric for another route.
>
> Watch for: r1 notices only that its own link is off. When r2 loses its way to the server, r1 goes on sending to r2. Chapter 17
> has routers that tell each other about that.
>
> Remember: with the same prefix, the lowest metric wins.

### Try it (optional)

> The lesson is done when you mend the network in the last step. Run these on r1.
>
> 1. Turn the link to r2 off, and look at the routes. Which ones are gone? Then trace the way again:
>
>    ```sh
>    ip link set eth0 down
>    ip route
>    traceroute -n -w 1 10.0.2.10
>    ```
>
> 2. Turn the link on again. Do both routes through it come back?
>
>    ```sh
>    ip link set eth0 up
>    ip route
>    ```
>
> 3. Put the missing one back:
>
>    ```sh
>    ip route add 10.0.2.0/24 via 10.0.12.2 metric 100
>    ```

For the reviewer: in 1 the route through r2 goes, and the one for net12 too, and the trace goes through r3. In 2 only the
route for net12 comes back, because Linux makes that one from the address. Nobody keeps the other one.

### Fix the network and check it (scenario `routes-backup`, fault `backup-first`)

```text
            ┌── net21 ── fibre ───┐
            │   10.6.21.2         │
office ─────┤                     ├── net9 ── server
            │                     │           10.6.9.10
            └── net22 ── mobile ──┘
                10.6.22.3
```

> The router of an office has two links. The fast one goes to the router called fibre, and the one through mobile is only a
> backup. Every ping works, but everything goes through mobile.
>
> **Should work:** the office sends packets for all other networks to fibre, and still has a default route through mobile as
> a backup.
>
> 1. On the office's router, trace the way to the server, and look at the routes:
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.6.9.10
>    ip route
>    ```
>
> 2. Change the metric of one route. The first command takes it away, and the second one adds it again:
>
>    ```text
>    ip route del default via ADDRESS
>    ip route add default via ADDRESS metric NUMBER
>    ```
>
> Then choose **Check**.

The terminal starts on the office's router, which has the tab **office**.

| Check | Must |
|---|---|
| `office-uses-fibre` | pass: the office uses fibre for the server and for an address in no network of the picture |
| `backup-is-there` | pass: a default route through mobile |
| `office-reaches-server` | pass |
| `server-through-fibre`, `fibre-is-there`, `links-are-on` | not needed to pass; they only choose a hint |

A higher metric for mobile is right, and so is a lower one for fibre.

Hints:

| Result | Hint |
|---|---|
| `links-are-on` fails | One of the office's two links is off, and both were on. Choose **Reset network**, and change only a route. |
| `fibre-is-there` fails | The office has no default route through fibre now. Add one through 10.6.21.2. Its metric has to be lower than that of the backup through mobile. |
| `backup-is-there` fails | The office has no default route through mobile now, so it has no backup. Add one through 10.6.22.3, with a higher metric than the one through fibre. |
| `office-uses-fibre` passes, but `office-reaches-server` fails | The routes of the office are right now. Something else changed: choose **Reset network**, and change only one route on the office's router. |
| `server-through-fibre` passes | Packets for the server go through fibre now, but packets for other addresses do not. The default routes decide about those. Compare all their metrics. If you have added one, is the old one still there? |
| Any other result | The office does not send packets for the server to fibre yet. On the office's router, run `ip route`, and compare the metrics of all the default routes. Which one does Linux use? If you have added one, is the old one still there? |

Done: "Lesson 6.2 done. The fast link carries the packets, and the backup waits until it is needed."

Answer (shown after three wrong checks):

> The route through mobile has metric 50, and the one through fibre 100. The lower one wins, so give mobile a higher one. On
> the office's router:
>
> ```sh
> ip route del default via 10.6.22.3
> ip route add default via 10.6.22.3 metric 200
> ```

Why this fix step is not the example: here the routes are default routes, through other addresses, and the lower metric is
on the wrong one. The example's route for 10.0.2.0/24 cannot be added here.

### Decisions for 6.2

1. **Three probes on a line.** With `-q 1`, as in chapter 5, one run could not show that Linux does not share the packets out. So
   the command leaves that option away, and the text says so.
2. **The two routes to one network come before the default routes.** In the example both routes name a network, so the learner
   sees that the metric belongs to every route. The fix step has the usual case, two default routes.

---

## 6.3 A packet that nobody can deliver

### The example network (scenario `routes-circle`, no fault)

```text
pc ──── net1 ──── r1 ──── net12 ──── r2
10.0.1.10     10.0.1.1  10.0.12.1    10.0.12.2
                  default → r2       default → r1
```

Picture: yes. It shows where each default route goes, and the learner follows the packet in it.

Text before the choices:

> The pc looks for 10.0.9.10. No router here has a route for that network. r1 sends everything that it does not know to r2,
> and r2 sends everything that it does not know to r1.
>
> The command traces the way to 10.0.9.10, and gives up after line 6.

The command, on the pc:

```sh
traceroute -n -q 1 -w 1 -m 6 10.0.9.10
```

### Prediction

**What does traceroute print?** (The times are left out.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `1  10.0.1.1`, then a `*` on each line | "r1 does not know the network, so the packet stops there." |
| B | `1  10.0.1.1`, `2  10.0.12.2`, then a `*` on each line | "r2 sees that the packet comes from r1, and does not send it back there." |
| C (answer) | `1  10.0.1.1`, `2  10.0.12.2`, `3  10.0.1.1`, `4  10.0.12.2`, and so on | — |

Feedback after the run:

- **A:** Not right. r1 has no route for that network, but it has a default route, and that fits every address. So it sends the packet on to r2.
- **B:** Not right. A router does not remember where a packet came from. r2 looks only at the address that the packet is for, and its default route leads to r1.
- **C:** Right. r1 sends the packet to r2, and r2 sends it back to r1. Neither of them notices.
- **No guess:** Answer: C. r1 sends the packet to r2, and r2 sends it back to r1. Neither of them notices.

### What happened

Output (verified):

```text
traceroute to 10.0.9.10 (10.0.9.10), 6 hops max, 60 byte packets
 1  10.0.1.1  11.001 ms
 2  10.0.12.2  14.034 ms
 3  10.0.1.1  2.701 ms
 4  10.0.12.2  2.800 ms
 5  10.0.1.1  1.300 ms
 6  10.0.12.2  1.701 ms
```

> This is a **routing loop**. Each router does what its own list says. It does not know the other one's list, and it does
> not know that it has seen this packet before.
>
> **What ends it** is the TTL. Each router takes one off, and the router that gets to 0 drops the packet and tells the
> sender. ping's packets start with 64, so one ping goes over the link between r1 and r2 about 60 times. ping then prints:

```text
From 10.0.12.2 icmp_seq=1 Time to live exceeded
```

> That line is typical for a loop. The address in it is only the router where the TTL ran out. It can be any router in the loop.
>
> **How to find the mistake.** In the trace, the same addresses come again and again. Those routers are the loop, and one of
> them has the wrong route. For each of them, ask where the packet should go next, and compare that with its route. The wrong one
> sends the packet away from the place that it is for.
>
> Here no router has the network 10.0.9.0/24 at all. So the best answer would be a message that there is no way there.
>
> Watch for: a loop is there only for some addresses. Here the pc reaches r2 without trouble, because its address is on a
> network that r1 knows.
>
> Watch for: three or more routers can make a loop too. Then the row of addresses that comes again is longer.
>
> Remember: routers do not notice a loop. The TTL ends it, and traceroute shows it.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, ping the address, and look for the new message:
>
>    ```sh
>    ping -c 1 10.0.9.10
>    ```
>
> 2. On r1 and on r2, ask where each one sends the packet:
>
>    ```sh
>    ip route get 10.0.9.10
>    ```
>
> 3. On r2, take the default route away. Then ping again from the pc. Now r2 has no route for the address, and says so: *Destination Net Unreachable*. Which message helps you more?
>
>    ```sh
>    ip route del default
>    ```

For the reviewer: after 3, r2 answers `Destination Net Unreachable`. It has a route of its own to the pc's network, so the
message gets there.

### Fix the network and check it (scenario `routes-loop`, fault `r3-sends-back`)

```text
r1 ── net12 ── r2 ── net23 ── r3 ── net34 ── r4 ── net45 ── server
10.6.12.1  .2     10.6.23.2  .3    10.6.34.3  .4   10.6.45.4   10.6.45.5
```

> r1 gets no reply from the server. All links work, and every router forwards. One route on one router is wrong.
>
> **Should work:** on r1, `ping -c 1 10.6.45.5` gets a reply, and every router sends packets for the whole network
> 10.6.45.0/24 towards the server.
>
> 1. On r1, trace the way to the server:
>
>    ```sh
>    traceroute -n -q 1 -w 1 -m 6 10.6.45.5
>    ```
>
> 2. Find the routers whose addresses come again and again. On each of them, look at the routes. Which one sends the packet
>    away from the server?
>
> 3. Change that route:
>
>    ```text
>    ip route replace NETWORK via ADDRESS
>    ```
>
> Then choose **Check**.

The terminal starts on r1.

| Check | Must |
|---|---|
| `r1-reaches-server` | pass |
| `r3-sends-net45-to-r4` | pass: r3 uses r4 for four addresses of the server's network, from both halves |
| `r2-sends-to-r3` | pass (it was right) |
| `r3-sends-server-to-r4`, `r3-sends-back-to-r2` | not needed to pass; they only choose a hint |

A default route on r3 through r4 is right too, once the wrong route is gone.

Hints:

| Result | Hint |
|---|---|
| `r2-sends-to-r3` fails | r2 sent packets for the server's network to r3, and that was right. It does not any more. Choose **Reset network**, and look at the other router in the loop. |
| `r3-sends-net45-to-r4` passes, but `r1-reaches-server` fails | r3 sends packets for the server's network to r4 now. Something else changed on the way: choose **Reset network**, and change only one route. |
| `r3-sends-server-to-r4` passes | The server's packets go to r4 now, but not packets for every address of its network, 10.6.45.0/24. On r3, run `ip route`. One route for the whole network has to lead to 10.6.34.4. |
| `r3-sends-back-to-r2` passes, first or second wrong check | The loop is still there. Trace the way from r1: two routers take turns. In the picture, which of them is nearer to the server? Where should that one send the packet, and what does its route say? |
| `r3-sends-back-to-r2` passes, later wrong checks | The loop is between r2 and r3. r2 is right: the server is behind r3. But r3's route for the server goes back to r2. |
| Any other result | r3 does not send the server's packets back to r2 any more, but it does not send them to r4 either. On r3, set a route for 10.6.45.0/24, with r4's address on net34 after `via`. If Linux refuses it, choose **Reset network**. |

Done: "Lesson 6.3 done. r3 sends the packets on to r4, so they leave the loop and get to the server."

Answer (shown after three wrong checks):

> In the trace, r2 (10.6.12.2) and r3 (10.6.23.3) take turns. The server is behind r3, so r2 is right. On r3:
>
> ```sh
> ip route replace 10.6.45.0/24 via 10.6.34.4
> ```

Why this fix step is not the example: in the example two default routes make the loop, and no router has the network. Here
the network is there, the loop is in the middle of a line, and the learner has to say which of the two routers is wrong.

### Decisions for 6.3

1. **The trace starts outside the loop.** A packet that a router in the loop has sent itself is dropped when it comes back, because
   it carries that router's own address. A trace from r1 in the example shows r2, and then only stars. So the example starts on
   the pc, and the network to fix has r1 outside the loop.
2. **No redirect messages.** When a router sends a packet back out of the interface where it came in, Linux also tells the
   sender about a shorter way, and ping prints a line that begins with `From` and has the words `Redirect Host`. No lesson
   explains that. The scenarios turn it off (`send_redirects`), as many routers do.

---

## 6.4 How far does a route reach?

### The example network (scenario `routes-four-lans`, no fault)

```text
                               ┌── 10.0.4.0/24
      ┌── net2 ── r2 ──────────┼── 10.0.5.0/24
      │   10.0.2.2             ├── 10.0.6.0/24
r1 ───┤                        └── 10.0.7.0/24
      │
      └── net3 ── r3
          10.0.3.3
```

Picture: yes. The question is about one of the four networks behind r2, so the learner has to see them, and which router
has them.

Text before the choices:

> Four networks are behind r2. In r1's list, two routes lead to other routers:
>
> ```text
> default via 10.0.3.3
> 10.0.4.0/22 via 10.0.2.2
> ```
>
> The command asks r1 which route it would use for 10.0.7.10, an address on the last of the four networks.

The command, on r1:

```sh
ip route get 10.0.7.10
```

### Prediction

**What does this command print?** (Each choice shows the words that matter.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A (answer) | `10.0.7.10 via 10.0.2.2` | — |
| B | `10.0.7.10 via 10.0.3.3` | "The route is for 10.0.4, and this address begins with 10.0.7. So only the default route fits." |
| C | `RTNETLINK answers: Network is unreachable` | "No route names 10.0.7.0, so r1 knows no way there." The learner forgets the default route. |

Feedback after the run:

- **A:** Right. With `/22`, the route covers four networks, from 10.0.4.0 to 10.0.7.0. So 10.0.7.10 fits, and goes to r2.
- **B:** Not right. The prefix is `/22`, not `/24`, so r1 does not compare the whole third number. The route covers 10.0.4.0 to 10.0.7.0.
- **C:** Not right. r1 has a default route, so it knows a way to every address. And the route with `/22` fits better: it covers 10.0.4.0 to 10.0.7.0.
- **No guess:** Answer: A. With `/22`, the route covers four networks, from 10.0.4.0 to 10.0.7.0. So 10.0.7.10 fits, and goes to r2.

### What happened

Output (verified):

```text
10.0.7.10 via 10.0.2.2 dev eth0 src 10.0.2.1 uid 0 
    cache
```

> **What the prefix compares.** With `/22`, r1 compares 22 bits: the first two numbers, and six bits of the third. This is
> the third number in bits, with a line after the sixth:
>
> ```text
> 4   000001|00
> 5   000001|01
> 6   000001|10
> 7   000001|11
> 8   000010|00
> ```
>
> From 4 to 7, the first six bits are the same, so one route fits all four networks. At 8 they are different.
>
> A route that stands for several networks is called a **summary**. It keeps the list short: here one route does the work of
> four, and r1 needs no new route when r2 gets another network in this range.
>
> **Which networks a summary can cover.** Each bit less in the prefix doubles the size:
>
> | Prefix | Networks with `/24` in it | The third number can begin at |
> |---|---|---|
> | `/24` | 1 | every number |
> | `/23` | 2 | 0, 2, 4, 6 and so on |
> | `/22` | 4 | 0, 4, 8, 12 and so on |
> | `/21` | 8 | 0, 8, 16, 24 and so on |
>
> A network begins at a multiple of its size, and so does a summary. So 10.0.4.0/22 is possible, and 10.0.6.0/22 is not:
> Linux refuses it.
>
> Watch for: a summary covers everything in its range, also a network that is behind another router, or one that nobody
> has. For an exception, there is the longest prefix: a route for one network with `/24` wins over the summary.
>
> Remember: one route can stand for all the networks in its range. The prefix says how far the range reaches.

### Try it (optional)

> The lesson is done when you mend the network in the last step. Run these on r1.
>
> 1. Which way do packets for the next network go? Say it before you ask:
>
>    ```sh
>    ip route get 10.0.8.10
>    ```
>
> 2. r2 has the address 10.0.7.1 on the last of the four networks. Does the summary work in practice?
>
>    ```sh
>    ping -c 1 10.0.7.1
>    ```
>
> 3. Try a summary for the four networks from 10.0.6.0 to 10.0.9.0. What does Linux say?
>
>    ```sh
>    ip route add 10.0.6.0/22 via 10.0.2.2
>    ```

For the reviewer: 1 goes to r3. 3 prints `Error: Invalid prefix for given prefix length.`

### Fix the network and check it (scenario `routes-wide-summary`, fault `summary-22`)

```text
                              ┌── net2 ── r2 ──┬── 10.6.4.0/24
pc ──── net1 ──── r1 ─────────┤   10.6.2.2     └── 10.6.5.0/24
10.6.1.10     10.6.1.1        └── net3 ── r3 ───── 10.6.6.0/24
                                  10.6.3.3
```

> r2 has two networks, and r3 has one. The router's address in each of them ends in 1. The pc reaches 10.6.4.1 and
> 10.6.5.1, but not 10.6.6.1.
>
> **Should work:** on the pc, a ping to each of 10.6.4.1, 10.6.5.1 and 10.6.6.1 gets a reply, and r1 sends packets for each
> whole network to the router that has it.
>
> 1. On the pc, ping r3's network:
>
>    ```sh
>    ping -c 1 10.6.6.1
>    ```
>
> 2. On r1, look at the routes, and ask which one it uses:
>
>    ```sh
>    ip route
>    ip route get 10.6.6.1
>    ```
>
> 3. Mend r1's routes. These commands take a route away, and add one:
>
>    ```text
>    ip route del NETWORK
>    ip route add NETWORK via ADDRESS
>    ```
>
> Then choose **Check**.

The terminal starts on the pc. There, step 1 prints a line that ends with `Time to live exceeded`: r1 sends the packet to r2, and
r2's default route sends it back.

| Check | Must |
|---|---|
| `pc-reaches-lan4`, `pc-reaches-lan5`, `pc-reaches-lan6` | pass |
| `lan4-goes-to-r2`, `lan5-goes-to-r2`, `lan6-goes-to-r3` | pass: r1 uses the right router for three addresses of each network |
| `r1-default-to-r3` | pass (it was right) |
| `lan6-router-goes-to-r3`, `old-summary-is-there` | not needed to pass; they only choose a hint |

There are two right ways: a smaller summary, 10.6.4.0/23, in place of the old one, or a second route, for 10.6.6.0/24
through r3. One route each for 10.6.4.0/24 and 10.6.5.0/24 is right too.

Hints:

| Result | Hint |
|---|---|
| `r1-default-to-r3` fails | r1's default route went to r3, and that was right. Choose **Reset network**, and mend only the routes for the networks in the picture. |
| `lan4-goes-to-r2` or `lan5-goes-to-r2` fails | r1 does not send all packets for 10.6.4.0/24 (or: 10.6.5.0/24) to r2 now. Both networks are behind r2. Which prefix covers two networks, and begins at 4? |
| `lan6-goes-to-r3` passes, but a ping fails | r1's routes are right now. Something else changed on the way: choose **Reset network**, and change only routes on r1. |
| `lan6-router-goes-to-r3` passes | Packets for 10.6.6.1 go to r3 now, but not packets for every address of 10.6.6.0/24. Give the route the whole network, with `/24`. |
| First or second wrong check, or `old-summary-is-there` fails | r1 does not send packets for 10.6.6.1 to r3 yet. On r1, find the route that it uses for this address. Which networks does that route cover, from the first to the last? |
| Later wrong checks | r1's route 10.6.4.0/22 covers 10.6.4.0 to 10.6.7.0, so 10.6.6.0/24 is in it. There are two ways out: a summary that covers only two networks, or one more route with a longer prefix for 10.6.6.0/24, through r3. |

Done: "Lesson 6.4 done. r1 sends each network to the router that has it."

Answer (shown after three wrong checks):

> The summary 10.6.4.0/22 covers four networks, and only two of them are behind r2. On r1, put a smaller one in its place:
>
> ```sh
> ip route del 10.6.4.0/22
> ip route add 10.6.4.0/23 via 10.6.2.2
> ```
>
> Or keep it, and add a route with a longer prefix:
>
> ```sh
> ip route add 10.6.6.0/24 via 10.6.3.3
> ```

Why this fix step is not the example: in the example the summary covers just the networks that r2 has. Here it covers one
too many, and the learner has to work out where it ends.

### Decisions for 6.4

1. **The question is about the last network of the summary.** It is the one furthest from the number that the route shows. An
   address on 10.0.4.0/24 would be right for the wrong reason.
2. **Bits only for the third number.** Lesson 3.2 has shown what a prefix does inside a number. Five short rows are enough to
   see where the six bits change.

---

## Chapter 6 task: Five networks, few routes

### The network (scenario `routes-task`, fault `no-routes`)

```text
             ┌── net1 ── isp            everything else
             │   10.6.1.9
             │
r1 ──────────┼── net2 ── r2 ──── 10.6.8.0/24, 10.6.9.0/24, 10.6.10.0/24, 10.6.12.0/24
             │   10.6.2.2
             │
             └── net3 ── r3 ──── 10.6.11.0/24
                 10.6.3.3
```

Picture: yes. It is the plan that the learner carries out.

> Five networks are behind two routers, and r1 has no route to any of them. It has only its default route, to the
> provider's router, isp.

The terminal starts on r1. The task has two parts.

**Part 1: route five networks**

> Give r1 routes to all five networks, and use as few as you can. Two are enough.
>
> **Done when:** r1 gets a reply from 10.6.8.1, 10.6.9.1, 10.6.10.1, 10.6.11.1 and 10.6.12.1, with no more than two new routes.
> Your routes reach no further than they have to. So packets for 10.6.7.1 and 10.6.16.1, for example, still go to isp.
>
> Where to look: summaries are in 6.4, and exceptions are in 6.1. Write the third numbers side by side first, and mark which
> router has each.

| Check | Must |
|---|---|
| `r1-reaches-lan8` to `r1-reaches-lan12` | pass |
| `lan8-goes-to-r2`, `lan9-goes-to-r2`, `lan10-goes-to-r2`, `lan11-goes-to-r3`, `lan12-goes-to-r2` | pass: the right router for three addresses of each network |
| `default-goes-to-isp`, `others-go-to-isp` | pass: r1 uses isp for addresses that are in none of the networks |
| `two-routes-are-enough` | pass: apart from the default route and its own networks, r1 has at most two routes |

Hints. The second and third are tried for the five networks in order, and NETWORK stands for the first that fits:

| Result | Hint |
|---|---|
| `default-goes-to-isp` fails | r1's default route led to isp, and it does not now. Put it back with `ip route replace default via 10.6.1.9`, and leave it as it is. |
| `lan11-goes-to-r3` fails, and the other four are right | r1 does not send all packets for 10.6.11.0/24 to r3 yet. A summary may cover it as well. Which rule decides when two routes fit? Lesson 6.1 has it. |
| `lanN-goes-to-rM` fails | r1 does not send all packets for NETWORK to ROUTER yet. On r1, run `ip route`. Which line fits this network with the longest prefix, and does it lead to the right router? |
| `others-go-to-isp` fails | All five networks are right, but one route covers more than it has to: packets for some networks below 10.6.8.0, or from 10.6.16.0 on, do not go to isp now. Lesson 6.4 has a table of what each prefix covers. |
| `two-routes-are-enough` fails | Every network goes to the right router, but with more than two routes. Look at r2's third numbers: 8, 9, 10 and 12. One summary can cover them all. It may cover 11 too, because r3's route can have a longer prefix. |
| Any other result | r1's routes are right now, but a ping gets no reply. Something else changed: choose **Reset network**, and add only the two routes on r1. |

Passed: "Right. Part 1 is done. One summary and one exception lead to five networks. The summary also covers 10.6.14.0/24, which nobody has. To
see where a packet for it goes, run this on isp:", with `traceroute -n -q 1 -w 1 -m 6 10.6.14.1` in a block. The trace prints r1 and r2 in turn.

Answer (shown after three wrong checks):

> A summary with `/21` covers eight networks, from 10.6.8.0 to 10.6.15.0. r3's network is the exception, with a longer
> prefix. On r1:
>
> ```sh
> ip route add 10.6.8.0/21 via 10.6.2.2
> ip route add 10.6.11.0/24 via 10.6.3.3
> ```

**Part 2: find a word in the manual**

> One route for several networks can also cover a network that nobody has. When r2 gets a packet for such a network, it has only its
> default route for it, and that one leads back to r1. So the packet goes round in a loop.
>
> r2 can have a route that drops such packets, and tells nobody. It has a word in front of the network, and no router
> after it. The network is the one of your route to r2:
>
> ```text
> ip route add WORD NETWORK
> ```
>
> **Which word stands in place of WORD?**
>
> The answer is in the manual page for `ip route`, which is called `ip-route`. Look for the types of route:
>
> ```sh
> man ip-route
> ```

The learner types one word. The page takes `blackhole`, also in capitals, in quotation marks, with a network after it, and in the whole
command.

| Typed | Reply |
|---|---|
| `black hole` | Almost. Write it as one word. |
| `blackhole` with other words around it | Almost. The right word is in there. Type it alone. |
| `unreachable`, `prohibit` | Not this one. It drops the packets too, but it sends the sender a message. Look for the type that drops them silently. |
| `throw` | Not this one. It ends the search in one list of routes, as if no route was found. Look for the type that drops packets silently. |
| `unicast`, `local`, `broadcast`, `multicast`, `anycast`, `nat` | Not this one. It does not drop packets. Read what the manual says about each type of route. |
| Anything else | Not this one. In the manual, look for the list of route types. One of them drops packets silently. |

Right: "**Right: blackhole.** When part 1 is done, add the route on r2. Then run this on isp:", with
`traceroute -n -q 1 -w 1 -m 6 10.6.14.1` in a block. "The loop is gone. r2's own networks still work, because their prefixes are
longer. Routers that give out a summary often have such a route."

Answer (shown after three wrong tries): "The word is `blackhole`."

Done: "Chapter 6 done. Two routes lead to five networks, and you found the word for a route that drops packets."

### Decisions for the task

1. **The networks do not fill the summary.** With four networks side by side the learner would repeat 6.4. Here a network of
   r3 lies between those of r2, so the task needs the summary and the longest prefix together.
2. **The number of routes is given.** The plan says "as few routes as possible". The learner cannot know when the smallest number
   is reached, so the page says that two are enough. Which two is the task.
3. **The page does not name the summary.** Part 2 stands on the same page, so it speaks only of a network that nobody has. The address
   to try, 10.6.14.1, comes when part 1 is done.
4. **Part 2 goes on from part 1.** The summary covers networks that nobody has, and that makes the loop of 6.3. A `blackhole` route
   for the summary is what people use against it on real routers.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `ip link set INTERFACE down` | Turns an interface off, and `up` turns it on. Routes through it go when it is off. | `man ip-link` | [ip-link(8)](https://manpages.debian.org/bookworm/iproute2/ip-link.8.en.html) |
| `ip route get ADDRESS` | Shows the one route that this host would use for an address. It sends nothing. | `man ip-route` | [ip-route(8)](https://manpages.debian.org/bookworm/iproute2/ip-route.8.en.html) |
| `ip route del NETWORK` | Takes a route away. With `via ADDRESS` after it, it takes the one through that router. | `man ip-route` | the same page |
| `ip route add NETWORK via ADDRESS metric NUMBER` | Adds a route with a metric. Among routes with the same prefix, the lowest metric is used. | `man ip-route` | the same page |
| `ip route replace NETWORK via ADDRESS` | Changes the route for a network, or adds it when there is none. | `man ip-route` | the same page |
| `traceroute -n -m 6 ADDRESS` | Shows the routers on the way, and gives up after line 6. | `man traceroute` | [traceroute(1)](https://manpages.debian.org/bookworm/traceroute/traceroute.db.1.en.html) |

The course has these pages already. In the task, the panel does not name the word.

---

## The pages

`site/lessons/6-1/` to `6-4/` and `6-task/`, with `site/chapters/routing-tables/`. They follow the text above. Commands with spaces stand
in blocks, as the shared guide asks, so some sentences say "look at the routes" where a hint here names the command. Every network of the
chapter is built in the page; the saved machine starts with chapter 1's.

`tests/chapter6-browser.cjs` does each lesson from the guess to the done mark in Chromium, with the real hosts. On each network to fix
it first runs commands of the example, and the first Check still fails. It runs 6.1 and 6.3 again after Try it has taken a route away, types
right and wrong words in the task, and checks that the page does not show the summary or the word before the learner has found them.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), built with
`spike/v86/guest/build-min.sh` and with the scenarios compiled by `course-and-lab-shared/platform/scenario`. This runs every
command below and compares the result:

```sh
node bench/first-network.mjs --steps ./routing-tables-steps.mjs
```

Of its 204 steps, 203 say what they expect, and each of those gave it. Each section had a guest of its own. The outputs quoted in the lessons come from these runs or an earlier one of the same commands in the
same guest. Times change from run to run.

**The example is not the answer (issue #20).** For 6.1 to 6.4, the steps file runs the example's command and the Try it commands on
every host of the network to fix, and then the checks. The result was the same as before each time.

- **6.1** With the default route, a `/16` and a `/24` that all fit, `ip route get` names the `/24`; without it the `/16`. In the network to
  fix, r3 answers the pc's ping with `Destination Net Unreachable`. Accepted: the old route taken away, or changed to r2. Refused: the
  default route changed; a route with `/32` for the server alone, with the old route still there.
- **6.2** All three probes go through the route with metric 100. With the link off, its routes go, and the trace goes through r3; with
  the link on again, only the route for the link's own network comes back. `ip route replace` with another metric adds a route, and a
  route without a metric comes first. Accepted: metric 200 for mobile; metric 10 for fibre. Refused: no backup; a second route
  through mobile with metric 200 while the one with 50 is still there; a route for the server's network alone.
- **6.3** The trace prints r1 and r2 in turn, and ping prints `Time to live exceeded`. Without r2's default route, r2 answers
  `Destination Net Unreachable`. In the network to fix, r2 and r3 take turns. Accepted: the route changed to r4; a default route through r4 in
  its place. Refused: the route taken away; a route for the server alone, with the old route and without it; r2's route taken away.
- **6.4** 10.0.7.10 goes to r2 and 10.0.8.10 to r3. Linux refuses 10.0.6.0/22. In the network to fix, the pc's ping to 10.6.6.1 goes round
  between r1 and r2. Accepted: 10.6.4.0/23 in place of the `/22`; a route for 10.6.6.0/24 through r3 beside it. Refused: the `/23`
  beside the `/22`; no summary at all; a `/21`; a changed default route.
- **Task** The two routes of the answer pass all 13 checks. Refused: five routes; a `/20` from 10.6.0.0; a changed default route.
  With the two routes, a trace from isp to 10.6.14.1 prints r1 and r2 in turn. With the `blackhole` route on r2 it prints r1 and then stars, and
  10.6.12.1 still answers. `unreachable` and `prohibit` drop the packet too, and ping prints a message from r2.

**In the guest.** No package, program or kernel module is new. The nine networks are in `scenarios/`. With the largest one up, the
guest uses 49 of 95 MB.

**The manual pages.** Read in the course's own set: ip-route(8) has the types of route, with "Packets are discarded silently" for
`blackhole`, and it says that routes with a lower preference value, the metric, are preferred.

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- Nothing was run on a real phone. No learner has tried the text.
