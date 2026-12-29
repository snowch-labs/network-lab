# The practice page of Part 6: Find the fault, in a data centre

An optional page at the end of Part 6. The page is `site/practice/find-the-fault-data-centre/`, its id is `practice-6`, and its network is `scenarios/practice-data-centre`.
How a practice page works, and why, is in [find-the-fault.md](find-the-fault.md). Here stands what is this page's own. The texts are in `index.html` and `practice-faults.mjs`, and the steps
file and the browser test read the same data.

**Relies on:** chapters 27 to 29, and what they rely on: chapters 1 to 9, 17 to 19, and lessons 16.1, 16.5, 16.7 and 24.3. The page says so in its first lines.

**What is new against the pages of Parts 2 and 3:** half of the faults stop nothing. A fabric has two of almost everything, so somebody only notices that the work is not shared.

## The network

```text
        spine1 AS 65200      spine2 AS 65200        each spine has a cable to each leaf

        leaf1 AS 65010       leaf2 AS 65020
        lo 10.255.7.1        lo 10.255.7.2
            |                  |        |
          office             web1      web2         AS 65060, both with 10.7.50.1/24 on lo
       10.7.1.11 to .22   10.7.2.11  10.7.2.12
        10.7.5.10         10.7.5.11  10.7.5.12      the inner network, number 20, in both racks
```

A weather service. The twelve computers of the office are one host, as in chapter 29. They get the forecast at the shared address 10.7.50.1 from web1 or web2, which announce it to leaf2 with BGP. The inner network is the
stretched one: VXLAN with EVPN joins the second card of the office and those of both servers. Forecasters put new forecasts on the servers through it.
The page shows the whole plan: addresses, AS numbers, sessions, both small files of a leaf, what should work, and the command for each.


## The hints of the layers

| Layer | When it is good | When it is not |
|---|---|---|
| Link | Every interface is on. | One interface is not on. |
| Address | Every cable has the addresses of the plan at both ends. | One host does not have just the addresses of the plan on its cables. |
| Session | Every session is up, with the AS numbers of the plan. | One session is not up, or not with the numbers of the plan. |
| Route | Every host sends its packets the ways that the plan says. | One host does not send its packets the ways that the plan says. |
| Tunnel ends | Each leaf has its own address, and the other leaf has a route to it. | One end of the tunnel is not as the plan says. |
| Inner network | On both leaves, the ports are in the switch, and each leaf takes the news of the other. | The inner network is not as the plan says on one of the leaves. |
| Service | Both servers have the shared address of the plan, and give the page. | One server is not as the plan says. |

## The faults

| Fault | Layer | Lesson | What somebody says |
|---|---|---|---|
| `cable-off` The interface of leaf1 to spine2 was off | link | 27.3 | Everything works. But I read the counters of our spines, and one of them carries far more than the other. They should share the work. |
| `cable-address` spine2 had a wrong address on its cable to leaf2 | address | 27.1 | Everything works. But I read the counters of our spines, and one of them carries far more than the other. They should share the work. |
| `web2-number` web2 expected another AS number from leaf2 | session | 29.1 | We pay for two servers, and one of them has nothing to do. Every computer of the office gets its forecast from the other one. |
| `one-way` leaf1 used only one of its two ways | route | 27.2 | Everything works. But I read the counters of our spines, and one of them carries far more than the other. They should share the work. |
| `typed-route` Somebody had typed a route on spine1, and it led back to leaf1 | route | 27.3 | Some computers of the office get the forecast, and others get only an error. It is always the same ones. |
| `same-end` leaf2 had leaf1’s own address | tunnel | 28.1 | I have a new forecast, and I cannot put it on the servers. The office gets no reply from them in the inner network. The page still opens, with the old forecast. |
| `other-mark` leaf1 had another route target than leaf2 | network | 28.2 | I have a new forecast, and I cannot put it on the servers. The office gets no reply from them in the inner network. The page still opens, with the old forecast. |
| `port-out` The port of the servers was not in the switch of leaf2 | network | 28.2 | I have a new forecast, and I cannot put it on the servers. The office gets no reply from them in the inner network. The page still opens, with the old forecast. |
| `longer-prefix` web1 announced only half of the shared network | service | 29.2 | We pay for two servers, and one of them has nothing to do. Every computer of the office gets its forecast from the other one. |
| `page-off` nginx did not run on web2, and web2 still got visitors | service | 29.3 | Some computers of the office get the forecast, and others get only an error. It is always the same ones. |

### The interface of leaf1 to spine2 was off

`cable-off`, link, lesson 27.3. Fails with it: `rack1-uses-both-spines`, `rack2-uses-both-spines`, `leaf1-link`, `spine2-knows-both-leaves`, `leaf1-route`, `leaf2-route`, `spine2-route`. All other checks pass.

> Everything works. But I read the counters of our spines, and one of them carries far more than the other. They should share the work.

- **The last hint:** On leaf1, `eth2` leads to spine2, and it has no `UP` in its first line. Which command turns an interface on?
- **A short way to find it:**
  1. On both leaves, *ip route* shows only one way to the other rack, through spine1. So the way through spine2 is missing in both directions.
  2. *birdc show protocols* on spine2 shows that leaf1 is not *Established*, and leaf2 is.
  3. *ip link* on leaf1 shows `eth2`, the cable to spine2, without `UP`.
- **Its mend:** leaf1: `ip link set eth2 up`
- **Another one that passes:** leaf1: `ip link set dev eth2 down`; leaf1: `ip link set dev eth2 up`
- **Refused:** leaf2: `ip link set eth2 down`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** leaf2: `ip route add 10.7.1.0/24 nexthop via 10.7.12.1 nexthop via 10.7.22.1`. Hint: leaf2 has a route that somebody typed. It stays as it is when a cable breaks, and BGP cannot change it. Take it away again: BIRD brings the routes.

### spine2 had a wrong address on its cable to leaf2

`cable-address`, address, lesson 27.1. Fails with it: `rack1-uses-both-spines`, `rack2-uses-both-spines`, `spine2-address`, `spine2-knows-both-leaves`, `leaf1-route`, `leaf2-route`, `spine2-route`. All other checks pass.

> Everything works. But I read the counters of our spines, and one of them carries far more than the other. They should share the work.

- **The last hint:** The cable between spine2 and leaf2 is 10.7.22.0/24, and the spine has the address that ends in .1. But `eth1` of spine2 has 10.7.22.11. Take it away, and give this interface the right one.
- **A short way to find it:**
  1. *birdc show protocols* on spine2 shows that leaf2 is not *Established*, and leaf1 is.
  2. All interfaces are on, so compare the addresses at both ends of this cable. leaf2 has 10.7.22.2, as in the plan.
  3. *ip addr* on spine2 shows 10.7.22.11 on `eth1`, and the plan says 10.7.22.1.
- **Its mend:** spine2: `ip addr del 10.7.22.11/24 dev eth1`; spine2: `ip addr add 10.7.22.1/24 dev eth1`
- **Another one that passes:** spine2: `ip addr flush dev eth1`; spine2: `ip addr add 10.7.22.1/24 dev eth1`
- **Refused:** spine2: `ip addr add 10.7.22.1/24 dev eth1`. Hint: spine2 has the address of the plan now. But it still has the wrong one beside it. Take that one away.
- **Refused:** leaf2: `sed -i s/10.7.22.1/10.7.22.11/ /etc/bird/spine2.conf`; leaf2: `birdc configure`. Hint: Both spines share the work again. But now the file on leaf2 names another address for spine2 than the plan. Put it back, and mend the address on spine2 if you have not done it yet.
- **Refused:** spine2: `ip addr del 10.7.22.11/24 dev eth1`. No hint of its own: the page lists what does not work, and what the learner has changed.

### web2 expected another AS number from leaf2

`web2-number`, session, lesson 29.1. Fails with it: `both-servers-get-visitors`, `web2-session`, `leaf2-knows-both-servers`. All other checks pass.

> We pay for two servers, and one of them has nothing to do. Every computer of the office gets its forecast from the other one.

- **The last hint:** In the file `/etc/bird/leaf2.conf` on web2, the number after the neighbour is 65010. That is leaf1. leaf2 has 65020. Change it, and let BIRD read the file again.
- **A short way to find it:**
  1. On leaf2, *ip route* has only one way to 10.7.50.0/24, through web1. So web2 does not announce it, or leaf2 does not hear it.
  2. *birdc show protocols* on leaf2 shows that the session with web2 is not *Established*.
  3. The file about leaf2 on web2 has the AS number 65010, and the plan says 65020.
- **Its mend:** web2: `sed -i s/65010/65020/ /etc/bird/leaf2.conf`; web2: `birdc configure`
- **Another one that passes:** web2: `sed -i s/65010/65020/ /etc/bird/leaf2.conf`; web2: `pkill bird; sleep 1; bird`
- **Refused:** web2: `sed -i s/65010/65020/ /etc/bird/leaf2.conf`. Hint: The file on web2 has the right numbers now. But BIRD reads a file only when you tell it to. On web2, run *birdc configure*.
- **Refused:** leaf2: `sed -i s/65020/65010/ /etc/bird/web2.conf`; leaf2: `birdc configure`. Hint: web2 gets visitors again. But now leaf2 does not have the numbers of the plan. Put its file back, and mend the one on web2 if you have not done it yet.
- **Refused:** web2: `sed -i s/65010/65020/ /etc/bird/leaf2.conf`; web2: `pkill bird`. Hint: BIRD does not run on web2 now. Type `bird` there to start it. When it says *syntax error*, there is a mistake in a file: mend that line first.
- **Refused:** leaf2: `sed -i s/65060/65061/ /etc/bird/web2.conf`; web2: `sed -i s/65010/65020/ /etc/bird/leaf2.conf`; web2: `birdc configure`. Hint: web2 gets visitors again. But now leaf2 does not have the numbers of the plan. Put its file back, and mend the one on web2 if you have not done it yet.

### leaf1 used only one of its two ways

`one-way`, route, lesson 27.2. Fails with it: `rack1-uses-both-spines`, `leaf1-route`. All other checks pass.

> Everything works. But I read the counters of our spines, and one of them carries far more than the other. They should share the work.

- **The last hint:** leaf1 has a session with both spines, and gives Linux only one of the two ways. The file `/etc/bird/ways.conf` says *merge paths off*. On leaf2 it says *on*. Change it, and let BIRD read the file again.
- **A short way to find it:**
  1. Every session is up, on both spines.
  2. *ip route* on leaf2 shows two ways to rack 1, with *nexthop*. On leaf1, there is only one way to rack 2.
  3. `/etc/bird/ways.conf` on leaf1 says *merge paths off*.
- **Its mend:** leaf1: `sed -i s/off/on/ /etc/bird/ways.conf`; leaf1: `birdc configure`
- **Another one that passes:** leaf1: `echo "merge paths yes;" > /etc/bird/ways.conf`; leaf1: `pkill bird; sleep 1; bird`
- **Refused:** leaf1: `sed -i s/off/on/ /etc/bird/ways.conf`. Hint: The file on leaf1 is right now. But BIRD reads a file only when you tell it to. On leaf1, run *birdc configure*.
- **Refused:** leaf1: `ip route add 10.7.2.0/24 nexthop via 10.7.11.1 nexthop via 10.7.21.1`. Hint: leaf1 has a route that somebody typed. It stays as it is when a cable breaks, and BGP cannot change it. Take it away again: BIRD brings the routes.
- **Refused:** leaf1: `echo "# merge paths on;" >> /etc/bird/ways.conf`; leaf1: `birdc configure`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** leaf1: `sed -i s/off/on/ /etc/bird/ways.conf`; leaf1: `birdc configure`; spine2: `pkill bird`. Hint: BIRD does not run on spine2 now. Type `bird` there to start it. When it says *syntax error*, there is a mistake in a file: mend that line first.

### Somebody had typed a route on spine1, and it led back to leaf1

`typed-route`, route, lesson 27.3. Fails with it: `office-gets-the-forecast`, `spine1-route`. All other checks pass.

> Some computers of the office get the forecast, and others get only an error. It is always the same ones.

- **The last hint:** spine1 has two lines for 10.7.50.0/24. The one without *proto bird* was typed, and it leads to 10.7.11.2, which is leaf1. It has no metric, so it wins. Take it away, and the one of BIRD is used.
- **A short way to find it:**
  1. The pages that come can all be from one server. But the other one is well too: from leaf2, *curl http://10.7.2.11* and *curl http://10.7.2.12* both give the page. So something goes wrong before leaf2.
  2. leaf1 shares the computers out between the two spines, so perhaps one spine is good and the other is not. Compare the routes of the two.
  3. *ip route* on spine1 has a line for 10.7.50.0/24 without *proto bird*. It leads to 10.7.11.2, which is leaf1, where the packets came from.
- **Its mend:** spine1: `ip route del 10.7.50.0/24 via 10.7.11.2`
- **Another one that passes:** spine1: `ip route del 10.7.50.0/24`; spine1: `ip route del 10.7.50.0/24`
- **Refused:** spine1: `ip route replace 10.7.50.0/24 via 10.7.12.2`. Hint: All twelve computers get the forecast again. But spine1 still has a route that somebody typed. It stays as it is when a leaf or a cable fails. BIRD has a route for this network too, so leave only that one.
- **Refused:** leaf1: `ip link set eth1 down`; spine1: `ip route del 10.7.50.0/24 via 10.7.11.2`. No hint of its own: the page lists what does not work, and what the learner has changed.

### leaf2 had leaf1’s own address

`same-end`, tunnel, lesson 28.1. Fails with it: `office-reaches-web1`, `office-reaches-web2`, `leaf2-tunnel`, `leaf1-has-a-way-to-leaf2`, `leaf2-has-a-way-to-leaf1`. All other checks pass.

> I have a new forecast, and I cannot put it on the servers. The office gets no reply from them in the inner network. The page still opens, with the old forecast.

- **The last hint:** On `lo`, leaf2 has 10.255.7.1. That is the address of leaf1. The plan gives leaf2 the address 10.255.7.2, with /32. Take the wrong one away, and add the right one.
- **A short way to find it:**
  1. The page opens, so the way between the racks is good. Only the inner network is cut, and it needs the tunnel between the leaves.
  2. *ip route* on a spine has no line for 10.255.7.2. So nobody announces leaf2’s own address.
  3. *ip addr* on leaf2 shows 10.255.7.1 on `lo`, the address of leaf1.
- **Its mend:** leaf2: `ip addr del 10.255.7.1/32 dev lo`; leaf2: `ip addr add 10.255.7.2/32 dev lo`
- **Another one that passes:** leaf2: `ip addr flush dev lo`; leaf2: `ip addr add 10.255.7.2 dev lo`
- **Refused:** leaf2: `ip addr add 10.255.7.2/32 dev lo`. Hint: leaf2 announces its own address now. But it still has that of leaf1 too. So it sends to itself what is meant for leaf1. Take that address away.
- **Refused:** leaf2: `ip addr del 10.255.7.1/32 dev lo`. No hint of its own: the page lists what does not work, and what the learner has changed.

### leaf1 had another route target than leaf2

`other-mark`, network, lesson 28.2. Fails with it: `office-reaches-web1`, `office-reaches-web2`, `leaf1-network`, `leaf1-has-the-other-end`, `leaf2-has-the-other-end`. All other checks pass.

> I have a new forecast, and I cannot put it on the servers. The office gets no reply from them in the inner network. The page still opens, with the old forecast.

- **The last hint:** In `/etc/bird/net20.conf` on leaf1, the first number of the route target is 65010. The plan says 65000, on both leaves. Change it, let BIRD read the file again, and then restart net20.
- **A short way to find it:**
  1. Each leaf has its own address, and the other one has a route to it. So the ends of the tunnel are good.
  2. *bridge fdb show dev vxlan20* has no line with zeros on either leaf: neither takes the news of the other.
  3. `/etc/bird/net20.conf` is not the same on the two leaves. leaf1 has 65010 in its route target, and the plan says 65000.
- **Its mend:** leaf1: `sed -i s/65010/65000/ /etc/bird/net20.conf`; leaf1: `birdc configure`; leaf1: `birdc restart net20`
- **Another one that passes:** leaf1: `sed -i s/65010/65000/ /etc/bird/net20.conf`; leaf1: `pkill bird; sleep 1; bird`
- **Refused:** leaf1: `sed -i s/65010/65000/ /etc/bird/net20.conf`. Hint: The file on leaf1 is right now. But BIRD still uses what it read before. On leaf1, run *birdc configure*, and then *birdc restart net20*.
- **Refused:** leaf1: `sed -i s/65010/65000/ /etc/bird/net20.conf`; leaf1: `birdc configure`. Hint: The file on leaf1 is right now. But BIRD still uses what it read before. On leaf1, run *birdc configure*, and then *birdc restart net20*.
- **Refused:** leaf2: `sed -i s/65000/65010/ /etc/bird/net20.conf`; leaf2: `birdc configure`; leaf2: `birdc restart net20`. Hint: Each leaf takes the news of the other now. But the file on leaf1 does not have the route target of the plan, and the next leaf would not fit. Mend leaf1, and put leaf2 back if you have changed it.
- **Refused:** leaf1: `sed -i s/65010/65000/ /etc/bird/net20.conf`; leaf1: `birdc configure`; leaf1: `birdc restart net20`; leaf2: `ip link set eth3 nomaster`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** leaf2: `sed -i s/65000/65010/ /etc/bird/net20.conf`; leaf1: `sed -i s/65010/65000/ /etc/bird/net20.conf`; leaf1: `birdc configure`; leaf1: `birdc restart net20`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The port of the servers was not in the switch of leaf2

`port-out`, network, lesson 28.2. Fails with it: `office-reaches-web1`, `office-reaches-web2`, `leaf2-network`. All other checks pass.

> I have a new forecast, and I cannot put it on the servers. The office gets no reply from them in the inner network. The page still opens, with the old forecast.

- **The last hint:** The inner network of rack 2 comes in at `eth3` of leaf2, and *bridge link* there does not show this port. Put it into the switch br20, as in lesson 4.1.
- **A short way to find it:**
  1. Both leaves have a line with zeros for the other one, so the tunnel is good, and each takes the news of the other.
  2. web1 and web2 reach each other in the inner network, but not the office. So something is missing between them and the tunnel, on leaf2.
  3. *bridge link* on leaf2 shows only `vxlan20`. On leaf1, it shows `eth3` too.
- **Its mend:** leaf2: `ip link set eth3 master br20`
- **Another one that passes:** leaf2: `ip link set dev eth3 master br20 up`
- **Refused:** leaf2: `ip link set eth3 up`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** leaf2: `ip addr add 10.7.5.1/24 dev eth3`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** leaf2: `ip link set eth3 master br20`; leaf2: `birdc disable net20`. Hint: In BIRD on leaf2, net20 is not up. After a change of a port that can happen. Run *birdc restart net20* there once more.

### web1 announced only half of the shared network

`longer-prefix`, service, lesson 29.2. Fails with it: `both-servers-get-visitors`, `web1-service`. All other checks pass.

> We pay for two servers, and one of them has nothing to do. Every computer of the office gets its forecast from the other one.

- **The last hint:** On `lo`, web1 has 10.7.50.1/25, and the plan says /24. The longest prefix wins, so web1 gets every visitor. Take the wrong address away, and add the right one.
- **A short way to find it:**
  1. leaf2 has a session with both servers, so both can announce something.
  2. *ip route* on leaf2 has two lines for the service: 10.7.50.0/25 through web1, and 10.7.50.0/24 through web2. The longest prefix wins.
  3. *ip addr show dev lo* on web1 shows /25, and the plan says /24.
- **Its mend:** web1: `ip addr del 10.7.50.1/25 dev lo`; web1: `ip addr add 10.7.50.1/24 dev lo`
- **Another one that passes:** web1: `ip addr flush dev lo`; web1: `ip addr add 10.7.50.1/24 dev lo`
- **Refused:** web1: `ip addr add 10.7.50.1/24 dev lo`. Hint: web1 has the address of the plan now. But it also has the one with /25, and still announces it. Take that one away.
- **Refused:** web1: `ip addr del 10.7.50.1/25 dev lo`. Hint: web1 does not have the shared address of the plan now. It needs 10.7.50.1/24 on `lo`, and no other one.
- **Refused:** web2: `ip addr del 10.7.50.1/24 dev lo`; web2: `ip addr add 10.7.50.1/25 dev lo`. Hint: The two servers share the visitors again. But they announce only half of the network, and the plan says /24. Give both servers the address of the plan.
- **Refused:** web1: `ip addr del 10.7.50.1/25 dev lo`; web1: `ip addr add 10.7.50.1/24 dev lo`; web2: `pkill nginx`. No hint of its own: the page lists what does not work, and what the learner has changed.

### nginx did not run on web2, and web2 still got visitors

`page-off`, service, lesson 29.3. Fails with it: `office-gets-the-forecast`, `web2-service`. All other checks pass.

> Some computers of the office get the forecast, and others get only an error. It is always the same ones.

- **The last hint:** web2 announces the shared address, so it gets its share of the visitors. But its web server, nginx, does not run. Type its name to start it.
- **A short way to find it:**
  1. All the pages that come are from web1. So the computers with an error are those that leaf2 sends to web2.
  2. From leaf2, *curl http://10.7.2.11* gives a page, and *curl http://10.7.2.12* says *Failed to connect*. A ping to 10.7.2.12 works.
  3. BIRD on web2 runs, and announces the shared address. nginx does not run there.
- **Its mend:** web2: `nginx`
- **Another one that passes:** web2: `nginx -t`; web2: `nginx; sleep 1; nginx -s reload`
- **Refused:** web2: `ip addr del 10.7.50.1/24 dev lo`. Hint: Every computer gets the forecast now, because web2 gets no visitors any more. But the plan has two servers. Let web2 announce the shared address again, and start its web server if you have not done it yet.
- **Refused:** web1: `pkill bird`; web2: `nginx`. Hint: BIRD does not run on web1 now. Type `bird` there to start it. When it says *syntax error*, there is a mistake in a file: mend that line first.

## Decisions

1. **The smallest fabric that carries the faults:** two spines, two leaves, two servers and one host for the office. A third leaf would need one more BIRD and teach nothing new here. The office and the servers have a
   second card in the inner network, so no more hosts are needed for it.
2. **EVPN, and not typed tunnel ends.** With them, the route target (28.2) could not be wrong. The seven hosts, six of them with BIRD 2.20.1, leave 16 to 21 of 95 MB available at rest, and 8 to 13 MB while many checks run side by side. So the page has few lanes. BIRD with EVPN is the same program on
   every host, so Linux keeps it in memory once.
3. **Five faults of ten stop nothing.** The quote then says what somebody counts: the share of the spines, or the work of the servers. *Check* reads the ways in Linux and
   not the counters, because the shares depend on who sends to whom.
4. **The quotes do not name a spine or a server.** Who is idle is for the learner to find, and it is not always the one that is to blame.
5. **leaf1 and leaf2 choose alike.** Linux works out one number from the two addresses, the same on both leaves. So everybody whom leaf1 sends through one spine can get the same server, and with the
   typed route on spine1 all pages that come are from web2. That looks like a fault of web1. The answer says so, and shows how to rule it out. No text or check names a computer or a spine that it gets.
6. **leaf2 has the address of leaf1,** and not a wrong digit as in the task of chapter 28. Somebody copied a file. The other values that look like copies are the AS number of leaf1 on web2, and
   in the route target of leaf1.
7. **The project of Part 6 has another story and none of these faults:** there, the learner fills in the values of a new leaf, sets weights, and takes a spine out of use.
8. **Check compares the files too,** without comments and blanks. Otherwise a wrong line that BIRD has not read yet would pass, and break the session at its next start. A comment neither hides a line nor stands for one.
9. **How long Check waits.** Each spine and leaf waits until it is as planned, or until nothing has changed there for 12 seconds. The longest timer of BIRD here is the hold time, 9 seconds. So a right mend is
   seen at once, and a wrong one after 12 seconds.
10. **127.0.0.1 may be missing.** Somebody who empties `lo` and gives it the right address has mended the fault.
11. **Left out:** two leaves that announce one host (28.3), because it needs an eighth host; a server without the shared address, because 29.1 and the task of chapter 29 have it; a watch on the servers (29.3),
    because its curl each second costs a slow phone much; and a spine that does not know a leaf, because the project has it.

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium) with BIRD 2.20.1, on the site's own machine. In `spike/v86`:

```sh
node bench/first-network.mjs --steps ./find-the-fault-data-centre-steps.mjs
```

It has 280 expectations, and each of them held. For every fault they prove what the steps of [find-the-fault.md](find-the-fault.md) prove: which checks fail and that all others pass, what the short way to find it says, each refused
mend above with its hint, the page's mend and another one. They also prove that every host is back to the plan after a learner has changed much, and that a build with a fault gives the same as the fault on a network that runs.

`tests/find-the-fault-data-centre-browser.cjs` goes through five faults at 390 px light and five at 1200 px dark, with a Check before the mend, wrong mends, hints, the answer, Reset network, a reload, Another fault and the end. Both
widths side by side took 12 minutes on four processors, for a part of the time beside four more guests.
With the browser’s processor at a third of its speed, and at first beside four more guests, both widths took 48 minutes and passed. The 12 minutes are from the version before the last review, which changed only texts and hints.

What the guest taught:

- **A build takes 24 to 30 seconds** on this computer, and going back to the plan 9 to 13.
- **BIRD 2.20.1 can miss that vxlan20 is a tunnel.** When its port was taken out of the switch and put back, and net20 is restarted at once, BIRD says *Interface vxlan20 is not VXLAN*, and net20 stays down. One
  more `birdc restart net20` helps, and a hint says so. `as-planned` therefore does not touch a port that is right.
- **A route of BIRD that somebody deletes** came back only after a minute. The spines and leaves now look every five seconds.

**Not verified**

- Nothing was run on a real phone. 8 to 13 MB were left at the lowest while checks ran.
- No learner has tried the page.
- Another machine can give another server to a computer. No text depends on it, but only one machine was tried.
