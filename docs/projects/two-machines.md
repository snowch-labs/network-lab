# Containers on two machines

The third project of the final part, "Rebuild real systems": five steps on one network. The learner joins the containers of two
machines with routes, as Flannel's *host-gw* does, with VXLAN, as Flannel does by default, and with BGP, as Calico does. The network is the scenario
`scenarios/two-machines`, in the shared format. Every command below was run in a real guest: see "What I verified".

**Relies on:** chapters 2 (`ip neigh`, tcpdump), 5 (routes, a route back, forwarding), 18 (BGP sessions, the file for BIRD, `export`), 22 (namespaces,
cables, bridges, `ip -n`) and 24 (VXLAN). Also a switch's table (4.2), `ping -M do` (7.3) and `sed -i` (8.2). It starts where the project of Part 5 ends, which is a container
network on one machine.

## Summary

| Step | What the learner does | Ideas from | What is in the way |
|---|---|---|---|
| 1. Two containers on each machine | Joins a second container to the bridge of each machine | 22.2 to 22.4, 5.2 | db has no cable, and the interface of mail is not set up |
| 2. Why on one machine only? | Follows a packet, and chooses why it gets no further | 5.1, 5.2, 6.1 | A question alone: the network stays as it is |
| 3. Join the machines with routes | Gives each machine one route to the other containers | 5.2, 5.5 | No route, there or back |
| 4. Do it again with VXLAN | Sends the route through a tunnel, and enters the other machine by hand | 24.3, 2.3, 4.2, and the manual | The tunnel learns nothing, so ARP gets nowhere |
| 5. Do it again with BGP | Finishes two files for BIRD, and compares what the link carries | 18.1, 18.3, 2.2, 7.3 | No neighbour is named, and nothing is announced |

How to read this document: quoted text (`>`) is what the learner reads. Hints are tried from the top, and the first one that fits is shown. NODE is node1 or node2,
OTHER the other one, and node1 is tried first.

The introduction:

> Kubernetes runs containers on many machines, which it calls nodes. By default, every container can reach every other one, even on another machine. In this project you build such a network by hand, with two machines. You join them in three ways, one after the other, and compare what the link between them carries.
>
> You need chapters 2, 5, 18, 22 and 24 and what they build on, and one word from the manual. You need no Kubernetes. There are five steps, all on the same two machines, and the page checks each one. The project is optional.
>
> Kubernetes gives an address to a *pod*: one container, or a few that belong together. Here each container stands for a pod.
>
> The page remembers your step. The network itself lives in this tab only. When you come back later, the page builds it again as it is at the start of your step.

---

## Step 1: Two containers on each machine

```text
  node1  192.168.10.1 ───── link ───── node2  192.168.10.2
    br0  10.244.1.1                      br0  10.244.2.1
    ├─ web   10.244.1.10                 ├─ shop  10.244.2.10
    └─ db    10.244.1.20                 └─ mail  10.244.2.20
```

Picture: yes. In step 1, db and mail are drawn with a broken line, and db has no cable. Steps 2, 3 and 5 show all four joined. Step 4 shows the two ends of the tunnel with their addresses.

> node1 and node2 are two machines on one link. Each has a switch of its own, the bridge `br0`, and a network for its containers. The containers are namespaces, as in chapter 22.
>
> web and shop are ready. db and mail are not. db has only its loopback. mail has a cable to the bridge, and nobody has set up its interface. Finish both, so that each is on the network of its machine. Each gets one address, and no other:
>
> | Container | On | Address |
> |---|---|---|
> | db | node1 | 10.244.1.20/24 |
> | mail | node2 | 10.244.2.20/24 |
>
> They also need a way out of their own network. web and shop have one: look at how these two are joined.
>
> **Done when:** the two containers of each machine reach each other. db and mail have the addresses of the table, and a default route as web and shop have.

Tabs: node1, node2.

Closed hints, and what else is closed on the page:

> **Hint 1.** A cable has two ends (lessons 22.2 and 22.3). One is an interface in the container. The other one is a port of `br0`.
>
> **Hint 2.** An end that you move into a namespace is off, and has no address. A port of a bridge has to be on too.
>
> **Hint 3.** The way out is a default route (lesson 5.2). The router of a container is its own machine, at the address of `br0`.
>
> **Outline.**
>
> 1. Look at the ports of the bridge on node1, and at the address and the routes of web.
> 2. Make a cable with one end in db.
> 3. Make the other end a port of the bridge, and turn it on.
> 4. In db, give the end its address, turn it on, and add the default route.
> 5. Do the last part for mail on node2. Its cable is there already.

| Check | Must |
|---|---|
| `NODE-has-no-address-too-many` | pass: the machine itself has no address of the containers but that of `br0` |
| `NODE-is-as-it-was` | pass: the address on the link, in no bridge, `br0` with its address, forwarding on, no rule of nftables, and the first container with its address, its route and a reply from `br0` |
| `db-is-plugged-in`, `db-has-its-address`, `db-has-a-way-out`, `db-reaches-web`, and the same four for mail | pass |
| `-has-an-end`, `-has-the-right-one`, `-has-a-taken-address`, `-has-no-prefix`, `-end-is-on`, `-ports-are-on` of db and mail | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `NODE-has-no-address-too-many` fails | The machine itself has an address of the containers. Take it away |
| `db-has-a-taken-address` passes | db has the address of web or of `br0`. Take it away |
| `NODE-is-as-it-was` fails | Something that was right at the start has changed. **Reset network** |
| `db-has-an-end` fails | db has no cable yet, and where its two ends belong |
| `db-is-plugged-in` fails | The other end is not a port of `br0`: compare with that of web |
| `db-has-its-address` fails, `db-has-the-right-one` passes | A second address. Take it away |
| It fails, `db-has-no-prefix` passes | The address is there without `/24` |
| It fails | Not just the address of the table yet |
| `db-end-is-on` fails | The interface in db is off |
| `db-ports-are-on` fails | A port of `br0` is off |
| `db-has-a-way-out` fails | Not the one default route that it needs: compare with web |
| Any other result | No reply from web: **Reset network** |

Passed:

> **Step 1 is done.** Each machine has a switch of its own, with two containers on it.

Answer (shown after three wrong Checks):

> On node1:
>
> ```sh
> ip link add to-db type veth peer name eth0 netns db
> ip link set to-db master br0 up
> ip -n db addr add 10.244.1.20/24 dev eth0
> ip -n db link set eth0 up
> ip -n db route add default via 10.244.1.1
> ```
>
> On node2:
>
> ```sh
> ip -n mail addr add 10.244.2.20/24 dev eth0
> ip -n mail link set eth0 up
> ip -n mail route add default via 10.244.2.1
> ```

---

## Step 2: Why on one machine only?

> web and db reach each other. But web and shop do not. And yet the two machines are joined by a link, and node1 reaches node2.
>
> Find out where the packet of web gets stuck, and why. Look only: change nothing yet. Then choose an answer.
>
> Linux limits how often it sends the same message. When ping prints no message, run it again.
>
> **Done when:** you have chosen the right answer.

Tabs: node1, node2.

Closed hints, and what else is closed on the page:

> **Hint 1.** Ping shop from web. Whose address does the message come from? The picture shows who has it.
>
> **Hint 2.** Follow the packet. Where does the default route of web lead? And what does the next router need, so that it can pass the packet on (lesson 5.2)?
>
> **Outline.**
>
> 1. Ping shop from web, and read the message.
> 2. Find the host that sent the message.
> 3. Look at the routes of this host.

The question: "Why does web get no reply from shop?"

| Choice | Text | Reply |
|---|---|---|
| A | The two bridges are not joined. Containers reach each other only when they are on one switch. | **Not this one.** Two containers need no common switch. A router can stand between their networks, as in chapter 5, and here each machine is a router. Who says in the output of ping that it cannot go on? |
| B | web has no route out of its own network, so the packet never leaves web. | **Not this one.** web has a default route, and it leads to node1. Look at it on node1: `ip -n web route` Then ping shop from web. Whose address does the message come from? |
| C (answer) | The packet gets to node1, and node1 has no route to the network of shop. | **Right.** web sends its packet to node1, by its default route. node1 is the router there, and it says *Destination Net Unreachable*: it has no route to 10.244.2.0/24. |
| D | The packet gets to shop, but node2 has no route for the reply. | **Not this one.** It is true that node2 has no way back. But nothing has come to node2 yet. When only the way back is missing, ping stays silent. Here it prints a message. Whose address does the message come from? |

After three wrong answers:

> It is C. On node1, ping shop from web:
>
> ```sh
> ip netns exec web ping -c 1 10.244.2.10
> ```
>
> The message comes from 10.244.1.1. This is node1, so the packet got there. Then look at the routes of node1:
>
> ```sh
> ip route
> ```
>
> None of them is for 10.244.2.0/24.

Passed:

> node2 has no route to 10.244.1.0/24 either. So a reply would not get back.

Step 2 has no Check, and no fault begins it. "Look only" is not checked: a route that the learner tries here goes when step 3 begins.

---

## Step 3: Join the machines with routes

When the step begins, the page takes away every route of a machine that covers the containers of the other one, and web starts to ping shop.

> The two machines are on one link, so each can be the next router for the other one. Both pass packets on already (lesson 5.4).
>
> Give each machine one route to the containers of the other machine: for their whole network, and for nothing else.
>
> From now on, web pings shop every two seconds. So tcpdump always has something to show.
>
> **Done when:** every container gets a reply from the containers of the other machine, and each machine has this one route.
>
> Flannel can work like this. It is a program that many Kubernetes clusters use for this network, and it calls this way *host-gw*. All machines have to be on one link for it.

Tabs: node1, node2.

Closed hints, and what else is closed on the page:

> **Hint 1.** The next router has to be on a network that the machine is on itself. Which address of the other machine is that?
>
> **Hint 2.** A ping needs a way there and a way back (lesson 5.5).
>
> **Outline.**
>
> 1. Write down the container network of each machine, and the address of each machine on the link.
> 2. On node1, add a route to the containers of node2.
> 3. On node2, add a route to the containers of node1.
> 4. Ping in both directions.

| Check | Must |
|---|---|
| Those of step 1 | pass |
| `NODE-has-a-route` | pass: one route to the whole network, through the other machine's address on the link |
| `NODE-has-no-other-route` | pass: no default route, and none for a larger network or a part |
| `web-reaches-shop`, `db-reaches-mail`, `shop-reaches-web`, `mail-reaches-db` | pass |
| `NODE-has-any-route` | not needed to pass; it only chooses a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| A check of step 1 fails | Something on NODE that was right after step 1 is not as it was. **Reset network** |
| `NODE-has-no-other-route` fails | Another route covers the other containers too. Take it away |
| `NODE-has-a-route` fails, `NODE-has-any-route` passes | Another route, or more than one, stands there. One has to name the other machine as the next router |
| Both machines have none | Neither machine knows a way. Which address does the other one have on the link? |
| One machine has none | The way there is known, and the way back is not |
| Any other result | Wait five seconds, and Check again. Then **Reset network** |

Passed:

> **Step 3 is done.** Every container reaches the other three. Each machine is a router for its containers.
>
> Before you go on, look at the link. web pings shop all the time. On node2, which addresses do the packets have?
>
> ```sh
> tcpdump -n -c 4 icmp
> ```
>
> What should I see?
>
> The addresses of the containers: 10.244.1.10 and 10.244.2.10. The link carries their packets as they are.

Answer (shown after three wrong Checks):

> Each machine needs a route to the containers of the other one. On node1:
>
> ```sh
> ip route add 10.244.2.0/24 via 192.168.10.2
> ```
>
> On node2:
>
> ```sh
> ip route add 10.244.1.0/24 via 192.168.10.1
> ```
>
> If there is a wrong route already, take it away with `del` in place of `add`.

---

## Step 4: Do it again with VXLAN

When the step begins, the page takes the routes away, and any MTU, tunnel or BIRD of the learner's own. Then it makes the tunnel `vxlan1` on each machine, gives it its address and turns it on. The containers also forget the packet
sizes that they know.

> The page has taken your two routes away. They were enough because nothing stands between the machines. A router in the middle would not know the containers. A tunnel hides their packets from it, inside packets from machine to machine.
>
> The page has made a VXLAN tunnel (lesson 24.3) on each machine. On node1, it was this command:
>
> ```sh
> ip link add vxlan1 address 02:00:00:00:00:01 type vxlan id 1 local 192.168.10.1 dstport 4789 dev eth0 nolearning
> ```
>
> Then `vxlan1` got an address, and was turned on:
>
> - **node1:** 10.244.0.1/24, with the hardware address 02:00:00:00:00:01
> - **node2:** 10.244.0.2/24, with the hardware address 02:00:00:00:00:02
>
> In lesson 24.3, *remote* named the one other end, and the tunnel learned from its frames. This one has no *remote*, because a cluster can have many machines. And with *nolearning*, it learns nothing by itself. So somebody has to tell it where the others are. In Flannel, a program on each machine does this. Here you do it, by hand.
>
> Each machine needs three things:
>
> 1. One route to the containers of the other machine, through the tunnel. Name the other end of the tunnel as the next router, with *via*. Then one neighbour entry is enough for all the containers there.
> 2. The hardware address of the other end of the tunnel. ARP cannot find it, because the tunnel does not know where to send the question. So enter it as a fixed neighbour. The course has not shown the command, and it looks like this:
>
> ```sh
> ip neigh replace ADDRESS lladdr HARDWARE-ADDRESS dev vxlan1
> ```
>
> 3. The machine at which this hardware address is. That belongs in the table of `vxlan1`. You know *bridge fdb*, which shows such a table (lesson 4.2). It can also add a line. How it names the machine is only in the manual:
>
> ```sh
> man bridge
> ```
>
> At first, this prints nothing, because the table is empty:
>
> ```sh
> bridge fdb show dev vxlan1
> ```
>
> **Done when:** every container gets a reply from the containers of the other machine, through the tunnel, and each machine has the two entries for the other one.
>
> The tunnel uses port 4789, the standard port of VXLAN. Flannel uses 8472 on Linux.

Tabs: node1, node2.

Closed hints, and what else is closed on the page:

> **What do the words after an entry mean?** `self`: the line belongs to the tunnel itself. `permanent`: the line stays, and does not go away after some time.
>
> **Hint 1.** For the route, the next router is the other machine again. But this time it is at its address in the tunnel, not at the one on the link.
>
> **Hint 2.** Both entries are about the other end, and not about the machine that you are on. The neighbour entry says which hardware address goes with 10.244.0.2, or with 10.244.0.1.
>
> **Hint 3.** In the manual, look for *fdb add*. Below it, some words are only for a device of type VXLAN. One of them is for the IP address of the other machine, where the outer packet has to go.
>
> **Outline.**
>
> 1. On node1, add the route to the containers of node2. The next router is the other end of the tunnel.
> 2. On node1, enter the hardware address of the other end as a fixed neighbour.
> 3. Find out in the manual how a line of the table names another machine. Add this line on node1.
> 4. Do all three on node2, for node1.
> 5. Ping in both directions.

| Check | Must |
|---|---|
| Those of step 1, `NODE-has-no-other-route`, and the four pings of step 3 | pass |
| `NODE-keeps-its-tunnel` | pass: `vxlan1` is on, with its number, addresses and port, and learns nothing |
| `NODE-routes-into-the-tunnel` | pass: one route, and its next router is the other end of the tunnel |
| `NODE-knows-the-neighbour` | pass: a fixed entry with the hardware address of the other end |
| `NODE-knows-the-machine` | pass: the table of `vxlan1` has this hardware address with the other machine's address on the link. Permanent, static or dynamic, all are right. Another port is not |
| `NODE-has-any-route`, `NODE-has-a-fixed-neighbour`, `NODE-has-an-entry`, `NODE-sends-all-to-one` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| A check of step 1 fails | As in step 3 |
| `NODE-keeps-its-tunnel` fails | The tunnel is not as the page made it. **Reset network** |
| `NODE-has-no-other-route` fails | As in step 3 |
| `NODE-routes-into-the-tunnel` fails | A route, but its next router is not the other end of the tunnel; or no route |
| `NODE-knows-the-neighbour` fails | A wrong hardware address; or one entry for every unknown address, which cannot work with three machines; or none, and why ARP cannot find it |
| `NODE-knows-the-machine` fails, `NODE-has-an-entry` passes | The outer packet goes to a wrong place, or to another port. It has to go to the machine's address on the link, and the wrong line has to go first |
| It fails, `NODE-sends-all-to-one` passes | One entry for every unknown address works with two machines only. Enter the address itself |
| It fails | The tunnel does not know at which machine the address is, and where in the manual to look |
| Any other result | As in step 3 |

Passed:

> **Step 4 is done.** The link between the machines knows nothing of the containers now. It could lead through any routers, as long as the two machines reach each other.
>
> Before you go on, look at the link again. On node2:
>
> ```sh
> tcpdump -n -c 2 udp
> ```
>
> Then send a packet of 1500 bytes that nobody may split (lesson 7.3). What does ping say? On node1:
>
> ```sh
> ip netns exec web ping -c 1 -M do -s 1472 10.244.2.10
> ```
>
> What should I see?
>
> Each packet has two lines. The first one is the outer packet, from 192.168.10.1 to 192.168.10.2 or back, to port 4789. The second one is that of the containers, inside. And ping says *Frag needed*, or the second time *message too long*, with an MTU of 1450: the tunnel has less room than the link.

Answer (shown after three wrong Checks):

> The word in the manual is `dst`. On node1:
>
> ```sh
> ip route add 10.244.2.0/24 via 10.244.0.2
> ip neigh replace 10.244.0.2 lladdr 02:00:00:00:00:02 dev vxlan1
> bridge fdb add 02:00:00:00:00:02 dev vxlan1 dst 192.168.10.2
> ```
>
> On node2:
>
> ```sh
> ip route add 10.244.1.0/24 via 10.244.0.1
> ip neigh replace 10.244.0.1 lladdr 02:00:00:00:00:01 dev vxlan1
> bridge fdb add 02:00:00:00:00:01 dev vxlan1 dst 192.168.10.1
> ```
>
> If there is a wrong entry already, take it away with `del` in place of `add` or `replace`.

---

## Step 5: Do it again with BGP

When the step begins, the page takes the tunnel and its routes away. Every interface takes 1500 bytes again, and the containers forget the packet sizes that they know: with the 1450 of step 4, a packet of 1500 bytes would fail
here for ten minutes.

> The page has taken the tunnel and its routes away. Now nobody types a route. Calico is another program for the network of Kubernetes. It can run BIRD on every machine, and BGP tells each machine which containers are behind the others.
>
> BIRD is on both machines, and does not run yet. It knows the network of `br0`. On each machine, this short file is about the other one:
>
> ```sh
> cat /etc/bird/bgp.conf
> ```
>
> ```sh
> local as 64512;
> neighbor THEIR-ADDRESS as 64512;
> ipv4 { import all; export none; };
> ```
>
> Both machines have the same number, because both belong to one owner. 64512 is what Calico uses when nobody chooses another one. BGP inside one AS is called *internal BGP*. Its file and its session look as in chapter 18.
>
> Finish the two files, so that each machine finds the other one and tells it about its containers. Then start BIRD on both, with `bird` (lesson 17.1). When you change a file later, *birdc configure* makes BIRD read it again (lesson 17.2).
>
> **Done when:** the two machines have a session, BIRD has written the route on each, and every container gets a reply from the containers of the other machine. The question at the end of this step is the second part.
>
> Calico itself normally uses no bridge. Each container has a cable to its machine, and the machine has a route to each container. Calico can also use a tunnel, where the link needs one.

Tabs: node1, node2.

Closed hints, and what else is closed on the page:

> **Hint 1.** A neighbour is named by its address on the link. This changes a word in a file (lesson 8.2):
>
> ```sh
> sed -i s/OLD/NEW/ /etc/bird/bgp.conf
> ```
>
> **Hint 2.** The last line says what BIRD takes from the other machine, and what it tells it (lesson 18.3).
>
> **Hint 3.** For the question, look at the link on node2 as you did in steps 3 and 4. Then find out whether a packet of 1500 bytes gets through (lesson 7.3). 1500 bytes are 1472 of data and 28 of headers.
>
> **Outline.**
>
> 1. On each machine, write the address of the other one into the file.
> 2. On each machine, let BIRD announce its network.
> 3. Start BIRD on both, and look at the session and at the routes.
> 4. Watch the pings of web on the link.
> 5. Send a packet of 1500 bytes that nobody may split.

The question: "web still pings shop. What does the link carry now, and how large can a packet of a container be?"

| Choice | Text | Reply |
|---|---|---|
| A | Packets from machine to machine, with those of the containers inside. A packet of a container can have 1450 bytes. | **Not this one.** This is what the link carried in step 4. The tunnel is gone now. When BIRD has written its routes, look at the pings on node2, as in step 3: `tcpdump -n -c 4 icmp` |
| B (answer) | The packets of the containers as they are. They can have 1500 bytes. | **Right.** The link carries the packets as the containers sent them, as in step 3. BGP brought only the news of where to send them. |
| C | Messages of BGP, with the packets of the containers inside. A packet of a container can have 1450 bytes. | **Not this one.** BGP carries only news: which network is behind which machine. It does not carry the packets of the containers. When BIRD has written its routes, look at the pings on node2, and at the addresses of each: `tcpdump -n -c 4 icmp` |
| D | The packets of the containers as they are. They can have 1450 bytes, because BGP needs some room. | **Not this one.** The addresses are those of the containers. But is there less room? When BIRD has written its routes, send a packet of 1500 bytes that nobody may split. On node1: `ip netns exec web ping -c 1 -M do -s 1472 10.244.2.10` |

After three wrong answers:

> It is B. tcpdump on node2 shows the addresses of the containers, and nothing around them:
>
> ```sh
> tcpdump -n -c 4 icmp
> ```
>
> And a packet of 1500 bytes gets through:
>
> ```sh
> ip netns exec web ping -c 1 -M do -s 1472 10.244.2.10
> ```

| Check | Must |
|---|---|
| `NODE-session-is-up`, `NODE-learned-the-route` | pass. They run first, and wait for BIRD |
| Those of step 1, `NODE-has-no-other-route`, and the four pings of step 3 | pass |
| `NODE-has-no-tunnel` | pass |
| `NODE-names-the-other` | pass: the number 64512 twice, and the address of the other machine |
| `NODE-has-a-typed-route`, `NODE-file-has-no-mistake`, `NODE-announces`, `NODE-takes-routes`, `NODE-runs-bird` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| A check of step 1 fails | As in step 3 |
| `NODE-has-no-tunnel` fails | A tunnel is there again. Take it away |
| `NODE-has-a-typed-route` passes | Somebody typed a route. BIRD writes it in this step |
| `NODE-names-the-other` fails | What the first two lines need |
| `NODE-file-has-no-mistake` fails | BIRD cannot read the file. Its message has the number of the line |
| `NODE-runs-bird` fails | Start BIRD |
| `NODE-session-is-up` fails | BIRD reads its file only when told: `birdc configure`, and count to five |
| `NODE-learned-the-route` fails, `OTHER-announces` fails | What does the last line on OTHER let BIRD tell? |
| It fails, `NODE-takes-routes` fails | The last line on NODE does not take the news |
| It fails | Both files are right: `birdc configure` |
| Any other result | As in step 3 |

Passed:

> One thing is new: who writes the routes. In step 3 it was you. Now it is BIRD, from what the other machine tells it.
>
> With VXLAN, each packet had another one around it. That took 50 bytes of its room: 1450 in place of 1500.

Answer (shown after three wrong Checks):

> On node1:
>
> ```sh
> sed -i s/THEIR-ADDRESS/192.168.10.2/ /etc/bird/bgp.conf
> sed -i s/none/all/ /etc/bird/bgp.conf
> bird
> ```
>
> On node2:
>
> ```sh
> sed -i s/THEIR-ADDRESS/192.168.10.1/ /etc/bird/bgp.conf
> sed -i s/none/all/ /etc/bird/bgp.conf
> bird
> ```
>
> Where BIRD runs already, use this in place of the last command:
>
> ```sh
> birdc configure
> ```

Done: "Project done. You joined the containers of two machines with routes, with a tunnel, and with BGP."

---

## Decisions

1. **Two hosts, and the containers are namespaces on them,** as in chapter 22. It is what a container is, it needs only two tabs, and it is much cheaper than six hosts.
2. **No router between the machines.** Step 3 would fail with one, and the text says so. The learner compares the three ways on the same link.
3. **Step 1 begins with web and shop ready,** so that the project of Part 5 is not done again. They are the model for db and mail. The cable of mail is in already, because the same five commands twice are only typing on a phone.
4. **The page makes the tunnel, and shows the command.** It is long, and typing it teaches nothing. The learner does what a program does in Flannel: the route and the two entries.
   Its hardware addresses are short, so that they can be typed on a phone.
5. **The tunnel has a small network of its own,** 10.244.0.0/24. Flannel gives each end a single address and a route marked *onlink*, which the course has not taught.
6. **One entry for every unknown address is refused** in step 4. It works with two machines. But the text asks for the entry of the other end, and with three machines the one entry would be wrong.
7. **`ip neigh replace` stands on the page.** No chapter shows how to add a neighbour, and only one answer of a project is in the manual. `add` often says *File exists* here, because the pings
   have left an entry without an answer.
8. **Both machines have the AS number 64512,** which is Calico's default. The course has not taught internal BGP, so the page gives its name. For the learner, the file looks the same as in chapter 18.
9. **The last question joins two observations:** the addresses on the link, and the largest packet. Choice C names the mistake that BGP carries the packets.
10. **A route with *dev* alone is refused** in step 4, though chapter 24 writes the routes of its tunnels like that. With it, each container would need a neighbour entry and a line in the table of its own. The text asks for *via*.
11. **The pings of web begin with step 3.** Linux limits its message *Destination Net Unreachable*, so in step 2 they would take away the learner's own.

12. **A file for BIRD that the learner changed before step 5 stays** when the step begins, and a reload brings the form back. BIRD does not run in either case, and every hint fits both.

## Manuals panel for this project

| Page | Note |
|---|---|
| ip-netns.8 | Runs a command in a namespace. ip -n NAME does the same for the commands of ip. |
| ip-link.8 | Makes a cable, moves its ends, makes an end a port of a bridge, and turns interfaces on. |
| ip-address.8 | Shows, adds and takes away addresses. |
| ip-route.8 | Shows, adds and takes away routes. |
| ip-neighbour.8 | Shows and changes which hardware address goes with an IP address. |
| bridge.8 | Shows the ports of a bridge, and the table of hardware addresses. One word of step 4 is only here. |
| tcpdump.8 | Shows the packets on an interface. |
| bird.8 | The program that speaks BGP. |

No note names the word of step 4.

## What was checked against documentation

On 2026-12-29, in the sources of the documentation:

- **Flannel** (`Documentation/backends.md`, `Documentation/configuration.md`, `pkg/backend/vxlan/`): *host-gw* makes routes through the other machines' addresses and needs direct layer 2 between them. VXLAN is the
  backend of its manifest, with learning off, number 1, and UDP port 8472 on Linux. For each other machine it adds a route, a neighbour entry and an entry in the table. The network is 10.244.0.0/16 in its manifest, with a /24 for each machine.
- **Calico** (`networking/configuring/bgp`, `networking/determine-best-networking`, `networking/configuring/vxlan-ipip`, `reference/architecture/overview`): a full mesh of internal BGP between the machines when BGP is on, AS 64512 by default, BIRD on each machine, a veth pair and no
  bridge for a pod. It can also use VXLAN or IP-in-IP, so the page does not say that its packets are always plain.
- **Kubernetes** (`concepts/services-networking`): each pod has an address of its own in the cluster, and reaches every other pod without address translation.

## What I verified

In the course's guest, on the site's own machine, under v86 in headless Chromium:

```sh
node bench/first-network.mjs --steps ./two-machines-steps.mjs
```

It has 263 expectations, and each of them held. 80 of them are Checks: the file takes the checks and the hints from the page's own `project-steps.mjs`, so each one proves that the step passes, or which hint the learner reads.

- **Step 1** The page's answer passes, and so do other names and an end moved by hand. Each hint was seen, among them: the address without `/24`, a second address, the address of web, and the address on the machine in place of the container.
- **Step 2** ping says *Destination Net Unreachable* from 10.244.1.1. With only the way back missing, it says nothing.
- **Step 3** Refused: a default route, a /16, a route for one address, `dev` without a next router, address translation. Accepted: a route with a metric.
- **Step 4** Refused: the routes of step 3, `dev vxlan1` without *via*, the table without the neighbour, a wrong hardware address, a wrong machine, another port, one entry for every unknown address, and a tunnel made again with *remote*. Accepted: `add` and `replace`, permanent, static and dynamic entries.
- **Step 5** Refused: typed routes, a tunnel beside BGP, no `export` on one side, no `import`, BIRD with an old file. Check right after the answer passes, because it waits for BIRD.
- **The link** Steps 3 and 5: packets from 10.244.1.10 to 10.244.2.10, and one of 1500 bytes gets through. Step 4: UDP to port 4789 with the ping inside, and *Frag needed* with 1450.
- **The start of steps 3, 4 and 5** has the same addresses, MTUs, routes, tables and files after the page's answers as after a build from nothing.
- **Time and memory** Building took 12 s on this computer, and 16 s for the start of step 5. 27 of 95 MB stayed free, with BIRD on both machines.
- **The page** `tests/two-machines-browser.cjs` does all five steps at 390 px light and 1200 px dark: beside other emulators, beside another project's test, and with the browser's processor at a third of its speed.

**The manual page.** Read in the course's own set, bridge(8), under `fdb add`: "the IP address of the destination VXLAN tunnel endpoint where the Ethernet MAC ADDRESS resides", under `dst IPADDR`.

**Not verified**

- Nothing was run on a real phone, and no learner has tried the text.
- No real Flannel or Calico was run. What the page says about them comes from their documentation.
- The humanisation review of the text was done by hand.
