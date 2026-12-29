# Keep a small data centre running

The project of Part 6: five steps on one network. A web shop gets a second rack. The learner joins it to the fabric, carries the network of the servers to it, shares the visitors
between a weak and a strong server, takes a spine out of use before a repair, and brings the shop back when the other spine fails. The network is the scenario
`scenarios/small-data-centre`, in the shared format. Every command below was run in a real guest: see "What I verified".

**Relies on:** chapters 27, 28 and 29, and with them on `ip route replace` (5.2), BIRD and its files (17), sessions, `import` and `export` (18), a router's own number in a path (19.1), `cat -n` and `sed` with a line number (20.1), and the hold time (21.2).

## Summary

| Step | What the learner does | What the learner decides | Ideas from | What is in the way |
|---|---|---|---|---|
| 1. A second rack | Fills in four files on three switches, and starts BIRD on the new leaf | The AS number of the new leaf | 27.1, 19.1, 18.1 | The spines do not know leaf2. With the number of leaf1, all sessions come up and the leaves never hear of each other |
| 2. One network in both racks | Makes the tunnel on leaf2, and finishes its file for EVPN | The address at which the tunnel begins, and which numbers of leaf1 belong where | 28.1, 28.2 | No tunnel, and a form for BIRD |
| 3. One of them is stronger | Types one route with two ways | The shares | 27.2, 29.1, and the manual | The route of leaf1 leads to web1 only. How to type several ways stands only in `man ip-route` |
| 4. spine1 makes a noise | Takes spine1 out of use, so that it still passes on what comes | Which news to stop, and on which switches | 27.3, 18.3, 20.1 | The way that looks shortest, stopping BIRD or `import`, makes spine1 forget its routes |
| 5. spine2 loses its power | Finds out why spine1 alone does not do | Where to look first | 27.1, 27.3, 29.3 | spine1 came back with an old copy of its files, which does not know leaf2 |

How to read this document: quoted text (`>`) is what the learner reads. Hints are tried from the top, and the first one that fits is shown. LEAF is leaf1 or leaf2, and OTHER the other one.

The introduction:

> A small web shop has a room with its own computers: one rack with a server, and two spines above it. The shop grows. In this project you add a second rack, let the servers of both racks work together, and keep the shop open while its machines are repaired, and when one fails.
>
> You need chapters 27 to 29 and what they build on, and one thing from the manual. The page says what must be true, and you find out how. There are five steps, all on the same network, and the page checks each one. The project is optional.
>
> A real data centre has many racks, and programs write most of these files. What the files say is the same.
>
> The page remembers your step. The network itself lives in this tab only. When you come back later, the page builds it again as it is at the start of your step.

---

## Step 1: A second rack

Picture: yes, both spines, both leaves with their cables, the visitors and web1 at leaf1, and web2 at leaf2. It has the AS numbers, with a question mark at leaf2, and the addresses of the leaves and servers.

At the start, BIRD on the spines knows only leaf1, because the file about leaf2 is not filled in. BIRD does not run on leaf2.

> Rack 1 is full, so the shop has a second rack. Its switch is leaf2, and its server is web2. The cables are in, and leaf2 has its addresses: 10.255.6.2 on `lo`, and one on each cable. The cable between spine1 and leaf2 is 10.6.12.0/24: first the number of the spine, then that of the leaf. The spine ends in .1, and the leaf in .2.
>
> What is missing is BGP. Each switch has a short file about each of its neighbours. Four of these files are not finished:
>
> | On | Files |
> |---|---|
> | leaf2 | `/etc/bird/spine1.conf`, `/etc/bird/spine2.conf` |
> | spine1 | `/etc/bird/leaf2.conf` |
> | spine2 | `/etc/bird/leaf2.conf` |
>
> In them, MY-AS and THEIR-AS stand in the place of AS numbers. The addresses are right.
>
> The plan of the shop has the numbers from 65001 to 65099 for its leaves. Which of them leaf2 gets is your decision. The files on leaf1 show which numbers are in use.
>
> BIRD runs on the spines and on leaf1. On leaf2 it does not run yet. On the spines, BIRD goes on with what it has read before, until you tell it to read the files again.
>
> A star in the name of a file stands for any letters. So `/etc/bird/spine*.conf` means both files on leaf2 at once.
>
> **Done when:** each leaf has two ways to the other leaf's address on `lo`, one through each spine, and leaf2 has a number that the plan allows.

Tabs: spine1, spine2, leaf1, leaf2. Chips: `birdc show protocols`, `ip route`.

Closed hints:

> **Hint 1.** Lesson 27.1 says which switches of a fabric share a number, and which do not. What a router does when it finds its own number in a path is in lesson 19.1.
>
> **Hint 2.** This changes a word in a file (lesson 8.2):
>
> ```sh
> sed -i s/OLD/NEW/ FILE
> ```
>
> *cat* shows whether it is as you want it.
>
> **Hint 3.** A session has two ends, and each end names the number of the other one (lesson 18.1).
>
> **Outline.**
>
> 1. Read the files on leaf1. Which numbers do leaf1 and the spines have?
> 2. Choose a number for leaf2.
> 3. Fill in both files on leaf2.
> 4. Fill in the file about leaf2 on each spine, and let BIRD there read it.
> 5. Start BIRD on leaf2. Look at its sessions, and then at the routes of both leaves.

| Check | Must |
|---|---|
| `HOST-is-as-it-was` for the four switches and the two servers | pass (they were right): the addresses of the plan and no others, all interfaces on, forwarding, `eth0` in the switch of a leaf, no typed route, the web page. Below, this is "what was right" |
| `leaf1-numbers-are-right` | pass (it was right) |
| `leaf2-has-a-free-number` | pass: what BIRD on leaf2 works with now, not what a file says. From 65002 to 65099, the same in both sessions, and 65100 for both spines |
| `leaf1-has-both-ways`, `leaf2-has-both-ways` | pass: a way through each spine, from BIRD |
| `spine1-waits-for-leaf2`, `spine2-waits-for-leaf2` | not needed to pass. They run first, and wait up to 10 and 5 seconds for the session |
| `-runs-bird`, `-files-are-whole`, `-form-is-filled`, `leaf2-files-have-one-number`, `leaf2-number-is-taken`, `leaf2-number-is-in-the-range`, `leaf2-names-the-spines`, `-has-a-session-with-leaf1` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| What was right fails | What is not as it was, on which host, and **Reset network** |
| `leaf2-form-is-filled` fails | A word in capitals still stands on leaf2, and what the two words mean |
| `leaf2-files-have-one-number` fails | leaf2 needs one number, the same in both files |
| `leaf2-number-is-taken` passes, first or second wrong Check | Another switch has this number. Which are in use? |
| It passes, later wrong Checks | The numbers of the others, the range that is left, and why the same number does not do |
| `leaf2-number-is-in-the-range` fails | Not a number that the plan has for a leaf |
| `leaf2-names-the-spines` fails | The second line does not have the number of the spines |
| `spineN-form-is-filled` fails | A session has two ends, and the file on spineN is not filled in |
| `-files-are-whole` fails for a switch | `bird -p` says where BIRD stops |
| `-runs-bird` fails for a switch | Start BIRD there |
| `leaf2-has-a-free-number` fails | BIRD on leaf2 works with what it read before: `birdc configure` |
| `spineN-waits-for-leaf2` fails | Compare the number on spineN with that of leaf2. Then `birdc configure` there |
| A session with leaf1 is missing, or its numbers changed | It was right. **Reset network** |
| Any other result | Count to ten, and Check again |

Passed:

> **Step 1 is done.** Rack 2 is a part of the fabric. On leaf1, nobody had to change anything.
>
> With the number of leaf1 on leaf2, all sessions would be up too. But a router refuses news that has its own number in the path, so the two leaves would never hear of each other.

Answer (shown after three wrong Checks):

> leaf2 can have any number from 65002 to 65099. Here it is 65002. On leaf2:
>
> ```sh
> sed -i s/MY-AS/65002/ /etc/bird/spine*.conf
> sed -i s/THEIR-AS/65100/ /etc/bird/spine*.conf
> bird
> ```
>
> On spine1, and then on spine2:
>
> ```sh
> sed -i s/THEIR-AS/65002/ /etc/bird/leaf2.conf
> birdc configure
> ```
>
> If you have changed one of these files before, choose **Reset network** first.

---

## Step 2: One network in both racks

When the step begins, leaf2 gets a form for the network of the shop, and `bird.conf` there gets the part that takes it in. BIRD does not read it until the learner says so.

Picture: that of step 1 without the AS numbers and the addresses of the leaves, because the learner has to choose one.

> web2 is going to help web1. The two servers belong to one network, 10.6.5.0/24, because they copy the orders of the shop from one to the other. But each of them is in another rack, and web1 gets no reply from web2.
>
> So the leaves have to carry this network from rack to rack, with VXLAN and EVPN, as in chapter 28. leaf1 is ready for that. leaf2 has the switch `br0`, and web2 is plugged into it. Two things are missing on leaf2:
>
> 1. **The tunnel.** A small file has the commands that make it. Read it first, if you like. NUMBER is the number of the network, and ADDRESS is the one of leaf2 at which the tunnel begins:
>
>    ```sh
>    sh /etc/rack/tunnel NUMBER ADDRESS
>    ```
>
>    When you run it again, the new tunnel takes the place of the old one.
> 2. **The file for BIRD** about this network, `/etc/bird/shop.conf`. VNI and TARGET stand in the place of two numbers.
>
> The plan of the shop does not name the numbers. But leaf1 works with them, so you can find them there. leaf2 has three addresses of its own. Choose the one that stays when a spine is taken away.
>
> In BIRD, this network has the name shop.
>
> **Done when:** web1 gets a reply from web2, and BGP has told the tunnel of each leaf about the other leaf. The tunnel on leaf2 begins at the right address.

Tabs: web1, leaf1, leaf2, web2. Chips: `ping -c 2 10.6.5.12`, `bridge fdb show dev vxlan0`.

Closed hints:

> **Hint 1.** leaf1 has the same file for BIRD, with the numbers in it. Lesson 28.2 says what they mean.
>
> **Hint 2.** Lesson 28.1 says why a leaf has one address more than it has cables.
>
> **Hint 3.** In this output, a line that begins with zeros and has `dst` names another leaf (lesson 28.2):
>
> ```sh
> bridge fdb show dev vxlan0
> ```
>
> When leaf1 has no such line, leaf2 has not told it anything yet.
>
> **Outline.**
>
> 1. On leaf1, read the file about the shop.
> 2. On leaf2, look at its addresses, and choose one for the tunnel.
> 3. Make the tunnel on leaf2.
> 4. Fill in the file on leaf2, and let BIRD read it.
> 5. Look at the tunnel of both leaves, and ping web2 from web1.

| Check | Must |
|---|---|
| What was right, and `LEAF-has-both-ways` | pass |
| `leaf1-tunnel-is-right`, `leaf2-tunnel-is-right` | pass: `vxlan0` with the number 30, from the address on `lo`, port 4789, no other end named, on, and a port of `br0` |
| `leaf1-knows-rack-2`, `leaf2-knows-rack-1` | pass: BIRD has written the line with zeros for the other leaf |
| `leaf1-shop-file-is-right`, `web1-reaches-web2`, `every-visitor-gets-a-page` | pass |
| `-runs-bird`, `-files-are-whole`, `leaf2-has-a-tunnel`, `leaf2-tunnel-has-the-number`, `leaf2-tunnel-begins-at-lo`, `leaf2-shop-form-is-filled`, `leaf2-shop-file-is-right` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| What was right fails, or the tunnel or the file of leaf1 | What is not as it was, and **Reset network** |
| `leaf2-has-a-tunnel` fails | The file `/etc/rack/tunnel` makes it |
| `leaf2-tunnel-has-the-number` fails | Where on leaf1 the number stands |
| `leaf2-tunnel-begins-at-lo` fails | Which address of leaf2 belongs to no cable? Later: 10.255.6.2, and why |
| `leaf2-tunnel-is-right` fails | Run the file again |
| `leaf2-shop-form-is-filled` fails | A word in capitals still stands in `/etc/bird/shop.conf` |
| BIRD cannot read a file, or does not run | As in step 1 |
| `leaf2-shop-file-is-right` fails | Compare the file with that of leaf1 |
| `leaf1-knows-rack-2` or `leaf2-knows-rack-1` fails | `birdc configure`, and then `birdc restart shop` |
| Any other result | Count to ten, and Check again |

Passed:

> **Step 2 is done.** web1 and web2 are in one network, although two leaves and a spine stand between them. The spines have no route to 10.6.5.0/24. They pass on the news of the leaves, and the packets from leaf to leaf.

Answer (shown after three wrong Checks):

> The number of the network is 30, twice. On leaf2:
>
> ```sh
> sh /etc/rack/tunnel 30 10.255.6.2
> sed -i s/VNI/30/ /etc/bird/shop.conf
> sed -i s/TARGET/30/ /etc/bird/shop.conf
> birdc configure
> ```
>
> If you have changed the file before, choose **Reset network** first.

---

## Step 3: One of them is stronger

Nothing changes when the step begins. The picture has the address of the shop at both servers, and those of the leaves again.

> The shop has the address 10.6.50.1. web1 and web2 both have it on `lo`, as in lesson 29.1, and both have the pages of the shop. The visitors come in at leaf1. This file asks for the page once for each of sixteen visitors:
>
> ```sh
> curl -K /etc/visitors
> ```
>
> All of them get web1. leaf1 has one route to 10.6.50.1. Somebody typed it when there was only one server.
>
> web2 is new, and can do three times as much work as web1. So give each of the two its share of the visitors.
>
> In lesson 27.2, BIRD made a route with several ways. This one you type yourself. The course has not shown how to type a route with more than one way. The answer is in the manual. The page is long, so search it for `multipath`:
>
> ```sh
> man ip-route
> ```
>
> Use *ip route replace* (lesson 5.2) in place of *ip route add*. Then the new route takes the place of the old one at once, and no visitor finds the shop closed.
>
> **Done when:** leaf1 has one route to 10.6.50.1. It leads to both servers, and gives web2 three times as much as web1. Every visitor gets a page.

Tabs: visitors, leaf1, web1, web2. Chips: `curl -K /etc/visitors`, `man ip-route`.

Closed hints:

> **Hint 1.** A route with two ways has two lines more in the output of *ip route*. Lesson 27.2 says what the number at the end of such a line means. You type a route with the same words that you see there.
>
> **Hint 2.** leaf1 reaches both servers in the network 10.6.5.0/24. The next stop of each way is the address of a server in this network.
>
> **Outline.**
>
> 1. Let the visitors ask, and look at the routes of leaf1.
> 2. In the manual, find how a route names several ways, and how big the share of each one is.
> 3. On leaf1, put the new route in the place of the old one.
> 4. Look at the routes, and let the visitors ask again.

| Check | Must |
|---|---|
| What was right, and what step 2 built | pass |
| `leaf1-shares-one-to-three` | pass: one route to 10.6.50.1, and the numbers of the ways to web2 together are three times those of web1 |
| `every-visitor-gets-a-page` | pass |
| `leaf1-has-one-route-to-the-shop`, `leaf1-uses-both-servers`, `leaf1-shares-three-to-one` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| What was right fails, or a tunnel is not as after step 2 | What is not as it was, and **Reset network** |
| `leaf1-has-one-route-to-the-shop` fails | Exactly one route, and only to the two servers. How to take a route away |
| `leaf1-uses-both-servers` fails | Where to look in the manual. Later: `nexthop`, `via` and `weight` |
| `leaf1-shares-three-to-one` passes | The shares are the wrong way round |
| `leaf1-shares-one-to-three` fails | web2 does not get three times as much, and what the number means |
| Any other result | Count to ten, and Check again |

Passed:

> **Step 3 is done.** Only the relation counts: 1 and 3 share as 10 and 30 do. As in lesson 27.2, leaf1 chooses by the two addresses in the packet. So a visitor always gets the same server, and with only sixteen visitors, the shares are not exact.

Answer (shown after three wrong Checks):

> On leaf1:
>
> ```sh
> ip route replace 10.6.50.1 nexthop via 10.6.5.11 weight 1 nexthop via 10.6.5.12 weight 3
> ```

---

## Step 4: spine1 makes a noise

Nothing changes when the step begins. The picture is that of step 3.

> A fan in spine1 makes a noise. In an hour, a technician comes, switches spine1 off and changes the fan.
>
> Many visitors get their page from web2 now, so their packets cross the fabric. In this room, the interfaces of a leaf stay on when a spine goes off, as in lesson 21.2. So a leaf notices only when it has heard nothing for some seconds, nine at most. Until then, all that a leaf sends to spine1 is lost.
>
> So take spine1 out of use before the technician comes. No visitor should lose a packet, now or then. A leaf needs a moment to hear a piece of news. In this moment its packets still come to spine1, and spine1 has to pass them on.
>
> You decide what to change, and on which switches. There is more than one right way. Turn nothing off, and type no route: BGP should do it.
>
> **Done when:** both leaves send everything through spine2. spine1 still has its two sessions and its route to each leaf. The visitors get their pages as before.

Tabs: spine1, spine2, leaf1, leaf2, visitors. Chips: `ip route`, `birdc show protocols`.

Closed hints:

> **Hint 1.** Why does a leaf send packets to spine1? Because spine1 has told it something (lesson 27.3).
>
> **Hint 2.** In a file about a neighbour, one line is about what BIRD takes from it, and another one about what BIRD tells it (lesson 18.3). Which of the two has to go on?
>
> **Hint 3.** This shows a file with line numbers. With a number before the *s*, `sed` changes only this line (lesson 20.1):
>
> ```sh
> cat -n FILE
> sed -i Ns/OLD/NEW/ FILE
> ```
>
> **Outline.**
>
> 1. On both leaves, look at the routes. Which ways do they have to the other leaf?
> 2. Think of the news that makes a leaf use spine1.
> 3. Stop this news, or let the leaves pass it over. Do it for both leaves.
> 4. Let BIRD read the files that you have changed.
> 5. Look at the routes of both leaves, and then at those of spine1.

| Check | Must |
|---|---|
| `spine1-waits-for-leaf1`, `spine1-waits-for-leaf2` | pass. They run first, and wait up to 10 seconds for a session that starts anew |
| What was right, and what steps 2 and 3 built | pass |
| `spine2-has-both-sessions` | pass |
| `spine1-knows-leaf1`, `spine1-knows-leaf2` | pass: spine1 has a route from BIRD to each leaf, so it can pass packets on |
| `leaf1-uses-only-spine2`, `leaf2-uses-only-spine2` | pass |
| `-runs-bird`, `-files-are-whole`, `spine1-form-is-filled` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| What was right fails, also an interface of spine1 | What is not as it was, and **Reset network** |
| `spine1-runs-bird` fails | Its routes went with BIRD, and a packet that comes now is lost. Start it again |
| BIRD cannot read a file, or does not run elsewhere | As in step 1 |
| `spine1-waits-for-LEAF` fails | The sessions have to stay up. Count to ten |
| `spine1-knows-LEAF` fails | spine1 has no route to LEAF. What spine1 takes from LEAF, and what LEAF tells it, has to go on |
| `spine2-has-both-sessions` fails | spine2 has to do all the work now. Count to ten |
| Both leaves use spine1 | Why does a leaf send packets to a spine? Later: line 5 of the two files on spine1 |
| One leaf uses spine1 | The same is needed for this one |
| `leaf1-shares-one-to-three` fails, or the leaves do not know each other in the network of the shop | Bring it back |
| Any other result | Count to ten, and Check again |

Passed:

> **Step 4 is done.** The technician can switch spine1 off now, and no visitor notices. Large data centres do this before each repair, and call it to *drain* a switch: first the traffic goes, and then the switch.

Answer (shown after three wrong Checks):

> spine1 stops announcing, and goes on listening. On spine1:
>
> ```sh
> sed -i 5s/all/none/ /etc/bird/leaf1.conf
> sed -i 5s/all/none/ /etc/bird/leaf2.conf
> birdc configure
> ```
>
> If you have changed something else before, choose **Reset network** first.

---

## Step 5: spine2 loses its power

When the step begins, spine1 starts anew with the files that it had at the start of step 1, whatever the learner did on it. spine2 loses its power: its interfaces go off, and BIRD ends. The leaves notice at once, so that the
learner does not see the nine seconds. What the learner changed on a leaf in step 4 stays.

Picture: that of step 3. spine2 has a broken outline and no cables.

> The technician was here. It was more than the fan, so spine1 is a new machine now, with the files from an old copy. It is on again.
>
> A few minutes later, spine2 loses its power. The part that burned out comes tomorrow, so nobody can turn spine2 on today. Now many visitors get no page. Let them ask, and look at who still gets one. This takes some seconds, because each visitor without a page waits for one second:
>
> ```sh
> curl -K /etc/visitors
> ```
>
> Bring the shop back with spine1 alone. Find out what is missing before you change anything. Then answer the question below.
>
> **Done when:** the two leaves reach each other through spine1, every visitor gets a page, web2 has its three parts of the visitors again, and the question is answered.

Tabs: visitors, leaf1, leaf2, spine1, web1, web2. Chips: `curl -K /etc/visitors`, `ip route`, `birdc show protocols`.

Closed hints:

> **Hint 1.** Go along the way of a visitor who gets no page. Which route does leaf1 need for that, and does it have it?
>
> **Hint 2.** Which sessions does spine1 have, and which ones should it have? Compare its files about the two leaves.
>
> **Hint 3.** The number that you need stands on the switch that it belongs to.
>
> **Hint 4.** What did you change in step 4 to take spine1 out of use? What you changed on spine1 went with the old machine. What you changed on a leaf is still there.
>
> **Outline.**
>
> 1. Let the visitors ask. Which server do the pages come from?
> 2. On each leaf, look for the way to the other leaf.
> 3. On spine1, look at the sessions, and find out why one is missing.
> 4. Mend it, and let BIRD read its files.
> 5. Look at the routes of both leaves. If one of them still does not use spine1, look at what you did in step 4.
> 6. Let the visitors ask again, and answer the question.

The question: "While the shop was in trouble, some visitors still got their page. Why these?" It can be answered before or after the Check.

| Choice | Text | Reply |
|---|---|---|
| A | leaf1 noticed that web2 was gone, and began to send the visitors to web1. | **Not this one.** leaf1 did not notice that web2 was gone. Somebody typed its route to the shop, and such a route stays as it is. If leaf1 had noticed, every visitor would have got a page from web1. |
| B (answer) | leaf1 sends these visitors to web1, and no spine is on this way. | **Right.** web1 is behind leaf1, where the visitors come in. Only the way to web2 leads through a spine. |
| C | leaf1 sends these visitors through spine1, which was on. | **Not this one.** spine1 was on, but it had no way to leaf2. Look at the pages that did come. Which server do they name? |
| D | They had luck. When they ask again, other visitors get the page. | **Not this one.** When you let the visitors ask twice, the same ones get their page. leaf1 chooses the server by the addresses, so it is the same one each time. |

After three wrong answers: "It is B. Every page that came was from web1. web1 is in rack 1, behind leaf1, where the visitors come in. So no spine is on this way."

| Check | Must |
|---|---|
| `spine1-waits-for-leaf1`, `spine1-waits-for-leaf2` | pass. They run first |
| What was right, without spine2, and what steps 2 and 3 built | pass |
| `leaf1-uses-only-spine1`, `leaf2-uses-only-spine1`, `every-visitor-gets-a-page` | pass |
| `-runs-bird`, `-files-are-whole`, `spine1-form-is-filled`, `spine1-tells-LEAF`, `LEAF-hears-from-spine1` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| What was right fails | What is not as it was, and **Reset network** |
| `leaf1-shares-one-to-three` fails | web1 alone cannot carry all the visitors. Give leaf1 the route of step 3 again |
| `spine1-form-is-filled` fails | Which switch is missing in the sessions of spine1? Later: the file about leaf2, and where its number stands |
| BIRD cannot read a file, or does not run | As in step 1 |
| `spine1-waits-for-leaf1` fails | It had this session. Count to ten |
| `spine1-waits-for-leaf2` fails | Compare the number with the one that leaf2 has. `birdc configure` |
| `spine1-tells-LEAF` fails | spine1 does not announce the way, or OTHER keeps its address from it |
| `LEAF-hears-from-spine1` fails | On LEAF, spine1 is still out of use since step 4 |
| Any other result | Count to ten, and Check again |

Passed:

> **Step 5 is done.** The shop works, with one spine. When spine2 has power again, BGP brings it back into use by itself.
>
> spine1 was on, and still not ready. Nobody noticed, because spine2 did all the work. So after a repair, compare the sessions and the routes with those from before, while the other spine still works.

Answer (shown after three wrong Checks):

> spine1 does not know the number of leaf2. leaf2 knows it. On leaf2:
>
> ```sh
> cat /etc/bird/spine1.conf
> ```
>
> If it is not 65002, put yours in its place here. On spine1:
>
> ```sh
> sed -i s/THEIR-AS/65002/ /etc/bird/leaf2.conf
> birdc configure
> ```
>
> If you have changed this file before, or a file on a leaf in step 4, choose **Reset network** first. Then leaf2 has 65002, and the leaves are as after step 3.

Done: "Project done. You added a rack, stretched a network to it, and shared the visitors between two servers. You took a spine out of use without losing a packet, and brought the shop back when the other one failed."

---

## Decisions

1. **Two leaves are enough.** A third one with its server would cost two more hosts, and no step needs it. The fabric has four BIRDs, the visitors and two servers.
2. **BIRD 2.20.1 for all switches,** from `site/bird-evpn`, as in chapter 28. Step 2 needs EVPN. It fits: see "What I verified".
3. **The learner chooses the number of leaf2.** Every free number is right, and the later steps work with it. After a reload, leaf2 has 65002, and step 5 says that its own files name it.
4. **The number of leaf1 on leaf2** is the mistake worth making: every session comes up, and nothing works. The page explains it after the step, and in a hint.
5. **A small file makes the tunnel,** and the learner gives it a number and an address. Typing its four commands on a phone teaches nothing. The learner can read it with `cat`.
   It waits two seconds at the end: when BIRD hears of the network in the first second after the tunnel is there, BIRD 2.20.1 says that the tunnel is no VXLAN, and does not look again.
   For the same reason, `protocol device` looks at the interfaces every second.
6. **The names of the network do not give its number away.** The switch is `br0`, the tunnel `vxlan0`, and the file `shop.conf`. In chapter 28, the number is in each name. BIRD's own file on leaf2 has to name the address and the number, in lines that no text sends the learner to.
7. **The tunnel has to begin at the address on `lo`,** although an address on a cable also works here at first. 28.1 gives the reason, and the text asks for the address that stays when a spine goes.
8. **The route of step 3 is typed.** BIRD does not share by weight here, and the way from leaf1 to the servers is one switch. The passed text of step 5 shows the price: such a route does not notice that a server is gone.
9. **`nexthop` and `weight` stand only in the manual.** The learner has seen both in the output of 27.2. Chapter 27 asks for `fibmatch` on the same manual page, and no project uses this part of it. `ip route replace` is from 5.2.
10. **Every way to take spine1 out of use is right,** when both leaves use only spine2 and spine1 still knows both leaves: `export none` or a filter on spine1, `import none`, a filter or a lower local preference on both leaves.
    Refused is what makes spine1 forget: BIRD stopped, a session ended, `import none` on spine1, `export none` on a leaf.
11. **The files about neighbours have `import` and `export` on lines of their own,** so that `sed` with a line number changes one of them.
12. **Step 5 begins with a machine from an old copy,** and the text says so. It does not say that rack 2 is missing in it. After a drain on the leaves, a second thing is in the way, which the learner did, and a hint names it only then.
13. **spine2 has no tab in step 5.** It has no power, so nobody can type there.
14. **Sixteen visitors** show that both servers are in use. Their numbers are not exactly 1 to 3, and the page says so. No text and no check says which visitor gets which server, or how many. The text and the question of step 5 need at least one visitor at each server: see "What I verified".
15. **"To drain"** is the usual word for step 4. The page names it only after the step.

## Manuals panel for this project

| Page | Note |
|---|---|
| ip-route.8 | Shows, adds and changes routes. Step 3 asks you to find something here. |
| ip-address.8 | Shows the addresses of a host. |
| ip-link.8 | Shows the interfaces of a host. |
| bridge.8 | Shows the ports of a switch, and which hardware address is where. |
| bird.8 | BIRD, and birdc, which talks to it while it runs. |
| curl.1 | curl -K takes its options and addresses from a file. |
| ping.8 | Asks another host for a reply. |

No note names the words of step 3. The course has all these pages already.

---

## What I verified

In the course's guest, on the site's own machine with BIRD 2.20.1, under v86 in headless Chromium. Run two or three sections at a time:

```sh
node bench/first-network.mjs --steps ./small-data-centre-steps.mjs
```

The file takes the checks and the hints from the page's own `project-steps.mjs`, so each Check in it proves that a step passes, or which hint the learner reads.

- **Step 1** With 65001 on leaf2 and on both spines, all sessions are *Established*, and leaf1 has no route to leaf2. Refused too: two numbers, 64999, a wrong number for a spine, a file that BIRD has not read, a typed route, an interface that is off, and a right number that stands only in a comment. Accepted: 65042 and 65099, and BIRD started before the spines are ready.
- **Step 2** Refused: a tunnel with another number, one that begins at 10.6.12.2, one with `remote`, another route target, and right numbers that stand only in a comment. Accepted: the file before the tunnel, and a tunnel typed by hand. spine1 has no route to 10.6.5.0/24. After a wrong route target that BIRD has read, `birdc configure` alone is not enough, as in 28.2, and the hint names `birdc restart shop`.
- **Step 3** Refused: web2 alone, equal shares, 3 to 1, 1 to 2 with a third way, and two routes with different metrics. Accepted: 10 and 30 in the other order, and the way to web2 three times. With each of the three, both servers had visitors.
- **Step 4** Accepted: `export none` and a filter with `reject` on spine1, `import none` on both leaves, and the local preference 50 on both leaves. Refused: BIRD stopped, `birdc disable`, an interface off, `import none` on spine1, `export none` on a leaf, one leaf only, and a typed route.
- **Step 5** After each of the four ways of step 4, the step can be done, and the hint names the leaf when spine1 is still out of use there. Refused: every visitor to web1, a typed route to leaf2, and a wrong number.
- **The start of steps 2 to 5** has the same addresses, routes, tunnel entries, sessions, announcements and files after the page's answers as after a build from nothing. One word differs: a route that the learner types has no *proto static*.
- **Time and memory** Building took 15 s on this computer, and about 20 s for the start of steps 3 to 5. 22 of 95 MB stayed available with everything up.
- **The page** `tests/small-data-centre-browser.cjs` does all five steps at 390 px light and 1200 px dark, both side by side and beside another emulator, and with the browser's processor at a third of its speed.

**The manual page.** Read in the course's own set, ip-route(8), under `nexthop`: "the nexthop of a multipath route", and "weight NUMBER - is a weight for this element of a multipath route reflecting its relative bandwidth or quality".

**Not verified**

- Nothing was run on a real phone, and no learner has tried the text.
- That large data centres drain a switch before a repair is common knowledge, and not from a source that this document names. The lab does not count lost packets in step 4: Check reads the routes.
- The humanisation review of the text was done by hand.

## What I left out

- **Counting the lost packets** while a spine is taken out, or switched off without a word.
- **A watch that takes web2 out of the route** when it cannot be reached. The route of step 3 is typed, and 29.3 has the idea.
