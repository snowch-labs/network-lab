# Chapter 5: Routers and forwarding

Draft, for the owner's review. Written in the shared lesson form (read and guess, run it, what
happened, fix one fault and check it), as C Foundry's `docs/lesson-form-draft.md` is. The networks
are scenarios in the shared format, in `scenarios/`. Every command and output below was run in a real
guest: see "What I verified".

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 5.1 A router joins two networks | Yes, 3 choices | A router has one address, like a host | pc-b has no gateway |
| 5.2 The default gateway | Yes, 3 choices | The gateway can be any router, even one on another network | The gateway is an address on the wrong network |
| 5.3 traceroute shows each router on the way | Yes, 3 choices | The sending host is listed, or the destination is not | A route on r2 sends traffic the long way round |
| **5.4 Why can't r1 reach r4?** | Yes, 3 choices | A router that does not forward cannot even answer for itself | r3 has every route but does not forward |
| 5.5 Replies need a route back | Yes, 2 choices | A route there is enough for ping to work | r4 has no route back to r1's network |
| Chapter 5 task | No (checked task) | — | — |

5.1 to 5.3 and 5.5 are outlines; 5.4 is written out in full below.

Commands this chapter teaches, in order: `ip route` (5.1), `ip route add` (5.2), `traceroute` (5.3),
`sysctl` (5.4). `ping` and `ip addr` come from chapter 1.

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
   them on a phone. The first lesson that needs them is 5.1.
2. **A typed command rather than a fixed Run button.** The prediction step runs one given command
   with Run. The fix step needs a free terminal, because finding the router is the skill. The page
   still has one main button: Check.
3. **The traceroute hint.** It gives away the method (the first `*`), not the answer (which router).
   The alternative is a hint that only says "use traceroute", which may leave beginners stuck on
   reading the stars.

---

## Outlines of the other lessons

### 5.1 A router joins two networks

Network: pc-a — net A — router — net B — pc-b (the shared `routed-lan` example). Command on the
router: `ip addr`. Prediction: how many IPv4 addresses does the router have? (A: one, like a host;
B: two, one per network (answer); C: none, because routers only pass packets on). New command:
`ip route` on pc-a, to show the default route. Fault: pc-b has no gateway, so pc-a's ping to pc-b
gets no reply (the reply has no way back).

### 5.2 The default gateway

Prediction: pc-a has the gateway `10.0.2.1`, an address on the other network. What does
`ip route add default via 10.0.2.1` print? (A: nothing, it works; B: `Error: Nexthop has invalid
gateway.` (answer); C: it works, but pings fail later). New command: `ip route add`. Fault: a gateway
on the wrong network on pc-b.

### 5.3 traceroute shows each router on the way

Network: r1 to r4 in a line (scenario `r1-to-r4`, no fault). Command on r1:
`traceroute -n -q 1 -w 1 10.0.34.4`. Prediction: how many numbered lines? (A: 4, r1 to r4: counts
the sender; B: 3, r2, r3 and r4 (answer); C: 2, only the routers between). Verified output: `1
10.0.12.2`, `2 10.0.23.3`, `3 10.0.34.4`. Fault: a ring of four routers in which r2's route to r4
goes the long way round.

### 5.5 Replies need a route back

Prediction: r1 has a route to r4, r4 has none back. Does r1's ping to r4 reach r4? (A: no, the
request is lost on the way; B: yes, it reaches r4, but the reply is lost (answer)). Shown with
tcpdump on r4 (chapter 2): the request arrives, no reply leaves. Fault: r4 has no route back to
net12.

---

## What I verified

In the spike's guest (Debian 12, kernel 6.1, under v86), using the shared scenario compiler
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
- For 5.2: `ip route add default via 10.0.2.1` on a host whose only address is `10.0.1.10/24` prints
  `Error: Nexthop has invalid gateway.` and exits with status 2.

The page itself is in `prototype/lesson-5-4/`. In the phone-sized guest (128 MiB) it was driven end
to end in headless Chromium: the run marks the guess, the terminal runs on each router, Stop ends a
ping, the first Check fails with the traceroute hint, and after the fix on r3 the Check passes.
Building the fix network took 5.8 s; the guest used 46 of 95 MB. Not yet measured on a phone. The
guest needs `tini`, which `up.sh` uses as each host's init.
