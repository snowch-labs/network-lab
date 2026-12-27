# Chapter 5: Routers and forwarding

Draft, for the owner's review. Written in the shared lesson form (read and guess, run it, what
happened, fix one fault and check it), as C Foundry's `docs/lesson-form-draft.md` is. The networks
are scenarios in the shared format, in `scenarios/`. Every command and output below was run in a real
guest: see "What I verified" in each lesson and at the end.

**Relies on:** addresses, `ip addr` and `ip addr add` (1.1), ping and its output, including `ttl`
(1.2), a link that is down (1.4), reading a manual page (2.1), tcpdump (2.4), prefixes and "same subnet or
through a router?" (3.1, 3.4).

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 5.1 A router joins two networks | Yes, 3 choices | A router has one address, like a host, or none, like a switch | The router has no address on one of its three networks |
| 5.2 The default gateway | Yes, 3 choices | The gateway can be any address of the router, even one on another network | pc-2 has no gateway, and must get the right one of the router's three addresses |
| 5.3 traceroute shows each router on the way | Yes, 3 choices | The sending host is listed, or the destination is not | A route on r2 sends traffic the long way round |
| **5.4 Why can't r1 reach r4?** | Yes, 3 choices | A router that does not forward cannot even answer for itself | r3 has every route but does not forward |
| 5.5 When only one side has a route | Yes, 3 choices | A route there is enough for ping to work | r3 has no route back to r1's network |
| Chapter 5 task | No (checked task) | — | No gateways, no routes, and one router that does not forward |

Commands this chapter teaches, in order: `ip route` (5.1), `ip route add` and `ip route replace`
(5.2), `traceroute` (5.3), `sysctl` (5.4). `ping` and `ip addr` come from chapter 1.

Each lesson's idea in one sentence:

- **5.1** A router has an address on each network it joins.
- **5.2** A host sends everything for other networks to its gateway, which must be on its own network.
- **5.3** traceroute lists each router on the way, and then the destination.
- **5.4** A router passes packets on only when forwarding is on.
- **5.5** A reply needs a route of its own.

How to read this draft: in 5.1, 5.2, 5.3, 5.5 and the task, quoted text (`>`) is what the learner
reads. On the page, a command with arguments gets a block of its own, as the shared guide asks; the
tables here keep it in the sentence to save space. Hints are tried from the top, and the first one
that fits is shown.

---

## 5.1 A router joins two networks

### The example network (scenario `two-lans`)

Before the guess, the picture shows the router with a question mark on each side:

```text
pc-a ──── lan-a ──── router ──── lan-b ──── pc-b
10.0.1.10            ?    ?            10.0.2.10
```

Picture: yes. The question is about what stands at the router's two links, so the learner has to see
that it has two. The router's addresses are left out, because they are the answer. After the run, the
picture shows them.

Text before the choices:

> Two networks, lan-a and lan-b, and a **router** between them. A router is a host with a link to more
> than one network, and it passes packets from one to the other. Its links are called `eth0` (to lan-a)
> and `eth1` (to lan-b).
>
> Below, **Run** lists the router's addresses.

The command, on the router:

```sh
ip addr
```

### Prediction

**Which addresses does the router have on `eth0` and `eth1`?** (Leave out `lo`, the router itself.)

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | `eth0` has 10.0.1.1, and `eth1` has none | "One machine, one address." The learner expects the router to be like pc-a. |
| B (answer) | `eth0` has 10.0.1.1, and `eth1` has 10.0.2.1 | — |
| C | `eth0` and `eth1` have no address | "A router only passes packets on." The learner takes the router for a switch, which needs no address to do its work (chapter 4). |

Feedback after the run:

- **A:** Not right. The router has an address on `eth1` as well. Without it, no host on lan-b could send anything to the router.
- **B:** Right. The router is a member of both networks, so it has an address on each.
- **C:** Not right. A switch needs no address, because hosts never send to it. Hosts do send to a router, so it needs an address on each network.
- **No guess:** Answer: B. The router is a member of both networks, so it has an address on each.

### What happened

Output (verified). The page marks the two lines that begin with `inet 10.`:

```text
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000
    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00
    inet 127.0.0.1/8 scope host lo
       valid_lft forever preferred_lft forever
    inet6 ::1/128 scope host 
       valid_lft forever preferred_lft forever
2: eth0@if5: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP group default qlen 1000
    link/ether 3e:34:99:99:b6:ac brd ff:ff:ff:ff:ff:ff link-netnsid 0
    inet 10.0.1.1/24 scope global eth0
       valid_lft forever preferred_lft forever
    inet6 fe80::3c34:99ff:fe99:b6ac/64 scope link 
       valid_lft forever preferred_lft forever
3: eth1@if6: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP group default qlen 1000
    link/ether 16:89:89:ec:96:ff brd ff:ff:ff:ff:ff:ff link-netnsid 0
    inet 10.0.2.1/24 scope global eth1
       valid_lft forever preferred_lft forever
    inet6 fe80::1489:89ff:feec:96ff/64 scope link 
       valid_lft forever preferred_lft forever
```

> The router has one address on each network it joins: `10.0.1.1` on lan-a and `10.0.2.1` on lan-b.
> A host sends straight only to addresses on its own network. So pc-a uses `10.0.1.1` for the router,
> and pc-b uses `10.0.2.1`.
>
> **How the router knows where to send.** Every host has a list of **routes**: which network is
> reached which way. This command prints the list:
>
> ```sh
> ip route
> ```
>
> On the router it prints two lines:

```text
10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.1 
10.0.2.0/24 dev eth1 proto kernel scope link src 10.0.2.1
```

> Read the first line from left to right:
>
> - `10.0.1.0/24` is the network the route is for: every address that begins with 10.0.1.
> - `dev eth0` is the interface that leads there. *Dev* is short for device.
> - `proto kernel` says who added the route. Linux did it by itself, when `eth0` got its address.
> - `scope link` means that the network is right there on the link, with no other router in between.
> - `src 10.0.1.1` is the address the router sends from when it uses this route.
>
> So an address does two things for a router. Hosts can send to it, and the router knows that
> network.
>
> Watch for: the two addresses belong to one router, but they are on different networks. A router with
> three networks has three addresses, and so on.
>
> Remember: a router has an address on each network it joins.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Choose the tab **pc-a** and run `ip addr`. How many addresses does pc-a have, leaving out `lo`?
> 2. On pc-a, run `ip route`. One line you can read already. The other begins with `default`, and
>    lesson 5.2 explains it.

For the reviewer: pc-a has one address, `10.0.1.10`. Its routes are `default via 10.0.1.1 dev eth0` and
`10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.10`.

### Fix the network and check it (scenario `three-lans`, fault `router-no-net3-address`)

```text
pc-1 ──── net1 ──── eth0 router eth2 ──── net3 ──── pc-3
10.1.1.10       10.1.1.1   │   10.1.3.1         10.1.3.10
                          eth1
                        10.1.2.1
                           │
                          net2
                           │
                          pc-2
                        10.1.2.10
```

> This router joins three networks. The picture shows the address that each interface should have, but
> one of the router's addresses is missing. So pc-3 cannot reach pc-1.
>
> **Should work:** on pc-3, `ping -c 1 10.1.1.10` gets a reply.
>
> Find the interface that has no address, and give it the one in the picture. This is the command, with
> your own values in place of the words in capitals:
>
> ```text
> ip addr add ADDRESS/24 dev INTERFACE
> ```
>
> Then choose **Check**.

The terminal starts on pc-3. The learner can change tabs and run any command.

The check runs these scenario checks:

| Check | Must |
|---|---|
| `pc-3-reaches-pc-1` | pass: pc-3 gets a reply from pc-1 |
| `net3-address-has-prefix` | pass: `eth2` on the router has `10.1.3.1/24` |
| `router-keeps-net1-net2` | pass: the router still has its other two addresses |
| `router-has-net3-address`, `net3-address-on-eth2` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `router-keeps-net1-net2` fails | The router's addresses on net1 and net2 were right, and one of them has changed. Choose **Reset network**, and only add the missing address. |
| `net3-address-has-prefix` passes, but `pc-3-reaches-pc-1` fails | The router has all three addresses now. Something else changed on the way: choose **Reset network**, and only add the missing address. |
| `net3-address-on-eth2` passes, but `net3-address-has-prefix` fails | The address is on the right interface, but without `/24`: `ip addr` on the router shows `10.1.3.1` with another number after it. Run your command again, with `/24` straight after the address. |
| `router-has-net3-address` passes, but `net3-address-on-eth2` fails | The router has 10.1.3.1 now, but not on the interface that leads to net3. Choose **Reset network**, and find that interface in the picture. |
| Any other result | On the router, run `ip addr` and compare the `inet` line of each interface with the picture. At one interface they do not match. |

Done: "Lesson 5.1 done. The router has an address on net3 again, so pc-3 can send to it, and the router
can send to pc-3."

Answer (shown after three wrong checks):

> On the router, `eth2` has no `inet` line. It leads to net3, where the router should have 10.1.3.1:
>
> ```sh
> ip addr add 10.1.3.1/24 dev eth2
> ```

Why this fix step is not the example: the example only shows addresses and routes. This network has
three links and other addresses, and the learner has to find which address is missing.

### Owner decisions for 5.1

1. **Another fault than the plan's.** The plan had "pc-b has no gateway". Mending that needs
   `ip route add`, which 5.2 teaches, and it is 5.2's own idea. A router with a missing address tests
   this lesson's idea, and needs only a command from 1.1.
2. **The full output of `ip addr` again.** It has 18 lines, and two matter. The page marks them, as
   lesson 1.1 does.

### What I verified in 5.1

- `two-lans` without a fault: the two outputs above are from this run, and all four checks pass.
- `three-lans` with the fault: pc-3's ping prints `From 10.1.3.10 icmp_seq=1 Destination Host
  Unreachable` and `1 packets transmitted, 0 received, +1 errors, 100% packet loss`. On the router,
  `eth2` has no `inet` line. Only `router-keeps-net1-net2` passes.
- After `ip addr add 10.1.3.1/24 dev eth2`, all five checks pass and pc-3 gets a reply.
- Wrong tries: the address without `/24` fails only `net3-address-has-prefix` and the ping. The address
  on `eth1` passes `router-has-net3-address` and fails `net3-address-on-eth2`. The addresses 10.1.3.10 and
  10.1.3.2 on `eth2`, and the example's 10.0.2.1 on `eth1`, get the last hint. Adding the right address
  after the one without `/24` passes.

---

## 5.2 The default gateway

### The example network (scenario `two-lans`, fault `pc-a-no-gateway`)

```text
pc-a ──── lan-a ──── router ──── lan-b ──── pc-b
10.0.1.10       10.0.1.1  10.0.2.1       10.0.2.10
```

Picture: yes. The question is about which of the router's two addresses pc-a can use, so both must be
in view, each beside its network.

Text before the choices:

> pc-a wants to send to pc-b, which is on another network. For that it needs a **default gateway**: the
> router that takes its packets for all other networks. pc-a has none yet, and the command below sets one.
>
> In it, `default` means every address that has no route of its own, and `via` means *through*.
> **Run** runs it on pc-a.

The command, on pc-a:

```sh
ip route add default via 10.0.2.1
```

### Prediction

**`10.0.2.1` is the router's address on lan-b. What does the command do on pc-a?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | It prints nothing. The gateway is set, and pc-a can reach pc-b. | "Both addresses are the router's, so either will do." |
| B | It prints nothing. The gateway is set, but pc-a cannot reach pc-b. | "Linux stores what I type, and I find out later." |
| C (answer) | It prints `Error: Nexthop has invalid gateway.` | — |

Feedback after the run:

- **A:** Not right. It is the router's address, but on lan-b, and pc-a can hand packets only to an address on its own network, lan-a.
- **B:** Not right. pc-a could not have used this gateway, but Linux checks that at once, and refuses the command.
- **C:** Right. A gateway must be on the host's own network. `10.0.2.1` is on lan-b, so Linux refuses it.
- **No guess:** Answer: C. A gateway must be on the host's own network. `10.0.2.1` is on lan-b, so Linux refuses it.

### What happened

Output (verified):

```text
Error: Nexthop has invalid gateway.
```

> *Nexthop* is the next stop on a packet's way. Here it means the gateway.
>
> **Why the gateway must be on the host's own network.** pc-a hands the packet to the gateway over its
> own link, and that link reaches only lan-a. To reach `10.0.2.1`, pc-a would need a router first, and
> the router is what it is trying to set.
>
> The router's other address, `10.0.1.1`, is on lan-a. With that one, the command works, and prints
> nothing:
>
> ```sh
> ip route add default via 10.0.1.1
> ```
>
> `ip route` then prints pc-a's two routes:

```text
default via 10.0.1.1 dev eth0 
10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.10
```

> For each packet, pc-a looks at the address it is for:
>
> - An address on `10.0.1.0/24` is on pc-a's own network. pc-a sends straight to it.
> - Any other address goes to `10.0.1.1`, the gateway, which passes it on.
>
> **To change a gateway, use `replace`.** A second `add` prints `RTNETLINK answers: File exists`, because
> there is a default route already. With `replace` in place of `add`, the new gateway takes the place of
> the old one. It also works when there is none.
>
> Watch for: Linux checks that the gateway's address is on the host's own network, but not that a router
> has it. No host here has 10.0.1.99, and Linux accepts it as a gateway without a word. The fault shows
> only when you ping pc-b:

```text
From 10.0.1.10 icmp_seq=1 Destination Host Unreachable
```

> That is pc-a itself, `10.0.1.10`, saying that its gateway does not answer.
>
> Remember: the gateway is the router's address on the host's own network.

### Try it (optional)

> The lesson is done when you mend the network in the last step. Run these on pc-a.
>
> 1. Set the right gateway, look at the routes, and ping pc-b:
>
>    ```sh
>    ip route add default via 10.0.1.1
>    ip route
>    ping -c 1 10.0.2.10
>    ```
>
> 2. Change the gateway to an address that no host has, and ping again. Which host sends the message that
>    begins with `From`?
>
>    ```sh
>    ip route replace default via 10.0.1.99
>    ping -c 1 10.0.2.10
>    ```
>
> 3. Reload this page to put the example back.

### Fix the network and check it (scenario `three-lans`, fault `pc-2-no-gateway`)

```text
pc-1 ──── net1 ──── eth0 router eth2 ──── net3 ──── pc-3
10.1.1.10       10.1.1.1   │   10.1.3.1         10.1.3.10
                          eth1
                        10.1.2.1
                           │
                          net2
                           │
                          pc-2
                        10.1.2.10
```

> Every address in this network is right, and the router passes packets on. But pc-2 reaches no other
> network: it has no gateway.
>
> **Should work:** on pc-2, `ping -c 1 10.1.1.10` and `ping -c 1 10.1.3.10` each get a reply.
>
> Give pc-2 its gateway, then choose **Check**.

The terminal starts on pc-2.

| Check | Must |
|---|---|
| `pc-2-reaches-pc-1` | pass |
| `pc-2-reaches-pc-3` | pass |
| `pc-2-has-default-route`, `pc-2-sends-to-router` | not needed to pass; they only choose a hint |

A learner who gives pc-2 one route to net1 and one to net3, both through 10.1.2.1, passes too. Both
pings work, which is the goal.

Hints:

| Result | Hint |
|---|---|
| `pc-2-sends-to-router` passes, but a ping fails | pc-2's gateway is right now. Something else changed on the way: choose **Reset network**, and give only pc-2 a gateway. |
| `pc-2-has-default-route` passes, but `pc-2-sends-to-router` fails | pc-2 has a gateway now, but it is not the router. On pc-2, run `ip route` and compare the address after `via` with the picture. To change it, use `replace` in place of `add`. |
| One of the two pings passes, and `pc-2-has-default-route` fails | pc-2 has a way to one network now, but not to the other. A route for `default` covers both. |
| Any other result | On pc-2, run `ip route`. No line sends `default` through the router yet. The router has three addresses. Which one is on pc-2's own network? If a line begins with `default` already, use `replace` in place of `add`. |

Done: "Lesson 5.2 done. pc-2 sends everything for other networks to 10.1.2.1, the router's address on
its own network."

Answer (shown after three wrong checks):

> pc-2 is on net2, where the router has the address 10.1.2.1. On pc-2:
>
> ```sh
> ip route add default via 10.1.2.1
> ```
>
> If pc-2 already has another gateway, use `replace` in place of `add`.

Why this fix step is not the example: the addresses are others, and the router has three. The gateways
of the example, right and wrong, are refused on every host here.

### Owner decisions for 5.2

1. **The gateway is missing, and not wrong.** The plan had a gateway "on the wrong network". The example
   shows that Linux refuses exactly that, so a host can hardly be in that state. The learner still has to
   choose the right one of three router addresses, and gets this lesson's error for the other two.
2. **Choices A and B are sentences, and not output.** Both would print nothing, so output alone cannot
   tell them apart.

### What I verified in 5.2

- `two-lans` with `pc-a-no-gateway`: the error above, with exit status 2, and no new route. With
  `10.0.1.1` the command prints nothing, `ip route` prints the two lines above, and pc-b replies. A second
  `add` prints `RTNETLINK answers: File exists`. With `replace` and 10.0.1.99, the command prints nothing
  and ping prints the `From` line above and `1 packets transmitted, 0 received, +1 errors, 100% packet
  loss`. With `replace` and 10.0.1.1, pc-b replies again.
- `three-lans` with `pc-2-no-gateway`: ping prints `ping: connect: Network is unreachable`, and
  `ip route` prints only `10.1.2.0/24 dev eth0 proto kernel scope link src 10.1.2.10`. All four checks
  fail. After the fix all four pass.
- Wrong tries: 10.1.1.1 gives the error of this lesson. pc-2's own address, 10.1.2.10, is accepted, and
  only `pc-2-has-default-route` passes. With one more route, to net1, `pc-2-reaches-pc-1` passes and
  `pc-2-reaches-pc-3` fails.
- The gateways 10.0.2.1, 10.0.1.1 and 10.0.1.99 of the example, with `add` and with `replace`, on all four
  hosts: the error each time, and no check passes.

---

## 5.3 traceroute shows each router on the way

### The example network (scenario `r1-to-r4`, no fault)

```text
r1 ──── net12 ──── r2 ──── net23 ──── r3 ──── net34 ──── r4
10.0.12.1      .2       10.0.23.2     .3      10.0.34.3      .4
```

Picture: yes. The answer is a list of addresses, and the learner matches each one to a router.

Text before the choices:

> `traceroute` shows the way that packets take to another host. It prints numbered lines, one after the
> other, along the way.
>
> The options keep the output short: addresses in place of names, and one time on each line. **Run**
> traces the way from r1 to r4.

The command, on r1:

```sh
traceroute -n -q 1 -w 1 10.0.34.4
```

### Prediction

**Which numbered lines does it print?** (The times are left out.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `1 10.0.12.2`, `2 10.0.23.3` | "It lists routers, so it stops before the destination." |
| B (answer) | `1 10.0.12.2`, `2 10.0.23.3`, `3 10.0.34.4` | — |
| C | `1 10.0.12.1`, `2 10.0.12.2`, `3 10.0.23.3`, `4 10.0.34.4` | "The way starts at r1, so r1 is line 1." |

Feedback after the run:

- **A:** Not right. The last line is the destination itself, r4. That line shows that the packets got there.
- **B:** Right. Each line is a host that answered r1: the two routers on the way, and then r4.
- **C:** Not right. Each line is a host that answered r1. r1 is the one asking, so it is not in the list.
- **No guess:** Answer: B. Each line is a host that answered r1: the two routers on the way, and then r4.

### What happened

Output (verified):

```text
traceroute to 10.0.34.4 (10.0.34.4), 30 hops max, 60 byte packets
 1  10.0.12.2  1.600 ms
 2  10.0.23.3  2.000 ms
 3  10.0.34.4  2.557 ms
```

> **How it finds the routers.** Every packet carries a number called the **TTL**, short for *time to
> live*. Each router that passes the packet on takes one off. A router that gets to 0 drops the packet,
> and tells the sender: *time exceeded*. This stops a lost packet from going round for ever.
>
> traceroute uses this on purpose. It sends small test packets, called probes:
>
> 1. A probe with TTL 1. r2 takes one off, gets to 0, drops it, and tells r1. That is line 1.
> 2. A probe with TTL 2. r2 passes it on, r3 gets to 0, and r3 tells r1. That is line 2.
> 3. A probe with TTL 3. It reaches r4. The probe is for r4 itself, so r4 answers in another way, and
>    traceroute knows that it has arrived. That is line 3.
>
> **The first line** says what traceroute is about to do:
>
> - `10.0.34.4 (10.0.34.4)` is what you typed, and then its address.
> - `30 hops max` means that it gives up after line 30. A *hop* is one step on the way, from one router
>   to the next.
> - `60 byte packets` is the size of each probe.
>
> **Each numbered line** has three parts:
>
> - The number is the probe's TTL: how many steps away the host is.
> - The address is the one that the answer came from. A router has several, and it answers from the one
>   on the link that leads back to r1. So r2 shows as `10.0.12.2`, and not as `10.0.23.2`.
> - The time is the round trip in milliseconds: the probe there, and the answer back. Each line is a
>   probe of its own, so a later line can have a shorter time.
>
> **A star means no answer.** When nothing comes back in time, the line has a `*` in place of the address
> and the time.
>
> **The options:**
>
> | Option | What it does | Without it |
> |---|---|---|
> | `-n` | Shows addresses only | It looks for a name for each address |
> | `-q 1` | Sends one probe for each line | Three probes, so three times on a line |
> | `-w 1` | Waits at most one second for an answer | It can wait up to five seconds |
> | `-m 4` | Gives up after line 4 | It gives up after line 30 |
>
> Watch for: if you run traceroute again within a second, the last lines can be stars, even when nothing
> is wrong. A Linux host limits how often it sends these answers. Wait a moment, and run it again.
>
> Remember: line 1 is the first router, and the last line is the destination. The sender is not in the
> list.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Choose the tab **r4** and trace the way back to r1. Before you run it, say which three addresses you
>    expect.
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.0.12.1
>    ```
>
> 2. On r1, run traceroute without options. What is new on each line?
>
>    ```sh
>    traceroute 10.0.34.4
>    ```
>
> 3. On r1, run `ping -c 1 10.0.34.4` and find `ttl` in the reply. r4 sent it with 64. How many routers
>    took one off?

For the reviewer: 1 prints `10.0.34.3`, `10.0.23.2`, `10.0.12.1`. 2 prints a name before each address, such
as `r2 (10.0.12.2)`, and three times. 3 prints `ttl=62`: r3 and r2.

### Fix the network and check it (scenario `long-way-round`, fault `r2-goes-through-r4`)

```text
r1 ──── net12 ──── r2 ──────── net23 ──────── r3 ──── net35 ──── r5
10.0.12.1      .2  │ 10.0.23.2            .3  │ 10.0.35.3       .5
                 net24                      net34
        10.0.24.2  │                          │  10.0.34.3
                   └────────── r4 ────────────┘
                      10.0.24.4  10.0.34.4
```

> r2 and r3 are joined directly. There is also a longer way between them, through r4. Packets from r1 to
> r5 should go straight from r2 to r3, but they take the longer way. One route on one router is wrong.
>
> **Should work:** a trace from r1 to 10.0.35.5 has three lines: r2, r3 and r5.
>
> 1. On r1, trace the way to 10.0.35.5, and follow the lines in the picture.
> 2. Find the router that sends the packets the wrong way, and look at its routes with `ip route`.
> 3. Change the wrong route. This works like changing a gateway, with the network in place of `default`:
>
>    ```text
>    ip route replace NETWORK via ADDRESS
>    ```
>
>    Write the network as `ip route` shows it, with `/24`.
>
> Then choose **Check**.

The terminal starts on r1.

| Check | Must |
|---|---|
| `path-is-short` | pass: the trace from r1 to r5 is r2, r3, r5 |
| `reaches-r5` | pass: r1 gets a reply from r5 |
| `r2-has-route-to-r5`, `r2-sends-to-r3` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r2-has-route-to-r5` fails | r2 has no route to r5's network through another router now. Set one on r2, with `replace`. After `via` goes the address of the router that r2 should send to. |
| `r2-sends-to-r3` passes, but another check fails | r2 sends packets for r5 straight to r3 now. Something else changed: choose **Reset network**, and change only one route. |
| `reaches-r5` fails | r1 could reach r5 before, and now it cannot. Choose **Reset network**, and change only the one wrong route. |
| Any other result | On r1, run `traceroute -n -q 1 -w 1 10.0.35.5`. Find the first line with a router that should not be there. The router on the line above sent the packet to it. |

Done: "Lesson 5.3 done. r2 sends packets for r5 straight to r3 again, one router fewer."

Answer (shown after three wrong checks):

> The trace shows r2, then r4 (10.0.24.4). So r2 sends the packets to r4, and its route to r5's network is
> wrong. On r2:
>
> ```sh
> ip route replace 10.0.35.0/24 via 10.0.23.3
> ```

Why this fix step is not the example: nothing is wrong in the example, and its commands only look. Here
the learner reads a trace that is too long, and the wrong route is on the router before the first
unexpected line. ping works all the time, so only traceroute shows the fault.

### Owner decisions for 5.3

1. **`ip route replace NETWORK via ADDRESS` in the fix step.** 5.2 teaches `replace` with `default`. The
   form with a network is new, so the fix step shows it.
2. **The limit on answers.** Linux sends these ICMP answers in a short burst, and then one a second. A
   second trace within a second printed 16 lines of `*` before r4. The lesson warns about it in two
   sentences, because a real network does the same. The alternative is to turn the limit off in the lab
   (`net.ipv4.icmp_ratelimit=0`). The check waits a second, and sends one probe at a time, so a trace just
   before it cannot make it fail.

### What I verified in 5.3

- `r1-to-r4` without a fault: the output above, and all eight checks pass. The outputs of "Try it" are as
  the reviewer's note says. `-m 2` prints lines 1 and 2, and `2 hops max` in the first line.
- Three traces straight after one another: the first is right. The second and the third have `*` on lines 3
  to 18, and `10.0.34.4` on line 19. After a pause of one second the trace is right again.
- `long-way-round` with the fault: ping gets a reply with `ttl=62`, with and without the fault. The
  trace prints:

  ```text
  traceroute to 10.0.35.5 (10.0.35.5), 30 hops max, 60 byte packets
   1  10.0.12.2  0.900 ms
   2  10.0.24.4  1.100 ms
   3  10.0.23.3  1.460 ms
   4  10.0.35.5  13.250 ms
  ```

  On r2, `ip route` has the line `10.0.35.0/24 via 10.0.24.4 dev eth2`.
- After the fix the trace is `10.0.12.2`, `10.0.23.3`, `10.0.35.5`, and all four checks pass, also when the
  learner's own trace ran just before the check.
- Wrong tries: `add` in place of `replace` prints `RTNETLINK answers: File exists`. Deleting the route gives
  the first hint, and adding the right one then passes. A `default` route on r2 through r3, and a changed
  route on r3, get the last hint. A changed route on r4 that sends packets back to r2 gives the third hint.

---

## 5.4 Why can't r1 reach r4?

### The example network (scenario `r2-not-forwarding`)

```text
r1 ──── net12 ──── r2 ──── net23 ──── r3
10.0.12.1      .2       10.0.23.2      .3
```

Picture: yes. The three routers in a line, with each address beside its interface. The lesson's
question is about which address belongs to which router, and that is far easier to see than to read.

Text before the choices (two short things, as the lesson form allows):

> A router is a host that passes packets on from one network to the next. Linux does that only when
> **forwarding** is on, and here it is off on r2. r2 still has an address on each network.
>
> Choose the tab **r1**, then **Run**. r1 sends three pings to `10.0.23.2`.

The command, on r1:

```sh
ping -c 3 10.0.23.2
```

### Prediction

**What does `ping` print on r1?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `3 packets transmitted, 0 received, 100% packet loss` | "r2 does not forward, so nothing gets past r2." The learner treats `10.0.23.2` as being beyond r2, because it is on the far network. |
| B | `ping: connect: Network is unreachable` | "r1 is not on net23, so r1 cannot send there." The learner forgets that r1 has a default gateway (5.2). |
| C (answer) | `3 packets transmitted, 3 received, 0% packet loss` | — |

Feedback after the run:

- **A:** Not right. `10.0.23.2` is r2's own address. A packet for r2 is delivered on r2, so r2 never has to forward it.
- **B:** Not right. r1 sends anything that is not on net12 to its gateway, r2. The packet leaves; the question is what r2 does with it.
- **C:** Right. The packet is addressed to r2 itself, so r2 answers. Forwarding only matters for packets that are for someone else.
- **No guess:** Answer: C. The packet is addressed to r2 itself, so r2 answers even though it does not forward.

### What happened

Output (verified):

```text
PING 10.0.23.2 (10.0.23.2) 56(84) bytes of data.
64 bytes from 10.0.23.2: icmp_seq=1 ttl=64 time=2.68 ms
64 bytes from 10.0.23.2: icmp_seq=2 ttl=64 time=0.650 ms
64 bytes from 10.0.23.2: icmp_seq=3 ttl=64 time=0.551 ms

--- 10.0.23.2 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2003ms
```

A router gets two kinds of packet:

- **For itself.** The destination is one of its own addresses, on any of its interfaces. It answers. `10.0.23.2` is one of r2's addresses, so r2 answers, even though that address is on the far network.
- **For someone else.** It forwards the packet, if forwarding is on. If forwarding is off, it drops the packet without a word.

So a ping to r3 (`10.0.23.3`) gets nothing back, because that packet would have to be forwarded.

The reply's `ttl=64` says the same thing: no router passed it on, so nothing took one off its starting
value of 64. (Chapter 7 uses this to count routers.)

Forwarding is a setting of the kernel. `sysctl` reads it: on r2, `sysctl net.ipv4.ip_forward` prints
`net.ipv4.ip_forward = 0`. 1 means on.

Watch for: a router that does not forward does not show up in `traceroute` either. It drops the probe
before it would send the "time exceeded" reply that traceroute lists. So **the first `*` is the router
that drops the packet**, not the one after it.

Remember: a router answers packets for its own addresses even when forwarding is off; only packets for
other hosts need forwarding.

### Try it (optional)

The lesson is done when you mend the network in the last step.

1. On r1, run `ping -c 3 -W 1 10.0.23.3`. Which router should answer, and why does nothing come back?
2. On r2, run `sysctl net.ipv4.ip_forward`. Then turn forwarding on with `sysctl -w net.ipv4.ip_forward=1`, and ping r3 from r1 again.
3. Choose **Reset network** to put the example back.

### Fix the network and check it (scenario `r1-to-r4`, fault `r3-not-forwarding`)

```text
r1 ──── net12 ──── r2 ──── net23 ──── r3 ──── net34 ──── r4
10.0.12.1      .2       10.0.23.2     .3      10.0.34.3      .4
```

> r1 cannot reach r4. Every router has the routes it needs, and r1's route must stay as it is. One
> setting on one router is wrong.
>
> **Should work:** on r1, `ping -c 1 10.0.34.4` gets a reply.
>
> Find the router and fix it, then choose **Check**.

The terminal starts on r1. The learner can change tabs and run any command.

The check runs these scenario checks:

| Check | Must |
|---|---|
| `reaches-r4` | pass: r1 gets a reply from r4 |
| `r1-route-unchanged` | pass: r1 still sends everything to r2 (no new route that goes round the problem) |
| `r3-forwards` | pass |
| `r2-forwards` | pass (still on) |

Hints, chosen by which checks pass (a hint shows only when the whole result fits it):

| Result | Hint |
|---|---|
| Nothing changed yet (`r3-forwards` fails, `r2-forwards` passes) | Run `traceroute -n -q 1 -w 1 -m 4 10.0.34.4` on r1. The first `*` is the router that drops the packet. |
| The learner turned forwarding off on r2 as well (`r2-forwards` fails) | r2 was forwarding, and now it is not. Run `sysctl -w net.ipv4.ip_forward=1` on r2 to put it back, then look further along the line. |
| `r1-route-unchanged` fails | r1's route changed. The fault is not on r1: choose Reset network and look at the routers between r1 and r4. |
| `r3-forwards` passes but `reaches-r4` fails | r3 forwards now. Something else changed on the way: choose Reset network and change only one setting. |
| Any other result | One router between r1 and r4 is not passing packets on. Which one answers for itself, but not for others? |

Done: "Lesson 5.4 done. r3 forwards again, so r1's ping crosses r2 and r3 to reach r4."

Answer (shown after three wrong checks, as the lesson form allows):

> On r3: `sysctl -w net.ipv4.ip_forward=1`. traceroute from r1 lists r2 and then a `*`, so r3 is
> the router that drops the packets. r3 has the routes, but forwarding was off.

Why this fix step is not the example: the fault is on r3, not r2, in a longer line. Turning forwarding
on where it was off in the example (r2) changes nothing, because r2 already forwards here.

### Owner decisions for 5.4

1. **Host tabs above the terminal** (one per router). Approved on 2026-12-27, after the owner tried
   them on a phone. The first lesson that needs them is 1.1.
2. **A typed command rather than a fixed Run button.** The prediction step runs one given command
   with Run. The fix step needs a free terminal, because finding the router is the skill. The page
   still has one main button: Check.
3. **The traceroute hint.** It gives away the method (the first `*`), not the answer (which router).
   The alternative is a hint that only says "use traceroute", which may leave beginners stuck on
   reading the stars.

---

## 5.5 When only one side has a route

### The example network (scenario `two-lans`, fault `pc-b-no-gateway`)

```text
pc-a ──── lan-a ──── router ──── lan-b ──── pc-b
10.0.1.10       10.0.1.1  10.0.2.1       10.0.2.10
gateway 10.0.1.1                         no gateway
```

Picture: yes. The question is about two directions between two hosts, and the picture shows which host
has a gateway.

Text before the choices:

> pc-a has the router as its gateway, so it has a route to pc-b. pc-b has no gateway. Its only route is to
> its own network, lan-b. The router passes packets on.
>
> **Run** sends three pings from pc-a to pc-b. The option `-W` with 1 waits at most one second for a reply.

The command, on pc-a:

```sh
ping -c 3 -W 1 10.0.2.10
```

### Prediction

**What does ping print on pc-a?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A (answer) | `3 packets transmitted, 0 received, 100% packet loss` | — |
| B | `3 packets transmitted, 3 received, 0% packet loss` | "pc-a has a route to pc-b, and that is enough." Or: "The reply goes back the way the request came." |
| C | `ping: connect: Network is unreachable` | "A route is missing, so ping says so." The learner does not ask whose route is missing: pc-a prints this only when pc-a itself has no route. |

Feedback after the run:

- **A:** Right. The requests arrive at pc-b, but pc-b has no route to pc-a's network, so it cannot send a reply.
- **B:** Not right. The requests do arrive. But the reply is a new packet, and pc-b has no route to pc-a's network to send it with.
- **C:** Not right. pc-a has a route, so it sends. The missing route is on pc-b, and pc-a is never told about it.
- **No guess:** Answer: A. The requests arrive at pc-b, but pc-b has no route to pc-a's network, so it cannot send a reply.

### What happened

Output (verified):

```text
PING 10.0.2.10 (10.0.2.10) 56(84) bytes of data.

--- 10.0.2.10 ping statistics ---
3 packets transmitted, 0 received, 100% packet loss, time 2045ms
```

> From pc-a, it looks as if the packets never arrived. While ping ran, the page also ran `tcpdump` on
> pc-b, to list the ping packets that came and went there. This is what it printed in one run:

```text
21:14:42.878999 IP 10.0.1.10 > 10.0.2.10: ICMP echo request, id 19, seq 1, length 64
21:14:43.888199 IP 10.0.1.10 > 10.0.2.10: ICMP echo request, id 19, seq 2, length 64
21:14:44.908499 IP 10.0.1.10 > 10.0.2.10: ICMP echo request, id 19, seq 3, length 64
```

> Each line is one packet, from the address before `>` to the address after it. All three requests
> arrived. There is no line with `echo reply`, so pc-b sent none.
>
> **A reply is a new packet.** It goes from `10.0.2.10` to `10.0.1.10`, and pc-b looks for a route to
> `10.0.1.10`, as for any other packet. It does not remember which way the request came. pc-b knows only
> its own network, so it drops the reply, and no message goes to pc-a.
>
> **The same is true for every router on the way back.** Each one needs a route to the network of the
> host that asked. So when a ping gets no reply, look at the routes in both directions.
>
> Watch for: in `traceroute`, a `*` can mean two things. The router may drop the packet because it does
> not forward. Or it may have no route back to the host that asks, so that its answer cannot get there.
> `sysctl net.ipv4.ip_forward` and `ip route` on that router tell you which.
>
> Remember: a ping needs a route there, and a route back.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On pc-b, run `ping -c 1 10.0.1.10`. Why does pc-b print another message than pc-a did?
> 2. On the router, run `ping -c 1 10.0.2.10`. Why can pc-b reply to the router?
> 3. In the terminal below, give pc-b its gateway:
>
>    ```sh
>    ip route add default via 10.0.2.1
>    ```
>
>    Then choose the tab **pc-a**, and ping pc-b again:
>
>    ```sh
>    ping -c 3 -W 1 10.0.2.10
>    ```
>
> 4. Reload this page to put the example back.

For the reviewer: 1 prints `ping: connect: Network is unreachable`, because here the host that asks has no
route. 2 works, because the router asks from `10.0.2.1`, on pc-b's own network. 3 gives three replies.

### Fix the network and check it (scenario `r1-to-r4`, fault `r3-no-route-back`)

```text
r1 ──── net12 ──── r2 ──── net23 ──── r3 ──── net34 ──── r4
10.0.12.1      .2       10.0.23.2     .3      10.0.34.3      .4
```

> r1 pings r4, and gets no reply. Every router forwards, and the requests reach r4. One router is
> missing one route.
>
> **Should work:** on r1, `ping -c 1 10.0.34.4` gets a reply.
>
> Find that router and add the route. The network goes in place of `default`, with `/24`:
>
> ```text
> ip route add NETWORK via ADDRESS
> ```
>
> Then choose **Check**.

The terminal starts on r1.

| Check | Must |
|---|---|
| `reaches-r4` | pass: r1 gets a reply from r4 |
| `r1-route-unchanged` | pass: r1 still sends everything to r2 |
| `r2-forwards`, `r3-forwards` | pass (still on) |
| `r3-has-route-to-r1`, `r3-sends-back-to-r2` | not needed to pass; they only choose a hint |

A default route on r3 through 10.0.23.2 passes too.

Hints:

| Result | Hint |
|---|---|
| `r1-route-unchanged` fails | r1's route changed, and it was right. Choose **Reset network**, and look at the way back from r4 to r1. |
| `r2-forwards` or `r3-forwards` fails | Both r2 and r3 were forwarding, and one of them has stopped. Choose **Reset network**. Only a route is missing. |
| `r3-sends-back-to-r2` passes, but `reaches-r4` fails | r3 has its route back now. Something else changed: choose **Reset network**, and add only one route. |
| `r3-has-route-to-r1` passes, but `r3-sends-back-to-r2` fails | r3 has a route to r1 now, but it does not go through r2. Which of r2's addresses is on a network that r3 joins? To change the route, use `replace` in place of `add`. |
| Any other result | The requests reach r4, so look at the way back. On r4, run `ping -c 1 10.0.12.1`. The line that begins with `From` has the address of the router that cannot send the packet on. |

Done: "Lesson 5.5 done. r3 has a route to r1's network again, so r4's replies get back to r1."

Answer (shown after three wrong checks):

> r3 knows net23 and net34, because it has an address on each. It has no route to r1's network, so it drops
> r4's replies. On r3:
>
> ```sh
> ip route add 10.0.12.0/24 via 10.0.23.2
> ```
>
> If r3 already has another route to that network, use `replace` in place of `add`.

Why this fix step is not the example: in the example the host that must reply has no gateway. Here r4 has
one, and the missing route is on a router between. The example's command is refused on every router here.

### Owner decisions for 5.5

1. **Another question than the plan's.** The plan asked "does r1's ping reach r4?", with two choices. r1's
   output cannot show the answer. Now the question is what ping prints, so the run marks the guess, and
   tcpdump then shows that the requests arrived.
2. **Another title.** "Replies need a route back" gives the answer away before the guess. For the same
   reason, the site's chapter page does not say it in the line under the title.
3. **The fault is on r3, not on r4.** With the fault on r4, the fix would be the example's again: give the
   last host a gateway. On r3 it tests that every router on the way back needs a route. The trace also looks
   just as in 5.4, so the learner sees that the same `*` can have another cause.
4. **One Run starts two commands.** The page starts `tcpdump` on pc-b in the background, and shows what it
   printed in "What happened". The course plan has one command for each lesson; this one bends that. The
   alternative is a quoted output, which would not be the learner's own run.

### What I verified in 5.5

- `two-lans` with `pc-b-no-gateway`: both outputs above are from one run. This starts tcpdump, pings, and
  prints what tcpdump saw:

  ```sh
  on pc-b 'timeout -s INT 6 tcpdump -n -l -i eth0 icmp > /tmp/seen.txt 2>/dev/null &'; sleep 1
  on pc-a ping -c 3 -W 1 10.0.2.10
  on pc-b cat /tmp/seen.txt
  ```

  With pc-b's gateway in place, tcpdump lists three requests and three replies, in turn.
  The page does the same in one piece, so that a check cannot come in between. It waits until tcpdump listens, and
  ends it after the ping (`site/lessons/5-5/lesson.mjs`).
- `r1-to-r4` with `r3-no-route-back`: r1's ping gets no reply, and the trace from r1 prints `1 10.0.12.2` and
  then `*`, as with 5.4's fault. On r3, `sysctl net.ipv4.ip_forward` prints 1, and `ip route` prints only
  net23 and net34. On r4, `ping -c 1 10.0.12.1` prints `From 10.0.34.3 icmp_seq=1 Destination Net
  Unreachable`. `reaches-r4` and the two hint checks fail; the other three pass.
- After the fix all six checks pass. A default route on r3 through 10.0.23.2 passes as well.
- Wrong tries: one more route on r4 changes no check. A route on r3 through r4 passes
  `r3-has-route-to-r1` and fails `r3-sends-back-to-r2`. A route on r3 through r2's far address, 10.0.12.2,
  prints `Error: Nexthop has invalid gateway.` So does the example's `ip route add default via 10.0.2.1`,
  on all four routers.
- Lesson 5.4 works as before: its example checks and its four fix checks give the same results, before and
  after its fix.

---

## Chapter 5 task: Route three networks

### Part 1: the network (scenario `two-routers`, fault `only-addresses`)

```text
left ──── lan-l ──── r1 ──── mid ──── r2 ──── lan-r ──── right
10.0.5.10       10.0.5.1  10.0.6.1  10.0.6.2  10.0.7.1       10.0.7.10
```

Picture: yes. It is the plan that the learner carries out, and every command needs an address from it.

> Three networks and two routers. The links work and every address is right, but nobody has set up the
> rest. left and right have no gateway. Each router knows only the networks it has an address on. And one
> router may not be passing packets on.
>
> **Done when:** left gets a reply from right, and right gets a reply from left.
>
> Set up one host or router at a time. Before each command, ask: which networks does this one know, and
> where should it send the rest?
>
> Where to look: gateways are in 5.2, a route to one network is in 5.3, forwarding is in 5.4, and the way
> back is in 5.5.

The terminal starts on left. The task has no prediction and no example. The learner chooses the commands
and their order.

| Check | Must |
|---|---|
| `left-reaches-right`, `right-reaches-left` | pass |
| `left-has-gateway`, `right-has-gateway`, `r1-has-route`, `r2-has-route`, `r1-forwards`, `r2-forwards` | not needed to pass; they only choose a hint |

There are several right answers. Default routes on r1 and r2 that point at each other pass, and so does
one route to the far network, in place of a gateway, on left and right.

Hints:

| Result | Hint |
|---|---|
| `r1-forwards` fails | r1 was passing packets on, and now it is not. On r1, run `sysctl -w net.ipv4.ip_forward=1`. |
| `left-has-gateway` fails | Begin at left. Run `ip route` there. Does any line lead to 10.0.7.10 through r1? |
| `r1-has-route` fails | left is ready. On r1, run `ip route`. Which of the three networks is not there yet, or does not go through r2? |
| `right-has-gateway` fails | r1 is ready too. right has to reply, so run `ip route` on right. Does any line lead to 10.0.5.10 through r2? |
| `r2-has-route` fails | The replies go back through r2. Run `ip route` on r2. Which network do they go to, and does r2 have a route to it through r1? |
| `r2-forwards` fails | Every route is there now. On left, run `traceroute -n -q 1 -w 1 -m 4 10.0.7.10`. Which router is the first `*`, and what could stop it from passing packets on? |
| Any other result | The routes and the forwarding are right now. Something else changed on the way. Choose **Reset network**, and set up the hosts and routers again, one at a time. |

Answer (shown after three wrong checks):

> On left:
>
> ```sh
> ip route add default via 10.0.5.1
> ```
>
> On right:
>
> ```sh
> ip route add default via 10.0.7.1
> ```
>
> On r1:
>
> ```sh
> ip route add 10.0.7.0/24 via 10.0.6.2
> ```
>
> On r2:
>
> ```sh
> ip route add 10.0.5.0/24 via 10.0.6.1
> sysctl -w net.ipv4.ip_forward=1
> ```

### Part 2: one question for the manual

This is the chapter's task whose answer is in the manual, and not in a lesson.

> `ip route` prints every route. Linux can also say which one route it would use for one address, without
> sending a packet. **Which word goes after** `ip route` **to ask for that?**
>
> The answer is in the manual page for `ip route`, which is called `ip-route`. Open it in **Manuals**, or type:
>
> ```sh
> man ip-route
> ```
>
> The page is long. Search it, as in lesson 2.1: in **Find in this page**, type `ip route` and choose **Next**
> to go from one command to the next. When you find the word you think it is, the line below it says what it does.

The learner types one word. The page takes `get`, and also `ip route get`.

| Typed | Reply |
|---|---|
| `get` | Right. On r1, ask for right's address: `ip route get 10.0.7.10`. |
| `show` or `list` | Not this one. It prints all the routes, or all that match. Look for the one that gives a single route. |
| Anything else | Not this one. In the manual, look at the lines that begin with `ip route` and one word. The line below each says what it does. |

Answer (shown after three wrong tries): the word is `get`.

When the answer is right, the page explains the output (verified, on r1 when part 1 is done):

```text
10.0.7.10 via 10.0.6.2 dev eth1 src 10.0.6.1 uid 0 
    cache
```

> For 10.0.7.10, r1 would send to 10.0.6.2, through `eth1`, from its own address 10.0.6.1. The rest you can
> leave out: `uid 0` is the user who asked, and `cache` is about how Linux stores the answer.

Done, when both parts are: "Chapter 5 done. You joined three networks: a gateway on each host, a route on
each router in both directions, and forwarding."

### What I verified in the task

- With the fault, only `r1-forwards` passes. After the five commands of the answer, all eight checks pass, and
  a trace from left prints `10.0.5.1`, `10.0.6.2`, `10.0.7.10`.
- Step by step, in the order of the hints. With no gateway, left prints `ping: connect: Network is
  unreachable`. With left's gateway only, it prints `From 10.0.5.1 icmp_seq=1 Destination Net Unreachable`.
  With every route but no forwarding on r2, the trace prints `1 10.0.5.1` and then `*`.
- The two other right answers above pass all eight checks.
- Wrong tries: an address on another network as gateway, on left, on right and on r1, prints `Error: Nexthop has
  invalid gateway.`
- In the Manuals reader, Find in this page for `ip route` in ip-route(8) reaches `ip route get`, and its entry
  begins `get a single route`.

---

## Manuals panel for this chapter

A short reference in plain words. Each entry names the manual page in the terminal and the official page.

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `ip route` | Shows the routes of this host. | `man ip-route` | [ip-route(8)](https://manpages.debian.org/bookworm/iproute2/ip-route.8.en.html) |
| `ip route add default via ADDRESS` | Sets the default gateway, until the host restarts. | `man ip-route` | the same page |
| `ip route add NETWORK via ADDRESS` | Adds a route to one network. With `replace` in place of `add`, it changes the route if there is one. With `del`, it takes the route away. | `man ip-route` | the same page |
| `traceroute -n ADDRESS` | Shows the routers on the way to an address, and then the address itself. | `man traceroute` | [traceroute(1)](https://manpages.debian.org/bookworm/traceroute/traceroute.db.1.en.html) |
| `sysctl net.ipv4.ip_forward` | Shows whether this host passes packets on: 1 is on, 0 is off. | `man sysctl` | [sysctl(8)](https://manpages.debian.org/bookworm/procps/sysctl.8.en.html) |
| `sysctl -w net.ipv4.ip_forward=1` | Turns forwarding on, until the host restarts. | `man sysctl` | the same page |

Checked against iproute2 6.1.0-3, traceroute 2.1.2-1 and procps 4.0.2-3, the versions in the guest. The links are not tested: this session's network does not reach that site.

## Man pages used

| Page | Where | What the learner looks for |
|---|---|---|
| `ip-route(8)` | Task, part 2; Manuals panel | The word that shows the one route for an address: `ip route get`, "get a single route" |
| `traceroute(1)` | Manuals panel | The options `-n`, `-q`, `-w` and `-m` |
| `sysctl(8)` | Manuals panel | Reading a setting, and `-w` to change it |

## Owner decisions for the chapter

The decisions about one lesson stand at the end of that lesson.

1. **One example network for three lessons.** `two-lans` is the example in 5.1, 5.2 and 5.5, so the learner reads
   one picture once. It has the hosts and addresses of the shared example `routed-lan`. 5.5 needs a fault that
   the shared one does not have, and this course does not change the shared repository.
2. **The manual question.** The guide asks for one task in each chapter whose answer is in the manual, and for
   one short lesson on reading a manual page before the first. That lesson is planned as 2.1, so part 2 sends
   the learner back to it for searching a page. The guest has no `man`: `man PAGE` in the terminal opens the
   page in the course's Manuals reader, where Find in this page does what `grep` did here before.
3. **One router does not forward in the task.** The text says that one router *may* not be passing packets on, so
   that the learner looks. The plan had only the routes.

---

## What I verified

What was checked for 5.1, 5.2, 5.3, 5.5 and the task stands at the end of each. For all of them:

- The guest is the spike's (Debian 12, kernel 6.1, 128 MiB, under v86 in headless Chromium), built from
  `spike/v86/guest/build-min.sh`. For these runs it also had chapter 1's `man` command, which is not part of
  this branch. The examples and fixes of 5.1, 5.3, 5.5 and the task (part 1) ran once more on this branch's own
  build, without `man`, with the same results. The commands ran through
  `on HOST COMMAND`, `lab-up` and `lab-check`, as the page runs them.
  `spike/v86/bench/run-lesson.mjs` runs such a list of commands and records what each prints.
- On the build with `man`, every example, fix, "Try it" command and wrong try ran, and the revert of
  every fault. The outputs quoted here come from those runs and from the builds just before it, so times, hardware
  addresses and `id` numbers differ from one run to the next.
- In one guest on a cloud machine, a network with its fault takes 6 to 10 s to build. The guest uses 47 of
  95 MB with the largest one up (`long-way-round`, five routers). Nothing here was measured on a phone.
- Added to the guest for this chapter: the user `tcpdump`. Without it, tcpdump stops with `Couldn't find user
  'tcpdump'`.
- Not in this branch: `man`. The course adds the manual pages and a `man` command separately. What the lessons say
  about the pages was checked against the pages in Debian 12's own packages, printed by mandoc at 80 columns. The
  line counts (1,001 and 28) can change with the course's own pages, so check part 2 of the task again then.
- The lesson pages are online, and `tests/chapter5-browser.cjs` (5.1, 5.2, 5.3, 5.5, the task) and
  `tests/lesson-browser.cjs` (5.4) drive them in the real guest. Not checked: how long the texts are on a real phone.

For lesson 5.4, in the spike's guest (Debian 12, kernel 6.1, under v86), using the shared scenario compiler
(`course-and-lab-shared/platform/scenario`) with `LAB_TIMEOUT_SCALE=10`:

- `r2-not-forwarding`: `up.sh` succeeds. Checks: `r1-reaches-r2-far-side` pass, `r1-cannot-reach-r3`
  pass, `r2-does-not-forward` pass. The ping output above is from this run; `ping -c 3 -W 1 10.0.23.3`
  gave 100% loss, and `traceroute` from r1 to r3 printed `*` at every hop.
- `r1-to-r4` before the fault: all six checks pass (`up.sh` took 5.8 s). traceroute printed r2, r3
  and r4.
- After `faults/r3-not-forwarding.apply.sh`: `reaches-r4`, `r3-forwards` and `path-has-three-hops`
  fail; `reaches-r3`, `r2-forwards` and `r1-route-unchanged` pass. traceroute printed
  `1 10.0.12.2` and then `*`. r1's ping to `10.0.34.3` (r3's far address) still got a reply.
- The learner's fix, `sysctl -w net.ipv4.ip_forward=1` on r3: all six checks pass again.

The page itself is in `prototype/lesson-5-4/`. In the phone-sized guest (128 MiB) it was driven end
to end in headless Chromium: the run marks the guess, the terminal runs on each router, Stop ends a
ping, the first Check fails with the traceroute hint, and after the fix on r3 the Check passes.
Building the fix network took 5.8 s; the guest used 46 of 95 MB. Not yet measured on a phone. The
guest needs `tini`, which `up.sh` uses as each host's init.
