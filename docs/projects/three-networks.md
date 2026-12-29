# The project of Part 4: Join three independent networks

An optional project at the end of Part 4, in five steps on one network. Its form is that of the project of Part 1: see "How a project
differs from a chapter task" in [small-office.md](small-office.md). The network is the scenario `scenarios/three-networks`, in the shared
format. Every command and output below was run in a real guest: see "What I verified".

**Relies on:** chapters 17 to 21, and what they rely on: `ping` (1.2) with `-I` (the task of chapter 20), an address on `lo` (1.3), `man` (2.1), `ip route` (5.1), `traceroute` (5.3), the longest prefix (6.1), `sed -i` (8.2), and `cat -n`
and a line number for `sed` (20.1). The steps name no lesson. Their closed hints do.

## Summary

| Step | What the learner does | Ideas from | What is in the way |
|---|---|---|---|
| 1. Three routers, one network | Chooses the cost of each line, so that an old line waits until it is needed | 17.2, 17.3 | The costs are missing, and BIRD does not run |
| 2. Join the three networks | Fills in the sessions with East and South, and those between the routers of North | 18.1, 18.2 | A session inside a network has the same number at both ends |
| 3. Three owners, three lists of wishes | Turns what the owners want into local preferences and filters | 19.3, 20.1, 20.2 | Without them, both sides use the satellite, and North tells everybody about its inner lines |
| 4. The pc is cut off | Finds a false announcement, and closes every door to one's own network | 6.1, 20.3 | East announces half of North's network |
| 5. A link that falls silent | Chooses the times of BFD, and keeps one sender off the satellite | 21.2, 21.3, and the manual | The hold time is nine seconds, and a route cannot look at the sender |

How to read this document: quoted text (`>`) is what the learner reads. Hints are tried from the top, and the first one that fits is shown.

## The network

```text
 North, AS 65010                       East, AS 65020
                 r2 ───────────────────── r4 ──── server 10.7.4.10
               / │                        │       and 10.7.4.20 for the copies
 pc ──── r1 ──   │                        │ radio link
 10.7.1.10     \ │                        │
        old line r3 ───────────────────── r5 ──── archive 10.7.5.10
                        satellite       South, AS 65030
```

Five routers and three hosts. The network between r1 and r2 is 10.7.12.0/24, and so on, and the last number of an address is that of the router. r1, r2 and r3 also have 10.7.0.1, 10.7.0.2 and 10.7.0.3 on `lo`.

The introduction:

> Three networks have three owners: North, East and South. They want to reach each other, and each owner has wishes about how. In this project you run the routers of all three, and turn the wishes into costs, sessions and filters. At the end, a link falls silent, and the networks have to go on.
>
> You need what chapters 17 to 21 taught, and one command from the manual. This time you choose the commands yourself. There are five steps, all on the same network, and the page checks each one. The project is optional.
>
> The page remembers your step. The network itself lives in this tab only. When you come back later, the page builds the network again as it is at the start of your step. It has five routers and three hosts, so on a phone that can take some minutes.

---

## Step 1: Three routers, one network

Picture: yes. It has the interfaces, and the word *the old line*.

> North has three routers in a triangle, and r1 is the gateway of the pc. The routers should find their ways with OSPF.
>
> Each router has one more address, on `lo`, which belongs to no line: 10.7.0.1 on r1, 10.7.0.2 on r2 and 10.7.0.3 on r3. Such an address can be reached as long as any line to its router works. Step 2 uses them.
>
> The line between r1 and r3 is old and slow. This is what North wishes:
>
> 1. No router uses the old line as long as the other two work.
> 2. When one of the other two breaks, the old line takes over by itself.
>
> Each of the three has a file for OSPF. Only the costs are missing: the word COST stands in the place of each one. Put your own numbers there:
>
> ```text
> /etc/bird/ospf.conf
> ```
>
> BIRD does not run on these routers yet.
>
> **Done when:** r1, r2 and r3 are all neighbours of each other, and nothing goes over the old line.

Tabs: r1, r2, r3, pc. Closed hints:

> **Hint 1.** OSPF adds up the costs of all the lines on a way, and takes the lowest sum (lesson 17.3).
>
> **Hint 2.** Each router uses its own cost for what it sends. So a line has a cost at both of its ends.
>
> **Hint 3.** This shows the file with line numbers: *cat -n*. With a number before the *s*, `sed` changes only this line (lesson 20.1).
>
> **Outline**
>
> 1. Find the old line in the picture. Which interface is it on r1, and which one on r3?
> 2. Choose a cost for a good line. The way round has two of them.
> 3. Choose a cost for the old line, so that the way round is always cheaper.
> 4. Fill in the files on r1, r2 and r3, and start BIRD on each.
> 5. Count to ten. Look at the neighbours, and at the routes of r1 and r3.

| Check | Must |
|---|---|
| `r1-has-its-neighbours`, `r3-has-its-neighbours` | pass: all three are neighbours, over the old line too |
| `r1-spares-the-old-line`, `r3-spares-the-old-line` | pass: no route of BIRD leads over it |
| `HOST-files-can-be-read`, `HOST-uses-its-files`, `nobody-typed-a-route-on-HOST` for r1, r2 and r3 | pass |
| `r1-shares-the-old-line`, `r3-shares-the-old-line` | not needed to pass; they only choose a hint |

Any costs are right that keep the old line out of use.

Three hints come first at every step, but for one in step 4. Each is tried for all routers before the next one:

| Result | Hint |
|---|---|
| `nobody-typed-a-route-on-HOST` fails | HOST has a route that somebody typed. It would stay when the network changes. Delete it, or choose **Reset network**. |
| `HOST-files-can-be-read` fails | BIRD cannot read its files on HOST. Either a word in capitals still stands in the place of a value, or there is a mistake. `bird -p` prints the file, the line and the place. |
| `HOST-uses-its-files` fails | The files can be read now. But no BIRD there has read them since the last change: `birdc configure`, or `bird` if it does not run. |

Then:

| Result | Hint |
|---|---|
| `r1-has-its-neighbours` or `r3-has-its-neighbours` fails | The three are not all neighbours. All three lines have to work, the old one too. If one is off, turn it on. |
| A `shares` check passes where `spares` fails | For this router, the old line costs as much as the way round, so OSPF uses both. |
| Both `spares` checks fail | r1 and r3 still send over the old line. Add up the costs. From the third wrong Check on: the old line has to cost more than the two others together, at both ends. |
| One of them fails | This router still sends over the old line, and the other end does not. Each router uses its own cost. |
| Any other result | The costs are right. Count to ten, and check again. |

Why this is not the task of chapter 17 again: there a plan gives every cost, and the learner compares files with it. Here there is a wish, and the learner finds costs that fit it.

Passed:

> **Step 1 is done.** The routers of North have found every way inside it. The old line waits, and takes over by itself when another one breaks.

Answer (shown after three wrong Checks):

> The way round has two lines. With 10 for each of them, the old line has to cost more than 20, at both ends. It is `eth2` on r1, and `eth0` on r3. On r1:
>
> ```sh
> sed -i 4s/COST/100/ /etc/bird/ospf.conf
> sed -i s/COST/10/ /etc/bird/ospf.conf
> bird
> ```
> On r2:
>
> ```sh
> sed -i s/COST/10/ /etc/bird/ospf.conf
> bird
> ```
> On r3:
>
> ```sh
> sed -i 2s/COST/100/ /etc/bird/ospf.conf
> sed -i s/COST/10/ /etc/bird/ospf.conf
> bird
> ```
> If BIRD runs there already, use *birdc configure* in place of *bird*. If you have changed something else before, choose **Reset network** first.

---

## Step 2: Join the three networks

When the step begins, r1, r2 and r3 get a file for each neighbour. Picture: yes, all three networks.

> North now has a line to East and one to South. East and South have a BGP session with each other already, and their files about North are ready. North's part is missing.
>
> | Network | AS number | Its hosts are in |
> |---|---|---|
> | North | 65010 | 10.7.1.0/24 |
> | East | 65020 | 10.7.4.0/24 |
> | South | 65030 | 10.7.5.0/24 |
>
> **Sessions inside North.** Only r2 has a line to East, and only r3 has one to South. So how does r1 hear of the networks outside? A BGP session can also join two routers of one network. Over it, a router tells the others what it has heard from outside. In North, each router has such a session with each of the other two. It runs between the addresses on `lo`, so it goes on when one line breaks.
>
> On r1, r2 and r3, there is now a file about each neighbour, such as `/etc/bird/r2.conf`. The words ADDRESS and NUMBER stand in the place of what is missing. A file about a neighbour inside North has only two lines. The rest is in another file of BIRD.
>
> A star in the name of a file stands for any letters. So `/etc/bird/r*.conf` means all the files about neighbours at once. With such a name, `sed` changes every one of them.
>
> **Done when:** every router has all its sessions, and the pc, the server and the archive reach each other.

Tabs, from here on: all eight hosts. Closed hints:

> **Hint 1.** The first line of a file says who this router is. The second one says who the neighbour is: its address, and its AS number (lesson 18.1).
>
> **Hint 2.** r1, r2 and r3 have one owner. How many AS numbers does one owner need for them?
>
> **Hint 3.** As long as a word in capitals stands in one file of a router, BIRD there goes on with its old settings. The words for the state of a session are in lesson 18.2.
>
> **Outline**
>
> 1. On r1, read the two files, and fill them in.
> 2. On r2 and r3, fill in the file about the neighbour outside first. The picture has its address.
> 3. Then fill in the files about the neighbours inside.
> 4. Let BIRD read its files on all three.
> 5. Count to ten, and look at the sessions of each router.

| Check | Must |
|---|---|
| `HOST-has-its-sessions` for r1, r2, r3 and r5 | pass. These run first, and wait up to twelve seconds. Together they cover all six sessions |
| `HOST-names-its-inside-neighbours`, `r2-names-r4`, `r3-names-r5`, `r4-names-its-neighbours`, `r5-names-its-neighbours` | pass: the numbers and addresses are the real ones |
| `pc-reaches-server`, `pc-reaches-archive`, `archive-reaches-server` | pass |
| Those of step 1, and the three usual ones for all five routers | pass |

| Result | Hint |
|---|---|
| `HOST-names-its-inside-neighbours` fails | Which AS do the other routers of North belong to? From the third wrong Check on: to the same one, so both numbers are 65010. |
| `r2-names-r4` or `r3-names-r5` fails | This file does not fit the table and the picture. |
| `r4-names-its-neighbours` or `r5-names-its-neighbours` fails | Something that was right has changed. |
| Something inside North fails | A line may be off, or a cost has changed. |
| `HOST-has-its-sessions` fails | A session is not up. Count to ten, and check again. |

Why this is not the task of chapter 18 again: there two networks have one router each, and the learner finds a wrong number on the other side. Here the new thing is the session inside a network, which no lesson has.

Passed:

> **Step 2 is done.** Every host reaches every other one, and nobody typed a route.
>
> Look at the routes of r4 before you go on. North announces even the lines between its own routers. Not every owner wants that.

Answer (shown after three wrong Checks):

> Inside North, the neighbours have the same AS number as the router itself. On r1:
>
> ```sh
> sed -i s/NUMBER/65010/ /etc/bird/r2.conf
> sed -i s/NUMBER/65010/ /etc/bird/r3.conf
> birdc configure
> ```
> On r2:
>
> ```sh
> sed -i s/NUMBER/65010/ /etc/bird/r1.conf
> sed -i s/NUMBER/65010/ /etc/bird/r3.conf
> sed -i s/NUMBER/65020/ /etc/bird/r4.conf
> sed -i s/ADDRESS/10.7.24.4/ /etc/bird/r4.conf
> birdc configure
> ```
> On r3:
>
> ```sh
> sed -i s/NUMBER/65010/ /etc/bird/r1.conf
> sed -i s/NUMBER/65010/ /etc/bird/r2.conf
> sed -i s/NUMBER/65030/ /etc/bird/r5.conf
> sed -i s/ADDRESS/10.7.35.5/ /etc/bird/r5.conf
> birdc configure
> ```
> If you have changed something else before, choose **Reset network** first.

---

## Step 3: Three owners, three lists of wishes

When the step begins, each file about a neighbour outside has a filter for each direction. Picture: that of step 2, with the word *satellite*.

> All hosts reach each other. But nobody has asked the owners yet. This is what they wish.
>
> **North:**
>
> 1. East is our customer, and pays us more when more goes through East. So when there is a way through East, we use it.
> 2. East may also reach South through us. South may also reach our customer through us.
> 3. Nobody outside should hear of the lines and addresses between our own routers.
>
> **South:**
>
> 1. Our line to North goes over a satellite, and we pay for every packet. It has to be ready, but it is only for emergencies.
> 2. We are small. We carry packets for nobody but ourselves.
>
> **East:**
>
> 1. We carry packets for North and for South. Both may reach everything through us.
>
> The files on r4 already do what East wishes, so change nothing there. On r2, r3 and r5, the files about neighbours in other networks now have a filter for each direction. The word OTHER or OWN stands in the place of a network. The slash and the number after it are in the file already, so give `sed` only the address, such as 10.7.0.0.
>
> The local preference is 100 in all these files. Decide where it has to change.
>
> The wishes also have a bad side. When the line between r2 and r4 breaks, North and East lose each other, because South carries packets for nobody else. The owners know that.
>
> **Done when:** the packets between the pc and the archive go through East in both directions, the way over the satellite is ready, and each network announces what the wishes say.

> **Hint 1.** What a network announces decides who can send through it (lesson 20.2). Go through the wishes and ask: who may reach what through this router?
>
> **Hint 2.** The highest local preference wins before the length of the path is looked at, and it counts only for what this network sends (lesson 19.3).
>
> **Hint 3.** The routers inside North tell each other the local preference of a route. So a number on one router counts for all three.
>
> **Hint 4.** Trace the way from the pc to the archive, and then the way back.
>
> **Hint 5.** A router does not announce a route to the neighbour that it has it from. So *birdc show route export* can leave out a network that the filter lets through. It goes out when it is needed.
>
> **Outline**
>
> 1. Write down for each of the four files on r2, r3 and r5 which networks may go out.
> 2. Fill in these networks.
> 3. Find the router of North that hears of the way through East, and make this way the preferred one.
> 4. Do the same for South.
> 5. Let BIRD read its files, count to ten, and trace the way in both directions.

The four files, for the reviewer. North on r2 lets 10.7.1.0/24 (given) and 10.7.5.0/24 out to r4. North on r3 lets 10.7.1.0/24 (given) and 10.7.4.0/24 out to r5. South on r5 lets 10.7.5.0/24 out to both. All end with *reject*.

| Check | Must |
|---|---|
| `HOST-tells-the-right-networks` for r2, r3, r4 and r5 | pass |
| `north-goes-through-east`, `south-goes-through-east` | pass: traces from the pc and from the archive |
| `r3-spares-the-satellite`, `south-has-the-spare-ways` | pass: the way over the satellite is known at both ends |
| `r4-keeps-its-numbers` | pass: the page says to change nothing on r4. Another number there may do nothing at first. But after an emergency r4 might not go back to the radio link |
| Those of step 2, but for `pc-reaches-archive`, which the trace covers | pass |

**How a check reads a filter.** `/etc/lab/filters` on each router starts a second BIRD for a moment, which talks to nobody. It has a route to each of 18 networks, and asks the filter from the learner's file about each. So the check compares what a filter does, and not how it is written. The answers are kept as long as the file has the same text, because the start of a BIRD takes time on a phone. It also sees what the normal state does not show: North tells East about South's network only in an emergency, because its own way there leads through East.

| Result | Hint |
|---|---|
| `r4-keeps-its-numbers` or `r4-tells-the-right-networks` fails | On r4 something that was right has changed. |
| `r2-tells-…`, `r3-tells-…` or `r5-tells-…` fails | Look at this filter. Who may reach what through this network? |
| A session is not up | Count to ten, and check again. |
| `north-goes-through-east` fails | What decides before the length of the path? Which router of North hears of which way? |
| `r3-spares-the-satellite` fails | r3 has no way over the satellite behind the one through East. Look at the filter for what comes in from r5. |
| `south-goes-through-east` fails | The replies come back over the satellite. Which router decides that? |
| `south-has-the-spare-ways` fails | A way over the satellite is missing on r5. Look at the filter for what comes in from r3. |

Why this is not the tasks of chapters 19 and 20 again: in 19 the way is given, and nothing is filtered. In 20 one router of one firm has a policy in four exact points. Here three owners say what they want in their own words, and the learner finds the router, the file and the network for each.

Passed:

> **Step 3 is done.** The packets between North and South go through East, there and back. The satellite is ready, and no packet of a host uses it until it is needed.
>
> One number on one router of North is enough. The other two follow it, because the routers of one network tell each other the local preference.

Answer (shown after three wrong Checks):

> r2 hears of the way through East. So the routes from r4 get a higher number there, and r2 tells r1 and r3. To East, North announces its own network and that of South. On r2:
>
> ```sh
> sed -i s/100/200/ /etc/bird/r4.conf
> sed -i s/OTHER/10.7.5.0/ /etc/bird/r4.conf
> birdc configure
> ```
> To South, North announces its own network and that of its customer, East. On r3:
>
> ```sh
> sed -i s/OTHER/10.7.4.0/ /etc/bird/r5.conf
> birdc configure
> ```
> South prefers the way through East, and announces only its own network to both. On r5:
>
> ```sh
> sed -i s/100/200/ /etc/bird/r4.conf
> sed -i s/OWN/10.7.5.0/ /etc/bird/r4.conf
> sed -i s/OWN/10.7.5.0/ /etc/bird/r3.conf
> birdc configure
> ```
> Other numbers are right too, as long as the way through East has the higher one. If you have changed something else before, choose **Reset network** first.

---

## Step 4: The pc is cut off

When the step begins, r4 announces 10.7.1.0/25, and each filter for what comes in has one more rule.

> The pc gets no replies any more. It does not even reach r1, which is on the same network. Nobody has changed anything in North. Find out why.
>
> The owners then agree on one more wish. It is the same for all three:
>
> 1. We never take our own network from outside, and no part of it either, whoever announces it.
>
> Each session with another network is a door: a false route can come in there. On r2, r3, r4 and r5, every filter for what comes in has a new first rule for this wish, with the word OWN in the place of a network.
>
> The mistake that cut the pc off is on another router, in none of the files about neighbours. Its owner will mend it tomorrow, so leave it there. The next mistake can come from anywhere.
>
> **Done when:** no network takes its own addresses from any neighbour outside, and all hosts reach each other again.

> **Hint 1.** On r1, two routes fit the address of the pc. The longest prefix wins (lesson 6.1).
>
> **Hint 2.** The number in the square brackets at the end of a route says which AS announces it (lesson 20.3). The word *from* names the router of North that told r1. You can pass over the numbers in the round brackets.
>
> **Hint 3.** North has two doors, one on r2 and one on r3. How many do East and South have?
>
> **Outline**
>
> 1. On the pc, ping r1. On r1, look at the routes.
> 2. Ask BIRD on r1 who announces the wrong one.
> 3. Close the door that it came through, and see whether the pc has its replies again.
> 4. Close all the other doors. Each rule names the network of the router that it is on.
> 5. Let BIRD read its files on all four routers.

| Check | Must |
|---|---|
| `false-route-is-gone`, `pc-reaches-r1` | pass |
| `HOST-guards-its-doors`, `HOST-takes-the-others` for r2, r3, r4 and r5 | pass: they ask the filters, as in step 3 |
| Those of step 3 | pass |

| Result | Hint |
|---|---|
| A word in capitals is left, and `pc-reaches-r1` fails | On r1, two routes fit the address of the pc. Which one wins, and from which AS does it come? |
| `HOST-takes-the-others` fails | A filter refuses a network that is not its owner's own. |
| `HOST-guards-its-doors` fails | A filter still lets its owner's network in, or a part of it. The sign *~* has to stay. |
| Any of step 3 | The hint of step 3. |

Why this is not 20.3 again: there somebody else protects itself against a false route to a third network. Here the network that is taken is one's own, so the pc loses even its own router, and one closed door mends the ping but not the policy.

Passed:

> **Step 4 is done.** North does not take a false route to its own network any more, whoever announces it. The same mistake cannot cut East or South off from their own hosts either.

Answer (shown after three wrong Checks):

> r4 announces 10.7.1.0/25, the lower half of North's network, and r2 believed it. Each network refuses its own addresses at all its doors. On r2:
>
> ```sh
> sed -i s/OWN/10.7.1.0/ /etc/bird/r4.conf
> birdc configure
> ```
> On r3:
>
> ```sh
> sed -i s/OWN/10.7.1.0/ /etc/bird/r5.conf
> birdc configure
> ```
> On r4:
>
> ```sh
> sed -i s/OWN/10.7.4.0/ /etc/bird/r2.conf
> sed -i s/OWN/10.7.4.0/ /etc/bird/r5.conf
> birdc configure
> ```
> On r5:
>
> ```sh
> sed -i s/OWN/10.7.5.0/ /etc/bird/r3.conf
> sed -i s/OWN/10.7.5.0/ /etc/bird/r4.conf
> birdc configure
> ```
> If you have changed something else before, choose **Reset network** first.

---

## Step 5: A link that falls silent

When the step begins, r4 has taken the false route back, and r4 and r5 have a form for BFD. Picture: that of step 3, with the words *radio link*.

> The line between r4 and r5 is a radio link. Yesterday it fell silent: nothing got through, and both ends stayed up. It took several seconds until the satellite took over. East and South wish:
>
> 1. We notice within a second.
> 2. The radio loses a packet now and then. One missing packet does not end the session.
> 3. To watch the link, each side sends about five packets in a second, or fewer.
>
> On r4 and r5, the file for BFD is `/etc/bird/bfd.conf`. The words TIME and COUNT stand in the place of two numbers. The file that each of the two has about the other has a new last line.
>
> **The copies.** All day long, the server sends copies of its files to the archive. They leave with an address of their own, 10.7.4.20. The copies can wait, so they must never go over the satellite. r3 is the last router before it, and should refuse them. Everything else may still pass.
>
> A route looks only at where a packet goes. But Linux also has rules, which it asks before the routes, and they can look at other things. The course has not shown them. The answer is in the manual:
>
> ```text
> man ip-rule
> ```
>
> To test the link, ping from the pc as below. The link falls silent three seconds after pings like these begin, and works again 25 seconds later:
>
> ```text
> ping -q -i 0.1 -c 90 10.7.5.10
> ```
>
> **Done when:** r4 and r5 watch each other as the wishes say, and a rule of *ip rule* on r3 refuses the copies, and nothing else.

> **Hint 1.** BFD gives a neighbour up after *interval* times *multiplier* (lesson 21.3). Which pairs of numbers fit all three wishes?
>
> **Hint 2.** Both routers have to ask for BFD, each in its file about the other.
>
> **Hint 3.** In the manual, a new rule is *ip rule add*, then a SELECTOR, then an ACTION. Which selector looks at where a packet comes from? The list of ACTION leaves something out: one of the types under DESCRIPTION can stand there too.
>
> **Hint 4.** With `-I` and an address, ping on the server sends as the copies do.
>
> **Outline**
>
> 1. Choose the two numbers, and fill them in on r4 and r5.
> 2. Turn BFD on in the file about the other router, on both.
> 3. Let BIRD read its files, count to five, and look at the sessions of BFD.
> 4. In the manual, find the selector and the type for the rule.
> 5. Add the rule on r3, and look at the list of rules.
> 6. Ping from the pc, and count the missing replies.

| Check | Must |
|---|---|
| `r4-hears-r5`, `r5-hears-r4` | pass. They run first, and wait while the link is silent |
| `HOST-asks-for-bfd`, `HOST-notices-within-a-second`, `HOST-sends-at-most-five`, `HOST-forgives-one-packet` for r4 and r5 | pass: they read the times that BIRD uses |
| `copies-stay-off-the-satellite`, `others-may-use-the-satellite` | pass: they ask Linux on r3 what it does with a packet from this address |
| `copies-arrive` | pass: the copies still get through over the radio link |
| `HOST-filters-are-right` for r2, r3, r4 and r5, and those of step 3 | pass |

Every pair of times is right that fits the wishes: 200 milliseconds or more, two packets or more, and a second or less together. The answer has 300 and 3. All three types that refuse are right for the rule: *blackhole*, *unreachable* and *prohibit*.

| Result | Hint |
|---|---|
| A filter, r4's local preference or something in North has changed | It was right. |
| `HOST-asks-for-bfd` fails | On this router, the session does not ask for BFD. |
| `r4-hears-r5` or `r5-hears-r4` fails | Both ends ask, but do not hear each other yet. |
| `…-sends-at-most-five`, `…-forgives-one-packet`, `…-notices-within-a-second` fails | Which wish the times do not fit. |
| A session is not up | Count to ten, and check again. |
| `others-may-use-the-satellite` fails | A rule on r3 is too wide. |
| `copies-arrive` fails | A router on the usual way refuses the copies. |
| `copies-stay-off-the-satellite` fails | A route looks only at where a packet goes. From the third wrong Check on: the word is *from*, and the three types. |
| A way of step 3 fails | The hint of step 3. |
| Any other result, in steps 2 to 5 | A host does not reach another one yet. Count to ten, and check again. |

Why this is not the task of chapter 21 again: there the times are given, and the faults are to be found. Here the learner works the times out, and the second half is new.

Passed:

> **Step 5 is done.** When the radio link falls silent, the satellite takes over within about a second, and the copies wait until the link is back.
>
> Try it once more. On the pc:
>
> ```sh
> ping -q -i 0.1 -c 70 10.7.5.10
> ```
> Within fifteen seconds after that, ping the archive from the server, first as the copies do and then as everybody else:
>
> ```sh
> ping -c 1 -I 10.7.4.20 10.7.5.10
> ping -c 1 10.7.5.10
> ```

Answer (shown after three wrong Checks):

> On r4 and on r5, three packets every 300 milliseconds make 0.9 seconds:
>
> ```sh
> sed -i s/TIME/300/ /etc/bird/bfd.conf
> sed -i s/COUNT/3/ /etc/bird/bfd.conf
> ```
> On r4, let the session with r5 ask for BFD:
>
> ```sh
> sed -i s/off/on/ /etc/bird/r5.conf
> birdc configure
> ```
> On r5, let the session with r4 ask for it:
>
> ```sh
> sed -i s/off/on/ /etc/bird/r4.conf
> birdc configure
> ```
> On r3, refuse what comes from the copies. The words *blackhole* and *unreachable* are right too:
>
> ```sh
> ip rule add from 10.7.4.20 prohibit
> ```
> If you have changed something else before, choose **Reset network** first.

---

## Decisions

1. **Five routers, and not the six of the spike's ring.** Only one of three networks needs more than one router to show what a network inside is. The sixth would take 3 MB and ten seconds of building on a slow phone, and show nothing new.
2. **BGP between the routers of one network** is not in a lesson. With two routers at the edge of North there is no way around it, so step 2 explains it in one paragraph. What is new for the learner is one number. The rest (`next hop self`, and that only routes from outside are passed on) is in `extra.conf`, which BIRD's main file takes in.
3. **The numbers on `lo`** make OSPF worth its work: the sessions inside need it.
4. **A customer in place of "customer first".** North prefers East because East pays. South wants to save the satellite. Two reasons lead to the same way, from both ends, and each owner can decide only for its own packets.
5. **North and East lose each other when the line between r2 and r4 breaks.** That is what South's wish means, and the page says so.
6. **Words in capitals,** as in the tasks of chapters 18 and 20. Each stands for one thing that the learner decides. No step needs a new line in a file.
7. **The false announcement stays** in step 4, so that the doors do the work.
8. **The rule for the copies** is the step for the manual. It cannot be done with a route or a filter of BGP, because both look at the destination. A firewall could do it, and the page asks for a rule.
9. **The link falls silent only in step 5,** when pings with less than half a second between them have crossed it for three seconds.

10. **Turning the satellite off by hand is refused,** and so is a typed route: South wants the spare way to be ready.
11. **r5 takes the false route of step 4.** Its rule guards only South's own network. So the page says that North does not take it, and not that nobody does.
12. **A stricter filter in step 3 is right too.** When r2 takes only the networks of East and South, the false route of step 4 cannot get in. `begin-4` waits for it, ends with an error, and
    the page builds step 4 from nothing, with the course's own files. The step works, but this learner's filter is gone.

## Manuals panel

bird(8), ip-route(8), ip-rule(8), traceroute(1) and ping(8). The note of ip-rule says only that step 5 needs a rule.

## In the guest

- **No new program and no new module.**
- **The line between r4 and r5** is silenced on r4: netem loses all that goes out, and a table of nft drops all that comes in. An nft rule for what goes out would tell BIRD at once, because sending fails then.
- **`/etc/lab` is in `private_dirs`.** Otherwise a copy of the whole folder on one router also takes the empty files that stand there for those of the others.
- **`include` in a file of BIRD** has to be at the beginning of a line.
- **The guest's `sed` is that of BusyBox,** which has no address `0,/…/`.
- **A word in capitals keeps BIRD on its old settings.** So the network goes on while the learner fills in a form.

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), on the site's own machine, with `spike/v86/bench/three-networks-steps.mjs`:

```sh
node bench/first-network.mjs --steps ./three-networks-steps.mjs
```

- **Every check of every step,** at its start, with the right answer, with other right ones, and with wrong ones. Each expected result, pass or fail, came.
- **Step 1** Accepted: 100, and 21 against 10 and 10. Refused: one cost everywhere, 20 (both ways are used), one end only, and the old line turned off.
- **Step 2** Accepted: BIRD started again in place of `birdc configure`. Refused: a number of another network for the neighbours inside, and the wrong one for South. With the line between r1 and r2 off, the sessions inside stay up over the old line.
- **Step 3** Accepted: a higher number for the way through East, or a lower one for the satellite. Refused: North's number alone; the neighbour's own network in a filter; a network of North announced by South; the satellite turned off, or its routes refused; a typed route; another number on r4.
- **Step 4** Accepted: a filter written in another way. Refused: the wrong network at a door, and *=* in place of *~*.
- **Step 5** Accepted: 200 and 5, 300 and 3, 500 and 2, and each of the three types of rule. Refused: 400 and 3, 100 and 3, 900 and 1, BFD at one end, a rule about where packets go, one for all of East, and one on r4.
- **The emergency:** with 300 and 3, 10 of 70 pings were lost when the link fell silent, ten pings in a second. Without BFD, 92 of 150 were lost. The copies got *Packet filtered* from r3, and all other packets to South went over the satellite. When the link worked again, everything went back.
- **Memory:** with step 5 up, `free` shows 18 of 95 MB available.
- **Time:** the start of step 5 took 66 and 74 seconds from nothing, beside two or three other guests.
- **The page:** `tests/three-networks-browser.cjs`, all five steps at 390 px light and 1200 px dark. With the browser's processor at a third of its speed, and other guests beside it, all five steps passed too at 390 px. There BFD can give the link up although it works, so a ping after that can lose nothing.
- **How long a Check takes:** 54 checks of step 5 took 21 seconds beside three other guests.

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- Nothing was run on a real phone. No learner has tried the text.
- That owners of real networks prefer a customer's way because it earns money is general knowledge, and not from a source that this document names.

## What I left out

- **Asking others for another way in,** by making a path longer. Issue #80.
- **How BGP inside a network works in full:** `next hop self`, and why each router needs a session with each other one. The page gives only the reason why r1 needs them.
- **BFD on the other two lines** between the networks. It would be the same four values again.
