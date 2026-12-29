# Chapter 19: BGP routes and paths

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 11](ipv6.md). The networks are scenarios in the shared format, in `scenarios/bgp-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** ping (1.2), `ip route` and its parts (5.1), reading a manual page (2.1), `traceroute`, also with `-n`, `-q 1` and `-w 1` (5.3), a route back (5.5), *Destination Net Unreachable* (6.1, 7.1), `cat FILE`, `sed -i s/OLD/NEW/ FILE` and `pkill PROGRAM` (8.2). From chapter 17: BIRD, `pgrep -a bird` and `bird`, `birdc configure`, *Reconfigured* and *syntax error*, the router ID (17.2), `birdc show route for ADDRESS`, cost, two ways with the same sum (17.3). From chapter 18: AS, AS number, session, `birdc show protocols`, *Established* (18.1), *Bad peer AS* (18.1), to announce, `import` and `export`, `birdc show route export NAME` and `birdc show route protocol NAME` (18.3).

Chapters 12 to 16 are not needed.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 19.1 News from a far network | Yes, 4 choices | The path names only the owner, or it has the numbers in the order in which the news travelled, or the reader's own number too | Two networks use the same AS number, so one of them refuses the routes of the other |
| 19.2 A ring of five networks | Yes, 3 choices | BGP takes the fast way, or both ways | The router at the start of the short way does not take what its neighbour announces |
| 19.3 A number for each neighbour | Yes, 3 choices | The shortest path always wins, or the lowest number wins, like a cost | The numbers of the cheap and the expensive line are the wrong way round |
| Chapter 19 task | No (checked task) | — | The long way is not ready, and both ends prefer the short one |

Commands this chapter teaches, in order: `birdc show route for ADDRESS all` (19.1).
New words: **AS path** (19.1), **local preference** (19.3). In the file for BIRD: `default bgp_local_pref` (19.3). A router with several neighbours has a short file for each, with the name of this neighbour: `/etc/bird/r2.conf` (19.1).
New in the output: *!N* in a trace (19.3), `Type: BGP univ`, `BGP.origin: IGP`, `BGP.as_path`, `BGP.next_hop` and `BGP.local_pref` (19.1), *Network not found* (19.1), a second way without `*` (19.2). The option of the task's manual question is `-A` of `traceroute`.

Each lesson's idea in one sentence:

- **19.1** Each network puts its number in front of the path when it passes a route on, and a router refuses a route that already has its own number.
- **19.2** Of several ways to a network, BGP takes the one that passes the fewest networks, and knows nothing about their speed.
- **19.3** Before the length of the path, the local preference decides, and it counts only for the packets that this network sends.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

---

## 19.1 News from a far network

### The example network (scenario `bgp-far-network`, no fault)

```text
pc ──── r1 ───────── r2 ───────── r3 ───────── r4 ──── server
10.0.1.10  AS 65001     AS 65002     AS 65003     AS 65004  10.0.4.10
```

Picture: yes. The learner compares the numbers in the choices with it. The link between r1 and r2 is 10.0.12.0/24, and so on.

Text before the choices:

> Four networks of four owners stand in a line. r4 announces the network of the server to r3. r3 passes this news on to r2, and r2 passes it on to r1.
>
> The route that r1 gets has an **AS path**: a list of AS numbers. The command shows the route with all that BIRD knows about it. In a line of the output, after `BGP.as_path`, stands the path.

The command, on r1:

```sh
birdc show route for 10.0.4.10 all
```

### Prediction

**Which AS path does r1 have for the network of the server?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `BGP.as_path: 65004` | "The route belongs to AS 65004. The others only pass it on." |
| B | `BGP.as_path: 65004 65003 65002` | "The news started at r4, so its number is the first." |
| C (answer) | `BGP.as_path: 65002 65003 65004` | — |
| D | `BGP.as_path: 65001 65002 65003 65004` | "r1 is on the way too." |

Feedback after the run:

- **A:** Not right. Each network that announces the route adds its own number, at the front. So 65004 is only the last one, and the neighbour of r1 is the first.
- **B:** Not right. These are the right numbers, but each network that announces the route puts its own at the front. So the neighbour of r1 is the first one, and the owner of the network is the last.
- **C:** Right. Each network that announces the route puts its own number at the front. So the neighbour of r1 is the first one, and the owner of the network is the last.
- **D:** Not right. A network adds its number only when it announces the route to another one. r1 has got the route, and has announced it to nobody.
- **No guess:** Answer: C. Each network that announces the route puts its own number at the front. So the neighbour of r1 is the first one, and the owner of the network is the last.

### What happened

Output (verified):

```text
BIRD 2.0.12 ready.
Table master4:
10.0.4.0/24          unicast [r2 05:13:22.793] * (100) [AS65004i]
	via 10.0.12.2 on eth1
	Type: BGP univ
	BGP.origin: IGP
	BGP.as_path: 65002 65003 65004
	BGP.next_hop: 10.0.12.2
	BGP.local_pref: 100
```

> The path is the way that r1's packets normally take, network by network: first AS 65002, then 65003, then 65004.
>
> **How the path grows.** Each network puts its number in front when it announces the route to the next one:
>
> | Who announces | To whom | AS path |
> |---|---|---|
> | r4 | r3 | 65004 |
> | r3 | r2 | 65003 65004 |
> | r2 | r1 | 65002 65003 65004 |
>
> The last number belongs to the network that the route comes from. It is also the one in `[AS65004i]`, at the end of the first line.
>
> **What the path is good for.** First, a router sees its own number in it. When a route comes back to a network that has already passed it on, that network finds its number in the path, and refuses the route. So no news goes round in a circle. Second, a router can compare two ways. Lesson 19.2 is about that.
>
> **A file for each neighbour.** r2 has two neighbours, and so two sessions. It has a short file for each, with the name of the neighbour. On r2:
>
> ```sh
> cat /etc/bird/r1.conf
> ```
>
> ```text
> local as 65002;
> neighbor 10.0.12.1 as 65001;
> ipv4 { import all; export all; };
> ```
>
> The other one is `/etc/bird/r3.conf`. In both, *export all* stands in the last line. So r2 passes on to one neighbour what the other one has announced.
>
> Watch for: the path counts networks, and not routers. A big provider with fifty routers is one number.
>
> Watch for: a refused route leaves no message. The session is up, and the route is just not there.
>
> Remember: read an AS path from the front. The first number is the neighbour, and the last one is the owner.

> **What do the other words mean?** (closed on the page)
>
> | Words | Meaning |
> |---|---|
> | `r2`, and a time | BIRD has this route from the session with r2, since this time. |
> | `(100)` | How much BIRD prefers routes from BGP to those from elsewhere (18.3). |
> | `Type: BGP univ` | The route comes from BGP. *univ* is short for universal: it may be passed on to everybody. |
> | `BGP.origin: IGP` | The owner of the network has put the route into BGP. The `i` in the first line says the same. You can pass over it. |
> | `BGP.next_hop` | The router that gets the packets. It is the address after *via*. |
> | `BGP.local_pref: 100` | Lesson 19.3 is about this number. It is 100 as long as nobody sets it. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On r3, look at the path to the same server. How many numbers does it have?
>
>    ```sh
>    birdc show route for 10.0.4.10 all
>    ```
>
> 2. On r4, look at the path the other way, to the pc:
>
>    ```sh
>    birdc show route for 10.0.1.10 all
>    ```
>
> 3. On the pc, trace the way to the server. Compare it with the path in the output above:
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.0.4.10
>    ```

For the reviewer: in 1 the path is `65004`. In 2 it is `65003 65002 65001`. In 3 the lines are r1, r2, r3, r4 and the server. Here each network has one router, so the lines after the first one stand for the numbers of the path.

### Fix the network and check it (scenario `bgp-lost-on-the-way`, fault `same-number`)

```text
pc ──── r1 ───────── r2 ───────── r3 ───────── r4 ──── server
10.7.1.10  AS 65010     AS 65020     AS 65030     AS 65040  10.7.4.10
                                  10.7.34.3    10.7.34.4
```

> The pc gets no reply from the server. All sessions are *Established*, and every router announces all it knows. But the news from r4 gets only as far as r2.
>
> **Should work:** each network has the AS number in the picture, and the pc gets a reply from 10.7.4.10.
>
> 1. On r1 and then on r2, ask for the route to the server:
>
>    ```sh
>    birdc show route for 10.7.4.10 all
>    ```
>
>    *Network not found* means that BIRD has no route for this address.
>
> 2. Compare the path on r2 with the picture. Why does r1 refuse this route?
> 3. Two files have the wrong number: the one on the router itself, and the one on its neighbour. Find them, and mend both. A file about r1 is called `/etc/bird/r1.conf`, and so on:
>
>    ```text
>    cat /etc/bird/NAME.conf
>    sed -i s/OLD/NEW/ /etc/bird/NAME.conf
>    birdc configure
>    ```
>
> Then choose **Check**.

The terminal starts on r1.

| Check | Must |
|---|---|
| `r4-knows-the-pc`, `r1-knows-the-server`, `pc-reaches-server`, `path-to-server-is-as-planned`, `path-to-pc-is-as-planned`, `r4-file-is-right`, `r3-file-is-right` | pass |
| `nobody-typed-a-route-on-r1`, `nobody-typed-a-route-on-r4` | pass (they were right) |
| `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird`, `r4-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird` or `r4-runs-bird` fails | BIRD does not run on every router any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| `nobody-typed-a-route-on-r1` or `nobody-typed-a-route-on-r4` fails | A router has a route that somebody typed. It should come from the neighbour, over the session. Choose **Reset network**, and change only the files. |
| `r4-file-is-right` and `r3-file-is-right` pass | Both files are right now. But BIRD reads a file only when you tell it to. On r3 and on r4, run this: `birdc configure`. If you have done that, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| `r4-file-is-right` passes | The file on r4 is as in the picture now. But the file about r4, on r3, is not. In the picture, r3 is AS 65030, and r4 is AS 65040 at 10.7.34.4. |
| `r3-file-is-right` passes | r3 expects the right number from r4 now. But r4 itself has to say it too. In the picture, r4 is AS 65040, and its neighbour r3 is AS 65030 at 10.7.34.3. |
| Any other result, first or second wrong check | At the start, the path on r2 had two numbers. The last one is that of r4. Is it the one in the picture? And which other router has this number? |
| Any other result, later wrong checks | At the start, r4 said that it is AS 65010. That is the number of r1, so r1 refuses the route: it finds its own number in the path. In the picture, r4 is AS 65040. Its number is in two files: `/etc/bird/r3.conf` on r4, and `/etc/bird/r4.conf` on r3. |

Done: "Lesson 19.1 done. Each network has a number of its own again, so no router refuses the news of another one."

Answer (shown after three wrong checks):

> r4 uses the number of r1. On r4:
>
> ```sh
> sed -i s/65010/65040/ /etc/bird/r3.conf
> birdc configure
> ```
>
> r3 has to expect the new number. On r3:
>
> ```sh
> sed -i s/65010/65040/ /etc/bird/r4.conf
> birdc configure
> ```

Why this fix step is not the example: in the example each network has a number of its own, and none of its commands changes a file.

### Decisions for 19.1

1. **The title.** "The AS path" with "each network adds its number" is the answer. The page says before the guess what an AS path is, and not how it comes about.
2. **`show route for ADDRESS all`** in place of `show route all`: one route, and the learner knows the first part from 17.3.
3. **The fault is a real one.** The plan has "Read the path to a far network" as the fix step, with no fault. Here the learner has to read the path to find it. Two places with one number happen when a firm joins with another one, or when somebody copies a file.
4. **Two files change.** The number of a network is on both sides of a session, and 18.1 taught that. A session is only up when they agree, so the learner cannot forget one without seeing it.
5. **What must be right is the picture.** To give r1 another number also makes the ping work. Then two networks have changed their owner's number, and r4 still has a false one.
6. **A file for each neighbour,** with the three lines of 18.3, in place of one long file with a block for each session. So a `sed` changes one session, and the name of the file says which.

---

## 19.2 A ring of five networks

### The example network (scenario `bgp-ring`, no fault)

```text
              r2 ───────────── r3
             /  AS 65002   AS 65003 \
pc ──── r1                           r4 ──── server
10.0.1.10  \                        /       10.0.4.10
 AS 65001   ────────── r5 ─────────    AS 65004
              slow   AS 65005   slow
```

Picture: yes. It has the AS numbers, the addresses of r2 and r5 towards r1, and the word *slow* on the two links of r5.

Text before the choices:

> Five networks form a ring, and every router has a BGP session with both of its neighbours. So the packets from the pc to the server can go two ways: through r2 and r3, or through r5.
>
> The two links of r5 are slow. Each of them adds 20 milliseconds to the time of a reply. The other links need almost no time. The command sends three packets for each line.

The command, on the pc:

```sh
traceroute -n -w 1 10.0.4.10
```

### Prediction

**Line 1 is r1. Which router is on line 2?** (The times are left out.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `2  10.0.12.2` | "BGP finds the best way, and that is the fast one." |
| B (answer) | `2  10.0.15.5` | — |
| C | `2  10.0.15.5  10.0.12.2  10.0.15.5` | "There are two ways, so the packets are shared out." |

Feedback after the run:

- **A:** Not right. BGP does not know how fast a link is. It compares the AS paths: through r5 the path has two numbers, and through r2 it has three. The shorter path wins.
- **B:** Right. BGP compares the AS paths: through r5 the path has two numbers, and through r2 it has three. The shorter path wins, even though its links are slow.
- **C:** Not right. BGP normally takes only one way. It compares the AS paths: through r5 the path has two numbers, and through r2 it has three. The shorter path wins.
- **No guess:** Answer: B. BGP compares the AS paths: through r5 the path has two numbers, and through r2 it has three. The shorter path wins, even though its links are slow.

### What happened

Output (verified):

```text
traceroute to 10.0.4.10 (10.0.4.10), 30 hops max, 60 byte packets
 1  10.0.1.1  1.001 ms  0.500 ms  0.499 ms
 2  10.0.15.5  21.100 ms  24.083 ms  22.925 ms
 3  10.0.45.4  42.761 ms  46.051 ms  45.100 ms
 4  10.0.4.10  48.701 ms  47.700 ms  54.100 ms
```

> r1 knows both ways. Ask it:
>
> ```sh
> birdc show route for 10.0.4.10 all
> ```
>
> ```text
> BIRD 2.0.12 ready.
> Table master4:
> 10.0.4.0/24          unicast [r5 05:12:56.680] * (100) [AS65004i]
> 	via 10.0.15.5 on eth2
> 	Type: BGP univ
> 	BGP.origin: IGP
> 	BGP.as_path: 65005 65004
> 	BGP.next_hop: 10.0.15.5
> 	BGP.local_pref: 100
>                      unicast [r2 05:12:56.578] (100) [AS65004i]
> 	via 10.0.12.2 on eth1
> 	Type: BGP univ
> 	BGP.origin: IGP
> 	BGP.as_path: 65002 65003 65004
> 	BGP.next_hop: 10.0.12.2
> 	BGP.local_pref: 100
> ```
>
> The best way comes first, and has the `*`. The second one is for the same network, so BIRD does not print the network again. Compare the two lines with the path: two numbers against three.
>
> **Why BGP does not take the fast way.** About the way, r1 gets only a list of numbers. It says which networks are on it. It does not say how fast they are, how long their links are, or how full. OSPF is different: there, one owner gives each link a cost (17.3). Between owners, nobody can set the costs for the others.
>
> **The other way is not lost.** r1 keeps it. When the best way goes, r1 takes the next one.
>
> **A router announces only the way that it uses itself.** r1 has two ways to the server, but tells its neighbours about one.
>
> Watch for: when two paths have the same length, BIRD here still takes only one of them. When nothing else decides, it is the way through the neighbour with the lower router ID.
>
> Remember: as long as nobody says otherwise, the way with the fewest networks wins, and not the fastest one.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the server, trace the way back. Do the replies take the slow links too?
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.0.1.10
>    ```
>
> 2. On r5, stop BIRD:
>
>    ```sh
>    pkill bird
>    ```
>
> 3. Count to three. Which way do the packets of the pc take now, and how long do they need?
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.0.4.10
>    ```
>
> 4. On r5, start BIRD again. Count to ten, and trace from the pc once more.
>
>    ```sh
>    bird
>    ```

For the reviewer: in 1 they do, through 10.0.45.5 and 10.0.15.1. In 3 the packets go through 10.0.12.2, 10.0.23.3 and 10.0.34.4, and the times are a few milliseconds. In 4 the way through r5 is back.

### Fix the network and check it (scenario `bgp-long-way`, fault `takes-nothing`)

```text
pc ──── r1 ───────── r2 ───────── r3 ──── server
10.7.1.10 │ AS 65010    AS 65020     │ AS 65030    10.7.3.10
          │                          │
          r5 ─────────────────────── r4
          AS 65050            AS 65040
```

> In this ring, the server is behind r3. Count the networks on both ways round. The pc reaches the server, but its packets take the long way. All sessions are *Established*.
>
> **Should work:** the packets take the short way, there and back. r1 still knows the long one, in case the short one fails.
>
> 1. On the pc, trace the way:
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.7.3.10
>    ```
>
> 2. On r1, look at the ways that it knows. Which one is missing? Ask the router on the missing way the same question:
>
>    ```sh
>    birdc show route for 10.7.3.10 all
>    ```
>
> 3. Two routers next to each other should pass this news on. What does one announce, and what has the other one got? NAME is the neighbour:
>
>    ```text
>    birdc show route export NAME
>    birdc show route protocol NAME
>    ```
>
> 4. Mend the file of the router that does not do its part:
>
>    ```text
>    cat /etc/bird/NAME.conf
>    sed -i s/OLD/NEW/ /etc/bird/NAME.conf
>    birdc configure
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `r2-takes-from-r3`, `r1-uses-the-short-way`, `packets-take-the-short-way`, `r2-file-is-right` | pass |
| `the-long-way-is-still-known`, `nobody-typed-a-route-on-r1`, `nobody-typed-a-route-on-r2` | pass (they were right) |
| `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird`, `r4-runs-bird`, `r5-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird`, `r4-runs-bird` or `r5-runs-bird` fails | BIRD does not run on every router any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| `nobody-typed-a-route-on-r1` or `nobody-typed-a-route-on-r2` fails | A router has a route that somebody typed. It should come from the neighbour, over the session. Choose **Reset network**, and change only the file. |
| `the-long-way-is-still-known` fails | r1 does not have the long way from r5 any more, and at first it did. If you have just started BIRD somewhere, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| `r2-file-is-right` passes, `r2-takes-from-r3` fails | The file on r2 is right now. But BIRD reads a file only when you tell it to. On r2, run this: `birdc configure`. If you have done that, count to five and choose **Check** again. If that does not help, choose **Reset network**. |
| `r2-takes-from-r3` passes, `r2-file-is-right` fails | r2 takes the news of r3 now. But the file about r3 on r2 does not say *export all* any more, so r2 announces nothing to r3. Choose **Reset network**, and change only the word after *import*. |
| `r2-file-is-right` and `r2-takes-from-r3` pass | r2 has the route from r3 now. The other routers need a moment. Count to five, and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | r1 can hear about the short way only from r2. r2 stands right beside r3. But at the start, the path on r2 went round the whole ring, and began with the number of r1. Does r3 announce its network to r2? Does r2 take it? |
| Any other result, later wrong checks | r3 announces its network to r2. But at the start, the file about r3 on r2 said *import none*: take nothing. It is `/etc/bird/r3.conf` on r2. |

Done: "Lesson 19.2 done. r2 takes the news of r3 again, and the way with two networks wins over the one with three."

Answer (shown after three wrong checks):

> r2 takes nothing from r3. On r2:
>
> ```sh
> sed -i s/none/all/ /etc/bird/r3.conf
> birdc configure
> ```

Why this fix step is not the example: in the example every router takes and announces everything, and the shorter way wins by itself. Here it is missing, and no command of the example changes a file.

### Decisions for 19.2

1. **Five networks, and not six.** The ring of the spike has six routers. With the server opposite the pc, both ways would have the same length, and the lesson would be about the rule for a tie. With five, there is a short and a long way.
2. **The short way is slow.** Without this, everybody guesses the way with fewer routers, and is right for the wrong reason. The delay is real: r5 sends every packet 20 ms later, so the learner sees the price in the times.
3. **The title** names the network. The plan's "The shortest AS path wins" is the answer.
4. **The pc runs the command,** and not r1. Only the networks of the pc and of the server are announced, so a packet that starts on a router, with the address of a link, gets no reply.
5. **The fault is on the side that takes.** 18.3 had a router that announces nothing. Here both sides have to be asked, and the path on r2 is the best hint: it goes round the whole ring.
6. **Prediction is in step 1, and not in the fix step.** The plan has "Predict which way traffic goes" as the fix step. The learner predicts it by counting, and then finds out why the packets do otherwise.
7. **What happens when a link is cut** is chapter 21. Try it stops BIRD on r5, which tells its neighbours at once, so nobody has to wait.

---

## 19.3 A number for each neighbour

### The example network (scenario `bgp-three-ways`, no fault)

```text
               r2  AS 65002
         50  /    \
pc ──── r1 ─────── r4 ──── server
10.0.1.10    100   AS 65004   10.0.4.10
 AS 65001    \    /
        200    r3  AS 65003
```

Picture: yes. It has the number of each neighbour beside the link from r1, and the address of each neighbour towards r1.

Text before the choices:

> r1 has three neighbours, and a way to the server through each of them. The way straight to r4 passes one network. The other two pass two.
>
> The owner of r1 has given each neighbour a number, its **local preference**. The picture shows it: 50 for r2, 100 for r4, and 200 for r3.

The command, on the pc:

```sh
traceroute -n -w 1 10.0.4.10
```

### Prediction

**Line 1 is r1. Which router is on line 2?** (The times are left out.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `2  10.0.14.4` | "The shortest AS path wins, as in 19.2." |
| B | `2  10.0.12.2` | "The lowest number wins, like a cost in OSPF." |
| C (answer) | `2  10.0.13.3` | — |

Feedback after the run:

- **A:** Not right. The way straight to r4 is the shortest. But the local preference decides first, and only between equal numbers does the length of the path count. The highest number wins, and that is the 200 of r3.
- **B:** Not right. A cost is something to keep low, and a preference is the opposite: the highest number wins. That is the 200 of r3.
- **C:** Right. The local preference decides before the length of the path, and the highest number wins. That is the 200 of r3.
- **No guess:** Answer: C. The local preference decides before the length of the path, and the highest number wins. That is the 200 of r3.

### What happened

Output (verified):

```text
traceroute to 10.0.4.10 (10.0.4.10), 30 hops max, 60 byte packets
 1  10.0.1.1  1.300 ms  0.567 ms  2.000 ms
 2  10.0.13.3  2.750 ms  1.100 ms  1.350 ms
 3  10.0.34.4  1.659 ms  0.899 ms  1.250 ms
 4  10.0.4.10  2.760 ms  5.249 ms  1.659 ms
```

> **What decides first:**
>
> 1. The highest local preference.
> 2. Between equal numbers, the shortest AS path (19.2).
>
> When both are equal, other rules follow. The last one here is the lower router ID (19.2).
>
> In 19.2, every neighbour had the same number, 100. So the first rule could not decide, and the second one did.
>
> **The number is in the file about the neighbour.** On r1:
>
> ```sh
> cat /etc/bird/r3.conf
> ```
>
> ```text
> local as 65001;
> neighbor 10.0.13.3 as 65003;
> ipv4 { import all; export all; };
> default bgp_local_pref 200;
> ```
>
> The last line gives every route from this neighbour the number 200. This prints the number of each way, in the line `BGP.local_pref`:
>
> ```sh
> birdc show route for 10.0.4.10 all
> ```
>
> The best way comes first. The others follow in any order, so compare the lines and not the places.
>
> **Why somebody sets it.** The AS path does not know what a line costs. A firm can have a cheap line and an expensive one, or a contract that says which provider comes first. The owner can put this into a number.
>
> **It is called local because it stays at home.** r1 uses it for the packets that it sends. It does not tell other networks about it. So r1 decides how its packets leave, and the others decide how their packets come in.
>
> Watch for: a neighbour with a higher number gets the packets for every network that it announces, and not only for one.
>
> Watch for: the number `(100)` in the first line of a route is something else. It is how much BIRD prefers BGP to other sources of routes.
>
> Remember: the highest local preference wins, before the path is even looked at.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the server, trace the way to the pc. Do these packets pass r3 too?
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.0.1.10
>    ```
>
> 2. On r1, make the number of r3 the lowest, and let BIRD read the file:
>
>    ```sh
>    sed -i s/200/20/ /etc/bird/r3.conf
>    ```
>
>    ```sh
>    birdc configure
>    ```
>
>    BIRD says *Reconfiguration in progress*: it ends the session with r3, and starts it again with the new number. If you trace too early, a line can end with *!N*: this router has no route at that moment, and says *Destination Net Unreachable*.
>
> 3. Count to five. Which of the three ways do the packets of the pc take now?
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.0.4.10
>    ```

For the reviewer: in 1 they do not. r4 has no numbers of its own, so all are 100, and it takes the shortest path, straight to r1. In 3 the packets go straight to 10.0.14.4, which has 100 now, against 50 and 20. The page offers to put the network back before another run.

### Fix the network and check it (scenario `bgp-dear-line`, fault `swapped`)

```text
             expensive, 100
               r2  AS 65020
             /    \
pc ──── r1         r4 ──── server
10.7.1.10    \    /  AS 65040  10.7.4.10
 AS 65010      r3  AS 65030
             cheap, 200
```

> The picture shows the plan of this network. A firm, with r1, has two providers. The line to r2 is expensive, and is only there in case the other one fails. The line to r3 is cheap. The plan also has the local preference for each.
>
> The network works, but the pc's packets leave by the expensive line.
>
> **Should work:** the packets go through r3, and r1 has the numbers of the plan.
>
> 1. On the pc, trace the way:
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.7.4.10
>    ```
>
> 2. On r1, look at both ways, and find the number of each:
>
>    ```sh
>    birdc show route for 10.7.4.10 all
>    ```
>
> 3. On r1, mend what is not as planned. NAME is the neighbour:
>
>    ```text
>    cat /etc/bird/NAME.conf
>    sed -i s/OLD/NEW/ /etc/bird/NAME.conf
>    birdc configure
>    ```
>
>    Count to five before you trace again. A session with a new number starts afresh.
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `r1-uses-the-cheap-line`, `packets-take-the-cheap-line`, `dear-line-has-its-number`, `cheap-line-has-its-number`, `r1-uses-its-files` | pass |
| `nobody-typed-a-route-on-r1` | pass (it was right) |
| `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird`, `r4-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird` or `r4-runs-bird` fails | BIRD does not run on every router any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| `nobody-typed-a-route-on-r1` fails | r1 has a route that somebody typed. The numbers should decide. Choose **Reset network**, and change only the files. |
| `dear-line-has-its-number` and `cheap-line-has-its-number` pass | Both files have the numbers of the plan now. But BIRD reads a file only when you tell it to. On r1, run this: `birdc configure`. If you have done that, count to five and choose **Check** again. If that does not help, choose **Reset network**. |
| `packets-take-the-cheap-line` passes | The packets take the cheap line now. But the numbers are not those of the plan, and the next person would be misled by them. The plan says 100 for r2, and 200 for r3. |
| `dear-line-has-its-number` or `cheap-line-has-its-number` passes | One number is as planned now, and the other one is not. When both are the same, the paths have to decide. They are equally long here, and then BIRD takes r2, which has the lower router ID. |
| Any other result, first or second wrong check | The highest number wins. Which neighbour has it now, and which one should have it? |
| Any other result, later wrong checks | At the start, each file had the number of the other line: 200 in `/etc/bird/r2.conf`, and 100 in `/etc/bird/r3.conf`. The plan says 100 for r2, and 200 for r3. |

Done: "Lesson 19.3 done. The cheap line has the higher number, and the expensive one waits until it is needed."

Answer (shown after three wrong checks):

> The two numbers are the wrong way round. On r1:
>
> ```sh
> sed -i s/200/100/ /etc/bird/r2.conf
> sed -i s/100/200/ /etc/bird/r3.conf
> birdc configure
> ```

Why this fix step is not the example: the command of the example changes a 200 in the file about r3. Here this file has a 100, so it changes nothing.

### Decisions for 19.3

1. **The title.** "Preferring one neighbour" says what the number does. This one says only that there is a number.
2. **Three ways, and not two.** With two, the learner who takes the lowest number and the one who takes the shortest path give the same answer. With three, each mistake has a choice of its own.
3. **`default bgp_local_pref`** in place of a filter. It is one line, and one `sed` changes it. BIRD's usual way is a filter for what comes in, and chapter 20 teaches filters.
4. **It counts for a whole neighbour.** To prefer a neighbour for one network only needs a filter as well. The lesson says so in a "Watch for", without the word.
5. **The two numbers are the wrong way round.** To mend only one leaves two equal numbers, and the learner sees the rule for a tie.
6. **The plan is part of the goal,** as in 17.3: another pair of numbers moves the packets too, but the next person reads the plan.

---

## Chapter 19 task: Clear a line before the repair

### The network (scenario `bgp-paths-task`, fault `not-ready`)

```text
pc ──── r1 ───────── r2 ── the line ── r3 ──── server
10.7.1.10 │ AS 65010    AS 65020       │ AS 65030    10.7.3.10
          │                            │
          r5 ───────────────────────── r4
          AS 65050              AS 65040
```

Picture: yes. The line between r2 and r3 is marked.

> Tonight, somebody repairs the line between r2 and r3. At the moment, all packets between the pc and the server use it, because they take the short way. Move them to the long way, through r5 and r4, in both directions.
>
> Do not turn anything off. The short way has to stay ready, in case something goes wrong on the long one. Nobody has used the long way for months.

The terminal starts on the pc. The task has two parts.

**Part 1: move the packets**

> **Done when:** the packets from the pc to the server take the long way, and so do the packets from the server to the pc. r1 and r3 still have the short way from r2.
>
> On every router, the file about a neighbour has the four lines of 19.3, and the number is 100 everywhere. The two traces show where you are:
>
> ```sh
> traceroute -n -q 1 -w 1 10.7.3.10
> ```
>
> ```sh
> traceroute -n -q 1 -w 1 10.7.1.10
> ```
>
> The first one is for the pc, and the second one for the server. After a change, count to ten before you trace again.
>
> Where to look: the AS path and the files are in 19.1, several ways to one server are in 19.2, and the number for a neighbour is in 19.3. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `r1-uses-the-long-way`, `r3-uses-the-long-way`, `packets-take-the-long-way` | pass |
| `short-way-is-ready-on-r1`, `short-way-is-ready-on-r3`, `nobody-typed-a-route-on-r1`, `nobody-typed-a-route-on-r3` | pass (they were right) |
| `r2-is-unchanged`, `r4-is-unchanged`, `r5-is-unchanged`, `r5-knows-it-from-r4`, `r4-may-announce`, `r1-prefers-r5`, `r3-prefers-r4`, `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird`, `r4-runs-bird`, `r5-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird`, `r4-runs-bird` or `r5-runs-bird` fails | BIRD does not run on every router any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| `nobody-typed-a-route-on-r1` or `nobody-typed-a-route-on-r3` fails | A router has a route that somebody typed. BGP should choose the way. Choose **Reset network**, and begin again. |
| `short-way-is-ready-on-r1` or `short-way-is-ready-on-r3` fails | r1 or r3 does not have the short way from r2 any more, and it has to stay ready. If you have just changed a file, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| `r2-is-unchanged`, `r4-is-unchanged` or `r5-is-unchanged` fails | On r2, r4 or r5, something has changed that was right. These routers only pass the news on. They keep the number 100, and take what their neighbours announce. Only the routers at the two ends choose a way. Choose **Reset network**, and begin again. |
| `r4-may-announce` fails | r1 can take the long way only when it knows it. The news about the server has to come round the ring: from r3 to r4, from r4 to r5, and from r5 to r1. Where does it stop? |
| `r5-knows-it-from-r4` fails | The file about r5 on r4 is right now. But BIRD reads a file only when you tell it to. On r4, run this: `birdc configure`. If you have done that, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| `r1-prefers-r5` fails | The long way is ready now. But r1 still takes the short one. What decides before the length of the path, and which number wins, the higher or the lower one? Look at both files on r1. |
| `r1-uses-the-long-way` fails | The files on r1 are right now. But BIRD reads a file only when you tell it to. On r1, run this: `birdc configure`. If you have done that, count to five and choose **Check** again. If that does not help, choose **Reset network**. |
| `r3-prefers-r4` fails | The packets of the pc take the long way now. But r1 has decided only for the packets that it sends. Which router decides for the packets of the server? |
| `r3-uses-the-long-way` fails | The files on r3 are right now. But BIRD reads a file only when you tell it to. On r3, run this: `birdc configure`. If you have done that, count to five and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result | r1 and r3 both choose the long way now. The routers may need a moment, so count to ten, and choose **Check** again. If that does not help, choose **Reset network**. |

Passed: "Right. Part 1 is done. The line between r2 and r3 is clear, and the short way is ready in case it is needed."

Answer (shown after three wrong checks):

> r4 announces nothing to r5. On r4:
>
> ```sh
> sed -i s/none/all/ /etc/bird/r5.conf
> birdc configure
> ```
>
> r1 chooses for the packets of the pc. On r1:
>
> ```sh
> sed -i s/100/200/ /etc/bird/r5.conf
> birdc configure
> ```
>
> r3 chooses for the packets of the server. On r3:
>
> ```sh
> sed -i s/100/200/ /etc/bird/r4.conf
> birdc configure
> ```
>
> If you have changed something else before, choose **Reset network** first.

**Part 2: find an option in the manual**

> The trace shows an address for each router. On the internet, you often want to know whose router it is. traceroute has an option for this: it looks each address up in a public registry, and prints the AS number after it.
>
> **Which option do you give traceroute for this?** Type it as the manual writes it.
>
> The answer is in the manual page of traceroute, under `OPTIONS`:
>
> ```sh
> man traceroute
> ```

The learner types the option. The page takes `-A` and `--as-path-lookups`, also in quotation marks, in a whole command with `traceroute`, and beside other options.

| Typed | Reply |
|---|---|
| `A`, `traceroute A`, `as-path-lookups` | Almost. A short option begins with one dash, and a long one with two. |
| `-a` | Almost. Capitals matter here. Look at how the manual writes it. |
| `-n` | Not this one. It leaves the names of the routers out. |
| `-q`, `-w` | Not this one. It is about how many packets traceroute sends, or how long it waits. |
| `-e` | Not this one. It shows extra words in a router's own message, and asks no registry. |
| Any other option that begins with a dash | Not this one. Look for an option whose text speaks of AS paths. |
| Anything else | Not this one. Look in the section `OPTIONS` for an option whose text speaks of AS paths. |

Right: "**Right: `-A`.** Its long name is `--as-path-lookups`. traceroute asks a registry on the internet for each address. This lab has no internet, so the option ends with an error here. Try it on a Linux computer of your own, with internet."

Answer (shown after three wrong tries): "The option is `-A`."

Done: "Chapter 19 done. You can read an AS path, say which way wins, and move packets to another one."

### Decisions for the task

1. **The plan's task,** "Make traffic to one network take the longer way", with a reason: a line has to be free before a repair. Without a reason, nobody makes a way longer.
2. **Both directions.** A line is only clear when the replies have left it too. This needs the point of 19.3: a preference counts only for the packets of its own router. "One network" of the plan is then one for each side.
3. **One router does not announce.** Otherwise the task is the same `sed` twice. The learner has to follow the news round the ring, as in 19.2, but the fault is on the side that announces, as in 18.3.
4. **"Nobody has used the long way for months"** says that it may not work, and not what is wrong.
5. **Any numbers are right** as long as the way through r5 and r4 has the higher one. A lower number for r2 does it as well.
6. **The manual question** asks for what the learner misses in every trace of this chapter. Chapters 17 and 18 used up the short page of BIRD.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `birdc` | Talks to BIRD while BIRD runs. | `man bird` | [bird(8)](https://manpages.debian.org/bookworm/bird2/bird.8.en.html) |
| `traceroute -n -q 1 -w 1 ADDRESS` | Shows the routers on the way, with one packet for each, and at most a second for each reply. | `man traceroute` | [traceroute(1)](https://manpages.debian.org/bookworm/traceroute/traceroute.1.en.html) |

The course has these pages already. Before the guess, no note says in which order a path grows (19.1), or what BGP compares (19.2, 19.3). In the task, no note names the option.

---

## In the guest

- **No new program and no new module.**
- **BIRD's own file** `/etc/bird/bird.conf` is in each scenario, and no lesson shows it. It has a block for each session, with the short times of chapter 18, and takes in one short file for each. It announces only the network behind r1 and the one behind the router of the server. So a list of routes has one line for each of them, and the links do not show.
- **r1 starts last.** The services of a scenario start host by host, and a service can wait only for hosts that run already. The one on r1 waits until every way is there, and the ones on the server and the pc wait for a trace or a ping. So a network is shown only when BGP has settled.
- **The delay of 19.2** is `tc netem` on both links of r5.
- **A router answers traceroute from the address where the packet came in,** as in chapter 17.
- **The server and the pc answer every packet of a trace.** Linux limits such answers, and a trace right after another one then showed a `*` for the server. The networks set `net.ipv4.icmp_ratelimit` to 0 on every host.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), with `spike/v86/bench/bgp-paths-steps.mjs`:

- **The outputs** of every quoted command, each fix, each wrong answer that a hint names, and other right answers. Times change from run to run.
- **The example is not the answer (issue #20).** The commands of each example and of its Try it ran on the hosts of the network to fix, and did not mend it.
- **19.1** Refused: one of the two files; both files, not loaded; another number for r1 in place of r4, though the ping then works; routes typed by hand.
- **19.2** Refused: the file alone; a route typed on r1; *export none* in the file that is mended. Accepted: BIRD started again in place of `birdc configure`.
- **19.3** One number alone gives a tie, and BIRD takes r2. Refused: 300 for r3, though the packets then take the cheap line.
- **Task** Accepted: a higher number for the long way, or a lower one for the short way. Refused: each part left out, BIRD on r2 stopped, the line between r2 and r3 turned off. A number changed on r4 or r5 is noticed, and has a hint of its own.
- **Memory.** With five routers and two hosts up, `free` shows 23 of 95 MB available.
- **The order of the ways.** BIRD prints the best one first. The order of the other two in 19.3 was not the same in two runs.
- **The option `-A`** ends here with an error, because the lab has no internet and no list of service names.

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org.
- What `-A` prints with a registry: only the manual page says it.
- Nothing was run on a real phone. No learner has tried the text.

---

## What I left out

- **Making a path longer on purpose,** by putting one's own number into it more than once. It is how a network asks others to use another way in. In BIRD it needs a filter (chapter 20). Issue #80.
- **The other rules of BGP,** between the length of the path and the router ID. Nothing in these networks sets them.
- **BGP between the routers of one network.** The plan of Part 4 does not have it. 19.3 says what a local preference does on one router.
