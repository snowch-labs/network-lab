# The practice page of Part 4: Find the fault, with routing

An optional page at the end of Part 4. It has one network of four routers and three hosts, which find their ways with OSPF and BGP, and breaks it with one of 12 faults.
How a practice page works is in [find-the-fault.md](find-the-fault.md). This document says what is different here.

| Page | Folder | Network | Relies on |
|---|---|---|---|
| Find the fault, with routing | `site/practice/find-the-fault-routing/`, id `practice-4` | `scenarios/practice-routing` | chapters 17 to 21, and `ip link`, `ping`, `traceroute` and `ip route` |

The texts of the page are in its `index.html`, and those of its faults in its `practice-faults.mjs`: symptom, hints, wrong mends, and the answer. The steps file and the
browser test read that file too, so all of them are about the same words.

## The network

```text
 the firm, AS 65010                                       AS 65040
 pc ---- r1 ==== fast, cost 10 ==== r2 ------ cheap ------ r4 ---- server 10.7.4.10
 10.7.1.10 \____ slow, cost 100 ____/ \                     |
                                       \                    |
                                        expensive -------- r3 ---- user 10.7.3.10
                                                          AS 65030
```

The network between r2 and r4 is 10.7.24.0/24, and so on, and the last number of an address is that of the router. The slow line is 10.7.21.0/24.

**The plan,** which the learner sees:

- **Inside the firm,** r1 and r2 speak OSPF on both lines, with a hello every second and a dead time of 4 seconds. The fast line costs 10, and the slow one 100. r1 tells r2 about the network of the pc. r2 passes on to r1, over OSPF, what it has heard with BGP.
- **r2** announces 10.7.1.0/24 to both providers, and nothing else. From each it takes 10.7.3.0/24 and 10.7.4.0/24, and nothing else. r4 has the higher local preference, because its line is cheap.
- **r3 and r4** announce all that they know, and prefer what their customer, the firm, announces.
- **r2 and r4** use BFD, and notice a silent line within two seconds. Every hold time is 9 seconds.
- **One mistake is known, and stays:** r3 announces 10.7.4.0/25, the lower half of the server's network. r2 and r4 refuse it.
- Nobody has typed a route.

**The ways that the packets take:** from the pc to the server over the fast line and r4, and back the same way. From the pc to the user over the fast line, r4 and r3, because r2 prefers r4. From the user to the pc straight over r3 and r2, because r3 prefers what its customer announces.
From the user to the server over r3 and r4 only.

<!-- faults -->

### Hints of the layers

| Layer | When it is good | When it is not |
|---|---|---|
| Link | Every interface is on, and has the address of the plan. | One host is not set up as the plan says. |
| Neighbour | r1 and r2 are neighbours on both lines, with the times of the plan, and r1 tells r2 about the network of the pc. | OSPF between r1 and r2 is not as the plan says: the neighbours, their times, or the networks that they tell each other about. |
| Session | All three BGP sessions are up, with the numbers of the plan. | A BGP session is not up, or not with the numbers of the plan. |
| Announced | Each router may announce what the plan says, and nothing else. | One router may announce too much, or too little. |
| Accepted | Each router takes what the plan says, and nothing else. | One router takes too much from a neighbour, or too little. |
| Chosen | The costs and the local preferences lead to the ways of the plan. | One router has a cost or a local preference that does not fit the plan. |
| Passed on | Linux on each router uses the routes of BIRD, and nobody has typed one. | On one router, Linux has a route that does not come from BIRD. |
| Ready | A silent line is noticed as fast as the plan says, and every BIRD has read its files. | One router would not notice a silent line as fast as the plan says, or its BIRD has not read its files. |

## The faults

| Fault | Layer | Lesson | What somebody says |
|---|---|---|---|
| `line-off` The interface of r2 on the cheap line was off | Link | 21.1 | I pay the bills of the firm. The line to r3 costs far too much this week: what the pc sends to the server goes over it. |
| `times-differ` r1 and r2 had different times on the fast line | Neighbour | 17.4 | On the pc, everything outside the firm still works, but it is slower than last week. |
| `left-out` r1 did not tell the others about the network of the pc | Neighbour | 17.2 | On the pc, I get nothing from the server any more. |
| `wrong-number` r3 expected another AS number from r2 | Session | 18.1 | We run r3. What our user sends to your pc does not come over our line to you. It goes the long way, through r4. |
| `r4-silent` BIRD did not run on r4 | Session | 18.2 | On the pc, I get nothing from the server any more. |
| `says-nothing` r2 did not announce the firm’s network to r3 | Announced | 18.3 | We run r3. What our user sends to your pc does not come over our line to you. It goes the long way, through r4. |
| `leak` r2 announced the network of the server to r3 | Announced | 20.2 | I pay the bills of the firm. Both our lines are full, and the packets are not ours: a user of r3 reaches the server through us. |
| `open-door` r2 took a part of the server’s network from r3 | Accepted | 20.3 | I pay the bills of the firm. The line to r3 costs far too much this week: what the pc sends to the server goes over it. |
| `wrong-favourite` r2 preferred the expensive line | Chosen | 19.3 | I pay the bills of the firm. The line to r3 costs far too much this week: what the pc sends to the server goes over it. |
| `low-cost` r2 had a low cost for the slow line | Chosen | 17.3 | On the pc, everything outside the firm still works, but it is slower than last week. |
| `typed-route` Somebody had typed a route on r2 | Passed on | 21.1 | I pay the bills of the firm. The line to r3 costs far too much this week: what the pc sends to the server goes over it. |
| `one-sided` r4 did not use BFD | Ready | 21.3 | Yesterday the line to r4 fell silent for a minute. For many seconds, the pc reached nobody outside the firm. We had agreed on two seconds at most. |

### The interface of r2 on the cheap line was off

`line-off`, Link, lesson 21.1. Fails with it: `pc-to-server`, `server-to-pc`, `pc-to-user`, `r2-link`, `r2-session`, `r4-session`. All other checks pass.

> I pay the bills of the firm. The line to r3 costs far too much this week: what the pc sends to the server goes over it.

- **The last hint:** On r2, `eth3` leads to r4. Its first line in *ip link* has no `UP`. So r2 took the next best way, over the expensive line.
- **A short way to find it:**
  1. A trace from the pc to the server goes from r2 to 10.7.23.3, which is r3. So look at r2.
  2. *birdc show protocols* on r2 has no *Established* for r4. The message is *Error: Neighbor lost*: the router’s own link is off.
  3. *ip link* on r2 shows `eth3` without `UP`.
- **Its mend:** r2: `ip link set eth3 up`
- **Another one that passes:** r4: `birdc show protocols`; r2: `ip link set dev eth3 up`; r2: `ip link show dev eth3`
- **Refused:** r2: `ip link set eth2 down`. No hint of its own: the page lists what does not work, and what the learner has changed.

### r1 and r2 had different times on the fast line

`times-differ`, Neighbour, lesson 17.4. Fails with it: `pc-to-server`, `server-to-pc`, `pc-to-user`, `user-to-pc`, `r1-neighbour`, `r2-neighbour`. All other checks pass.

> On the pc, everything outside the firm still works, but it is slower than last week.

- **The last hint:** In `/etc/bird/ospf.conf` on r1, the line for `eth1` says *hello 2*. r2 says *hello 1* there, as the plan does. Two routers with different times never become neighbours.
- **A short way to find it:**
  1. A trace from the pc goes from r1 to 10.7.21.2, and that is the slow line.
  2. *birdc show ospf neighbors* on r1 has only one line for r2, on `eth2`. But a ping to 10.7.12.2 works, so the fast line is good.
  3. In the two files, the times of the fast line are not the same: r1 has *hello 2*.
- **Its mend:** r1: `sed -i 2s/2/1/ /etc/bird/ospf.conf`; r1: `birdc configure`
- **Another one that passes:** r1: `sed -i 's/hello 2/hello 1/' /etc/bird/ospf.conf`; r1: `pkill bird`; r1: `sleep 1`; r1: `bird`
- **Refused:** r1: `sed -i 2s/2/1/ /etc/bird/ospf.conf`. Hint: BIRD on r1 goes on with its old settings: it has not read its files since the last change, or it cannot read them. Run *birdc configure* there. When a line is wrong, BIRD prints the file and the number of the line.
- **Refused:** r2: `sed -i 's/hello 1/hello 2/' /etc/bird/ospf.conf`; r2: `birdc configure`. Hint: r1 and r2 are neighbours on the fast line again. But the plan says for both lines: a hello every second, and a dead time of 4 seconds.

### r1 did not tell the others about the network of the pc

`left-out`, Neighbour, lesson 17.2. Fails with it: `pc-reaches-server`, `pc-reaches-user`, `pc-to-server`, `server-to-pc`, `pc-to-user`, `user-to-pc`, `r1-neighbour`. All other checks pass.

> On the pc, I get nothing from the server any more.

- **The last hint:** In `/etc/bird/ospf.conf` on r1, the first line names `eth3`, and r1 has no such interface. The network of the pc is behind `eth0`.
- **A short way to find it:**
  1. r1 has a route to the server, and still the pc gets no reply. So look at the way back.
  2. A ping from the server to the pc says *Destination Net Unreachable*: r4 has no route to 10.7.1.0/24. r2, which should announce it, has none either.
  3. r2 hears of this network only from r1. In *birdc show ospf state*, r1 does not name it. The first line of its file has an interface that r1 does not have.
- **Its mend:** r1: `sed -i s/eth3/eth0/ /etc/bird/ospf.conf`; r1: `birdc configure`
- **Another one that passes:** r1: `echo 'interface "eth0" { stub; };' >> /etc/bird/ospf.conf`; r1: `sed -i 1d /etc/bird/ospf.conf`; r1: `birdc configure`
- **Refused:** r2: `ip route add 10.7.1.0/24 via 10.7.12.1`. No hint of its own: the page lists what does not work, and what the learner has changed.

### r3 expected another AS number from r2

`wrong-number`, Session, lesson 18.1. Fails with it: `user-to-pc`, `r2-session`, `r3-session`. All other checks pass.

> We run r3. What our user sends to your pc does not come over our line to you. It goes the long way, through r4.

- **The last hint:** In `/etc/bird/r2.conf` on r3, the second line expects AS 65100. The firm is AS 65010.
- **A short way to find it:**
  1. *birdc show protocols* on r3 has no *Established* for r2. When the message is *BGP Error: Bad peer AS*, r3 itself ended the session, because of a number.
  2. The file about r2 on r3 says 65100, and the plan says 65010.
- **Its mend:** r3: `sed -i s/65100/65010/ /etc/bird/r2.conf`; r3: `birdc configure`
- **Another one that passes:** r3: `sed -i s/65100/65010/ /etc/bird/r2.conf`; r3: `pkill bird`; r3: `sleep 1`; r3: `bird`
- **Refused:** r2: `sed -i s/65010/65100/ /etc/bird/r3.conf`; r2: `birdc configure`. Hint: r2 and r3 have a session again. But a number in their files is not that of its owner. The firm is AS 65010, and r3 is AS 65030.

### BIRD did not run on r4

`r4-silent`, Session, lesson 18.2. Fails with it: `pc-reaches-server`, `user-reaches-server`, `pc-to-server`, `server-to-pc`, `pc-to-user`, `user-to-server`, `r4-session`, `r3-session`, `r2-session`. All other checks pass.

> On the pc, I get nothing from the server any more.

- **The last hint:** No program called *bird* runs on r4. So r4 tells nobody about its network, and has no route to the others. Start it.
- **A short way to find it:**
  1. The pc reaches the user, and not the server. *Destination Net Unreachable* comes from r1: it has no route to 10.7.4.0/24.
  2. r2 and r3 both have no session with r4. The message is *Connection refused*: r4 is there, and no program waits for BGP.
  3. *pgrep -a bird* on r4 prints nothing.
- **Its mend:** r4: `bird`
- **Another one that passes:** r4: `bird -p`; r4: `bird`; r4: `birdc configure`
- **Refused:** r4: `ip route add 10.7.1.0/24 via 10.7.24.2`; r4: `ip route add 10.7.3.0/24 via 10.7.34.3`; r2: `ip route add 10.7.4.0/24 via 10.7.24.4`; r1: `ip route add 10.7.4.0/24 via 10.7.12.2`. Hint: The pc gets a reply again. But BIRD still does not run on r4, so the next change in the network stays unknown there.

### r2 did not announce the firm’s network to r3

`says-nothing`, Announced, lesson 18.3. Fails with it: `user-to-pc`, `r2-announced`. All other checks pass.

> We run r3. What our user sends to your pc does not come over our line to you. It goes the long way, through r4.

- **The last hint:** In `/etc/bird/r3.conf` on r2, the filter for *export* lets 10.7.11.0/24 out. The firm’s network is 10.7.1.0/24.
- **A short way to find it:**
  1. The session between r2 and r3 is *Established*, so look at what goes over it.
  2. *birdc show route protocol r2* on r3 prints no route, and *birdc show route export r3* on r2 prints none either: r2 announces nothing.
  3. The filter for *export* in the file about r3 names 10.7.11.0/24.
- **Its mend:** r2: `sed -i s/10.7.11.0/10.7.1.0/ /etc/bird/r3.conf`; r2: `birdc configure`
- **Another one that passes:** r2: `sed -i 9s/11/1/ /etc/bird/r3.conf`; r2: `echo '# if net = 10.7.4.0/24 then accept;' >> /etc/bird/r3.conf`; r2: `birdc configure`
- **Refused:** r2: `sed -i 10s/reject/accept/ /etc/bird/r3.conf`; r2: `birdc configure`. Hint: The filter lets the firm’s network out to r3 now. But it lets more out than this network, and the plan says: nothing else.
- **Refused:** r3: `ip route add 10.7.1.0/24 via 10.7.23.2`. Hint: The user’s packets to the pc come over the right line again. But r3 has a typed route for that, and r2 still announces nothing. Delete the route, and let r2 announce the firm’s network.
- **Refused:** r3: `ip route add 10.7.1.0/24 via 10.7.23.2`; r2: `sed -i s/10.7.11.0/10.7.1.0/ /etc/bird/r3.conf`; r2: `birdc configure`. Hint: r2 announces the firm’s network to r3 again. But r3 still has a typed route, and it stays when the network changes. Delete it.

### r2 announced the network of the server to r3

`leak`, Announced, lesson 20.2. Fails with it: `user-to-server`, `r2-announced`. All other checks pass.

> I pay the bills of the firm. Both our lines are full, and the packets are not ours: a user of r3 reaches the server through us.

- **The last hint:** In `/etc/bird/r3.conf` on r2, line 10 lets 10.7.4.0/24 out. It belongs to r4, and not to the firm. r3 prefers what its customer announces, so it sends the packets here.
- **A short way to find it:**
  1. A trace from the user to the server goes through 10.7.23.2, which is r2. So r3 has heard of this way from r2.
  2. *birdc show route export r3* on r2 shows two networks, and one of them is 10.7.4.0/24.
  3. A rule in the file about r3 lets it out.
- **Its mend:** r2: `sed -i 10s/accept/reject/ /etc/bird/r3.conf`; r2: `birdc configure`
- **Another one that passes:** r2: `sed -i 10d /etc/bird/r3.conf`; r2: `birdc configure`
- **Refused:** r2: `sed -i '/10.7.[14].0.24 then/s/accept/reject/' /etc/bird/r3.conf`; r2: `birdc configure`. Hint: The filter about r3 on r2 does not let the firm’s own network out any more. Only line 10 was wrong. Without a number, `sed` changes every line that has the word.
- **Refused:** r3: `sed -i s/200/50/ /etc/bird/r2.conf`; r3: `birdc configure`. Hint: The user’s packets to the server stay away now. But the filter on r2 still lets more out than the firm’s own network.

### r2 took a part of the server’s network from r3

`open-door`, Accepted, lesson 20.3. Fails with it: `pc-to-server`, `r2-accepted`. All other checks pass.

> I pay the bills of the firm. The line to r3 costs far too much this week: what the pc sends to the server goes over it.

- **The last hint:** In `/etc/bird/r3.conf` on r2, the rule for 10.7.4.0/24 has *~* in place of *=*. So it also takes every part of this network. r3 announces such a part, 10.7.4.0/25, and the longest prefix wins.
- **A short way to find it:**
  1. A trace from the pc to the server goes over r3, and one to the user goes over r4. So it is not the whole line.
  2. *ip route* on r2 has a route to 10.7.4.0/25 beside the one to 10.7.4.0/24. The longest prefix wins, whatever the local preference is.
  3. The plan says that r2 refuses this half. In the file about r3, the rule for 10.7.4.0/24 has *~*, which also fits every part.
- **Its mend:** r2: `sed -i s/~/=/ /etc/bird/r3.conf`; r2: `birdc configure`
- **Another one that passes:** r2: `sed -i '5i if net = 10.7.4.0/25 then reject; if net ~ [10.7.4.0/24{25,32}] then reject;' /etc/bird/r3.conf`; r2: `birdc configure`
- **Refused:** r2: `sed -i 6s/accept/reject/ /etc/bird/r3.conf`; r2: `birdc configure`. Hint: The packets to the server take the cheap line again. But what r2 takes from r3 is still not that of the plan: 10.7.3.0/24 and 10.7.4.0/24, and no part of them. The second one is the spare way to the server.
- **Refused:** r3: `sed -i /blackhole/d /etc/bird/bird.conf`; r3: `birdc configure`. Hint: The packets to the server take the cheap line again. But what r2 takes from r3 is still not that of the plan: 10.7.3.0/24 and 10.7.4.0/24, and no part of them. The second one is the spare way to the server.
- **Refused:** r2: `sed -i s/200/400/ /etc/bird/r4.conf`; r2: `birdc configure`. No hint of its own: the page lists what does not work, and what the learner has changed.

### r2 preferred the expensive line

`wrong-favourite`, Chosen, lesson 19.3. Fails with it: `pc-to-server`, `pc-to-user`, `r2-chosen`. All other checks pass.

> I pay the bills of the firm. The line to r3 costs far too much this week: what the pc sends to the server goes over it.

- **The last hint:** In `/etc/bird/r3.conf` on r2, the local preference is 300. The one of r4 is 200, and the highest number wins.
- **A short way to find it:**
  1. A trace from the pc goes over r3, to the server and to the user.
  2. *birdc show route for 10.7.4.10 all* on r2 has both ways. The one from r3 has a longer path, and still it has the `*`.
  3. Its `BGP.local_pref` is 300, and that of the way from r4 is 200.
- **Its mend:** r2: `sed -i s/300/100/ /etc/bird/r3.conf`; r2: `birdc configure`
- **Another one that passes:** r2: `sed -i s/200/400/ /etc/bird/r4.conf`; r2: `birdc configure`
- **Refused:** r2: `sed -i s/300/200/ /etc/bird/r3.conf`; r2: `birdc configure`. Hint: r3 and r4 have the same local preference on r2 now. Then the shorter AS path decides, and for the user’s network that is the one through r3. r4 needs the higher number.

### r2 had a low cost for the slow line

`low-cost`, Chosen, lesson 17.3. Fails with it: `server-to-pc`, `user-to-pc`, `r2-chosen`. All other checks pass.

> On the pc, everything outside the firm still works, but it is slower than last week.

- **The last hint:** In `/etc/bird/ospf.conf` on r2, the slow line, `eth1`, has a cost of 5. The plan says 100. Each router uses its own cost for what it sends, so only the packets to the pc are slow.
- **A short way to find it:**
  1. A trace from the pc shows nothing wrong. But its packets also need a way back.
  2. A trace from the server to the pc goes from r2 to 10.7.21.1, over the slow line.
  3. r1 and r2 are neighbours on both lines. In the file of r2, the slow line has a cost of 5.
- **Its mend:** r2: `sed -i s/5/100/ /etc/bird/ospf.conf`; r2: `birdc configure`
- **Another one that passes:** r2: `sed -i 2s/5/100/ /etc/bird/ospf.conf`; r2: `pkill bird`; r2: `sleep 1`; r2: `bird`
- **Refused:** r2: `sed -i 's/cost 5;/cost 50;/' /etc/bird/ospf.conf`; r2: `birdc configure`. Hint: The packets to the pc take the fast line again. But a number on r2 is still not that of the plan: the fast line costs 10, and the slow one 100.
- **Refused:** r1: `sed -i s/100/1000/ /etc/bird/ospf.conf`; r1: `birdc configure`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** r2: `ip link set eth1 down`; r2: `sed -i s/5/100/ /etc/bird/ospf.conf`; r2: `birdc configure`. No hint of its own: the page lists what does not work, and what the learner has changed.

### Somebody had typed a route on r2

`typed-route`, Passed on, lesson 21.1. Fails with it: `pc-to-server`, `r2-kernel`. All other checks pass.

> I pay the bills of the firm. The line to r3 costs far too much this week: what the pc sends to the server goes over it.

- **The last hint:** On r2, *ip route* has two routes to 10.7.4.0/24. The one through 10.7.23.3 has no *proto bird* and no metric. Somebody typed it, and it wins.
- **A short way to find it:**
  1. A trace from the pc to the server goes over r3.
  2. *birdc show route for 10.7.4.10* on r2 has the `*` at the way through r4. So BIRD has chosen well, and Linux does something else.
  3. *ip route* on r2 has a second route to 10.7.4.0/24, without *proto bird*.
- **Its mend:** r2: `ip route del 10.7.4.0/24 via 10.7.23.3`
- **Another one that passes:** r2: `ip route del 10.7.4.0/24`
- **Refused:** r2: `ip route replace 10.7.4.0/24 via 10.7.24.4`. Hint: The packets to the server take the cheap line again. But a route on r2 is still a typed one, and it stays when the network changes. Delete it: BIRD has a route of its own.

### r4 did not use BFD

`one-sided`, Ready, lesson 21.3. Fails with it: `r4-ready`, `r2-ready`. All other checks pass.

> Yesterday the line to r4 fell silent for a minute. For many seconds, the pc reached nobody outside the firm. We had agreed on two seconds at most.

- **The last hint:** In `/etc/bird/r2.conf` on r4, the last line says *bfd off*. So r2 sends its small packets, and nobody answers. Both routers have to use BFD.
- **A short way to find it:**
  1. Everything works at the moment, and all sessions are up. So the question is how r2 and r4 notice that the line is silent.
  2. *birdc show bfd sessions* on r2 says *Down* for r4, and on r4 it has no line for r2.
  3. The file about r2 on r4 says *bfd off*.
- **Its mend:** r4: `sed -i s/off/on/ /etc/bird/r2.conf`; r4: `birdc configure`
- **Another one that passes:** r4: `sed -i /off/d /etc/bird/r2.conf`; r4: `echo 'bfd on;' >> /etc/bird/r2.conf`; r4: `birdc configure`
- **Refused:** r2: `sed -i 's/time 9/time 3/' /etc/bird/r4.conf`; r2: `birdc configure`. Hint: The hold time is shorter now. But BGP does not allow less than 3 seconds, and the plan says two at most. That needs BFD, on both routers.
- **Refused:** r2: `sed -i s/on/off/ /etc/bird/r4.conf`; r2: `birdc configure`. Hint: r2 does not use BFD with r4 any more, and it was right. Now nobody watches the line. Both routers need *bfd on*.

<!-- end of the faults -->
## Decisions

1. **Two routers for OSPF, with two lines between them.** So there is a cost to choose and a spare way, with one router less than a triangle needs. Four routers and three hosts leave about 23 of 95 MB free.
2. **No BGP inside the firm.** No lesson has it, and only the optional project of Part 4 explains it. r2 passes on to r1 with OSPF what it has heard. The page explains the two words that this brings, *E2* and *external*.
3. **The known mistake of r3** makes the fault `open-door` possible: the filter of r2 is only seen to work when somebody announces something wrong. The mistake is in the plan, so that nobody takes it for the fault. BIRD on r3 has it as *blackhole*, and does not give it to Linux, so
   r3 itself sends to the right place.
4. **The slow line is slow:** each end sends every packet 20 milliseconds later. So the times in a trace fit what the person says.
5. **What counts is what BIRD and Linux do,** and what a filter lets through, and not how a line is written. `compare` on each router asks BIRD for its neighbours, times, costs, sessions and local preferences. For a filter, `filters` starts a second BIRD for a moment, which talks to nobody, has a route to
   each of 20 networks, and asks the filter of the file about each. Comments are taken out first. A rule that asks where a route comes from, such as `source = RTS_OSPF`, would be refused. No lesson has it.
6. **The local preferences are free,** as long as that of r4 is the higher one on r2. The costs, the times and the AS numbers are those of the plan.
7. **Two false numbers that fit** bring a session up. They are refused: the plan has the real ones.
8. **The files have to be read.** A file that is right, and that BIRD has not read, is not a mend, and one that BIRD cannot read would stop it at the next start. This is a part of the layer Ready, and has a hint of its own.
9. **Check waits first.** `rN-settled` on each router is true as soon as the neighbours, the sessions and the ways of the plan are there. It gives up when nothing has changed for seven seconds. So a Check of a broken network takes some seconds longer, and a right mend is not refused because it is new.
10. **A fault ends when it shows.** Where that takes time, its script waits until each router has the new way, or has lost the old one.
11. **`as-planned` starts BIRD again only where it has to:** where a link, an address or a typed route was changed, or BIRD does not run. Else the files are put back, and BIRD reads them. That takes 2 to 5 seconds, and 14 with a new start.
12. **Two sentences of a person have only one fault,** the leak and BFD. What strangers do in the firm, and what happened yesterday, cannot be said in the words of another fault. The others share theirs.
13. **Left out:** two networks with one AS number (19.1), because it needs two wrong files, and a mend is in one place here; a gateway of two routers (21.4), because it needs a third router in the firm.
14. **Different from the tasks and the project of Part 4.** The faults are those of the lessons, and some of them are in the chapter tasks too. New is that only one is there, that the page does not say in which chapter to look, and that four of the six complaints fit two or more faults.

## Manuals panel

bird(8), ip-link(8), ip-route(8), ping(8) and traceroute(1). No note says what is wrong.

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), on the site's own machine, with this scenario. In `spike/v86`:

```sh
node bench/first-network.mjs --steps ./find-the-fault-routing-steps.mjs
```

It has 241 expectations, and each of them held. For every fault they prove that

- the fault makes the listed checks fail, and all others pass;
- the commands of the short way to find it print what the page says;
- each refused mend above gives the listed result, and the page has the hint above for it. No such hint fits before the learner has changed anything;
- the page's mend and another one pass every check.

They also prove that `as-planned` brings every host back after a learner has changed much, and that a build with a fault gives the same as the fault on a network that runs.

- **The page:** `tests/find-the-fault-routing-browser.cjs` finds every fault once, half of them at 390 px light and half at 1200 px dark, with wrong mends, every hint, the answer, Reset network, a reload and the end. All 120 checks passed, also with the browser's
  processor at a third of its speed and the browser test of chapter 21 beside it. At full speed it takes about 9 minutes, and slowed down like this it took 37.
- **Memory:** with the whole network up, `free` shows 23 of 95 MB available.
- **Time:** a build takes 18 seconds at full speed. A fault shows after at most 5 seconds.

What the guest and the reviews taught:

- In the new text of `sed`, a dot is a dot. The first answers wrote `hello.1` into the file, and BIRD refused it.
- A hint about a filter has to ask the filter, and not the way of the packets: a typed route brings the packets back too.
- A layer that looks at a file is good as soon as the file is right. So Hint says once more at Ready that BIRD has not read it.

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- Nothing was run on a real phone. No learner has tried the page.
- No line falls silent on this page. That r2 and r4 notice in time is read from the times that BIRD uses, and chapter 21 measured what such times do.

## What I left out

- **A line that falls silent for the learner to test,** as in chapter 21, for the fault `one-sided`.
- **Two networks with one AS number,** and **a gateway of two routers:** see decision 13.
