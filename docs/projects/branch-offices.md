# The project of Part 2: Connect two branch offices

An optional project at the end of Part 2, in five steps on one network. The network is the scenario `scenarios/branch-offices`, in the shared
format. Every command and output below was run in a real guest: see "What I verified". The form is that of the
[project of Part 1](small-office.md).

**Relies on:** chapters 1 to 10. The steps name no lesson in their text. Their closed hints and the hints after a wrong Check do.

## Summary

| Step | What the learner does | Ideas from | What is in the way |
|---|---|---|---|
| 1. Plan two more networks | Finds the size of two networks, and where they fit beside one that is in use | 3.2, 3.3 | A network of 128 addresses can begin at two places only, and one is taken |
| 2. From one office to the other | Gives two hosts and two routers their ways, there and back | 5.2, 5.5, 6.1 | r1 has an old route with a longer prefix for half of the depot |
| 3. One line to the internet | Follows a packet out of the depot, and finds why no answer comes back | 5.2, 9.1, 9.2 | The rule on r1 fits only the addresses of the shop |
| 4. The tablet for the customers | Chooses the router, the list and the rule, and lets the rule count | 10.1, 10.3, and the manual | The answers of the tablet have to pass. The word that counts is only in the manual |
| 5. No orders at the till | Finds a fault that begins with the step | 9.2, 10.1 | r2 puts its own address into what goes to the depot, and stock lets only the till's address in |

How to read this document: quoted text (`>`) is what the learner reads. Hints are tried from the top, and the first one that fits is shown.

The introduction:

> A small firm sells and repairs bicycles. Its shop has a network, and a line to the internet. The till is there, where customers pay. Now the firm also has a depot on the other side of the town, where it keeps its parts. In this project you connect the two: you plan the addresses, find the ways, share the one line to the internet, and keep the customers out of the depot.
>
> You need only what chapters 1 to 10 taught, and one word from the manual. The page says what must be true, and you find out how. There are five steps, all on the same network, and the page checks each one. The project is optional.
>
> The page remembers your step. The network itself lives in this tab only. When you come back later, the page builds the network again as it is at the start of your step.

---

## Step 1: Plan two more networks

```text
till   10.30.4.10 ──┐                eth0 10.30.4.1
                    ├── shop ──── r1 eth1 203.0.113.2 ──── internet 203.0.113.1
tablet 10.30.4.20 ──┘                eth2
                                      │ line
                                     eth0
                                     r2
                                     eth1
                                      │
desk ───────────────────────────── depot ───────────────── stock
```

Picture: yes. The learner needs to see which interface is on which network.

> The firm has the addresses from 10.30.4.0 to 10.30.4.255 for all of its offices. The shop uses the first part of them, 10.30.4.0/26, and this stays as it is. In the part that is left, plan two more networks:
>
> | Network | Has room for | Where |
> |---|---|---|
> | the line | the two routers | right after the shop's network |
> | the depot | 70 hosts. r2 is one of them | where there is room for it |
>
> Give each network the smallest size that has room for its hosts. No network here has the prefix `/31`. No address may be in two networks.
>
> Then give each interface its address, with the prefix of its network:
>
> | Host | Interface | Its address |
> |---|---|---|
> | r1 | `eth2` | the line's first one for a host |
> | r2 | `eth0` | the line's second one |
> | r2 | `eth1` | the depot's first one for a host |
> | desk | `eth0` | the depot's second one |
> | stock | `eth0` | the depot's last one for a host |
>
> **Done when:** each of the five interfaces has this one address with the right prefix, and no other.
>
> The offices do not reach each other yet. That is step 2.

Closed hints:

> **Hint 1.** Two addresses in each network are not for hosts. So how many addresses does each of the two networks need? The sizes are in lesson 3.2.
>
> **Hint 2.** A network cannot begin anywhere. It begins at a multiple of its size (lesson 3.2). Write down the places where a network of the depot's size can begin, and look which of them is free.
>
> **Outline**
>
> 1. Work out the size of the line, and of the depot, and the prefix of each.
> 2. The line begins right after the last address of the shop's network. Find that address.
> 3. Find the one place where the network of the depot fits.
> 4. Write down the first and the last address for a host in each network.
> 5. Add the five addresses, and look at the result on each host.

Tabs: r1, r2, desk, stock.

INTERFACE is one of the five, in the order of the table: `r1-line`, `r2-line`, `r2-depot`, `desk` and `stock`.

| Check | Must |
|---|---|
| `INTERFACE-has-address`, `INTERFACE-has-one` | pass |
| `r1-keeps-its-addresses` | pass (they were right) |
| `INTERFACE-has-any`, `INTERFACE-has-prefix`, `r2-other-way-round` | not needed to pass; they only choose a hint |

| Result | Hint |
|---|---|
| `r1-keeps-its-addresses` fails | The addresses of r1 on `eth0` or `eth1` changed. They were right: reset. |
| `r2-other-way-round` passes | r2 has a right address on the wrong interface. |
| `has-address` passes, `has-one` fails | The interface has the right address, and another one as well. |
| `has-any` fails | The interface has no address yet. |
| `has-prefix` fails | Not the right prefix yet: room for two hosts and no more (the line), or the smallest size with room for 70 hosts (the depot). |
| Any other result | The right prefix, and not the right address: where the line begins, or the two places where the depot can begin. |

Passed:

> **Step 1 is done.** The shop has 10.30.4.0/26, the line 10.30.4.64/30, and the depot 10.30.4.128/25. The addresses from 10.30.4.68 to 10.30.4.127 are still free.

Answer (shown after three wrong Checks):

> The line needs 4 addresses, so `/30`, and begins at 10.30.4.64. The depot needs 72, and 64 is too small, so 128: `/25`. A network of 128 addresses begins at 0 or at 128, and the shop is at 0. So the depot gets 10.30.4.128/25. On r1:
>
> ```sh
> ip addr add 10.30.4.65/30 dev eth2
> ```
>
> On r2:
>
> ```sh
> ip addr add 10.30.4.66/30 dev eth0
> ip addr add 10.30.4.129/25 dev eth1
> ```
>
> On desk:
>
> ```sh
> ip addr add 10.30.4.130/25 dev eth0
> ```
>
> On stock:
>
> ```sh
> ip addr add 10.30.4.254/25 dev eth0
> ```
>
> If an interface has another address too, take that one away with `del` in place of `add`.

Why this is not chapter 3's task again: there the page says where each network begins, and the learner finds its end. Here the place is the question.
The project of Part 1 has one network, and it begins where the page says.

---

## Step 2: From one office to the other

When the step begins, the page gives r1 the route `10.30.4.192/26 via 10.30.4.2`. Nobody has this address. The text says that something on r1
is left from earlier times, and not what it is.

Picture: that of step 1, with the five new addresses, and without their prefixes. It stands in steps 2 to 5.

> Every host in the shop has to reach every host in the depot, and the other way round. This also goes for hosts that come later. Both routers pass packets on already. The till and the tablet have r1 as their gateway. In the depot, nobody knows a way to anywhere yet.
>
> So r1 has to send packets for every address in the depot's network to r2, and not only for the two hosts of today.
>
> r1 has been in the shop for years. One thing on it is left from earlier times, and it is in the way now.
>
> stock has two pages. The list of parts, at port 80, is for the whole firm. The orders, at port 8080, are for the till only. A firewall on stock makes sure of that. It is right, so leave it as it is.
>
> **Done when:** the till and desk get replies from each other, each office knows the way to the whole network of the other one, and the till gets both pages:
>
> ```sh
> wget -qO - 10.30.4.254
> ```
>
> ```sh
> wget -qO - 10.30.4.254:8080
> ```

Closed hints:

> **Hint 1.** A ping needs a way there and a way back (lesson 5.5). For each host and router ask: where does it send a packet for the other office?
>
> **Hint 2.** Ping desk from the till, and then stock. Do both pings end in the same way?
>
> **Hint 3.** When two routes fit one address, only one of them counts (lesson 6.1).
>
> **Outline**
>
> 1. Give desk and stock a way to the shop.
> 2. Give r2 a way to the shop.
> 3. Give r1 a way to the whole network of the depot.
> 4. Ping desk and stock from the till. If only one replies, compare the routes on r1 that fit the other one.
> 5. Take away what is not needed any more, and get both pages.

Tabs: till, r1, r2, desk, stock.

| Check | Must |
|---|---|
| Those of step 1 | pass |
| `r1-sends-the-depot-to-r2` | pass: r1 uses r2 for six addresses in all parts of the depot's network |
| `desk-knows-the-way-to-the-shop` and the same for stock and r2 | pass: for three addresses in all parts of the shop's network |
| `till-reaches-desk`, `desk-reaches-till`, `till-gets-the-parts`, `till-gets-the-orders` | pass |
| `r1-passes-packets-on`, `r2-passes-packets-on`, `r1-knows-the-way-out`, `till-gets-the-internet`, `stock-has-both-pages`, `stock-keeps-its-rules`, `r1-translates-only-outwards`, `r2-translates-nothing` | pass (they were right) |
| `r1-sends-half-to-r2`, `r1-has-the-old-route` | not needed to pass; they only choose a hint |

| Result | Hint |
|---|---|
| Something that was right has changed: an address, forwarding, r1's default route, stock's pages or its rules | Says what it is, and to put it back or to reset. |
| `r1-translates-only-outwards` or `r2-translates-nothing` fails | A rule puts another address into packets between the offices. Routes are enough here. |
| desk or stock does not know the way to the shop | Begin in the depot. Which address of r2 can the host reach by itself? |
| r2 does not know the way to the shop | Which address of r1 is on the line? |
| `r1-sends-half-to-r2` and `till-reaches-desk` fail | The way back is missing. Where do packets for desk go now? |
| `r1-sends-the-depot-to-r2` fails, `r1-has-the-old-route` and `till-gets-the-parts` pass | stock gets its packets, but the old route still fits the rest of the second half. |
| `r1-sends-the-depot-to-r2` fails, `r1-has-the-old-route` passes, first or second wrong Check | Two routes fit stock, and the wrong one wins. |
| The same, later wrong Checks | Names the old route. |
| `r1-sends-the-depot-to-r2` fails | A route has to cover the whole network of the depot. |
| `till-gets-the-internet` fails | The till had the internet at first: reset. |
| Any other result | Every route is right. Something else changed: reset. |

Passed:

> **Step 2 is done.** The offices reach each other. The old route had a longer prefix than a route to the whole depot, so it won for half of it.

Answer (shown after three wrong Checks):

> On desk and on stock:
>
> ```sh
> ip route add default via 10.30.4.129
> ```
>
> On r2:
>
> ```sh
> ip route add default via 10.30.4.65
> ```
>
> On r1, take the old route away, and add the one to the depot:
>
> ```sh
> ip route del 10.30.4.192/26
> ip route add 10.30.4.128/25 via 10.30.4.66
> ```
>
> If Linux says *File exists*, there is another route to the same network already. Use `replace` in place of `add`.

Why this is not a task of chapter 5 or 6 again: forwarding is on, and the learner is not told what is missing. The route in the way is found from two pings that end
in different ways. In 6.1 the old route leads to the second router, and the page says that a network has moved.

---

## Step 3: One line to the internet

When the step begins, desk starts to ping 203.0.113.1 every few seconds.

> The firm has one line to the internet, at r1. The shop has used it for years. Now the depot needs it too.
>
> The host called internet stands for the whole internet. It belongs to others, so change nothing there. It has a page for everybody at 203.0.113.1.
>
> To help you, desk pings 203.0.113.1 every few seconds by itself. When desk knows a way to the internet, you can watch these pings on the routers.
>
> Between the offices nothing changes: there, every packet keeps the address of its sender.
>
> **Done when:** all of this is so:
>
> - desk, stock, the till and the tablet get the page of the internet with the command below.
> - desk, stock and r2 have a way to every other address on the internet too.
> - The till still gets the parts and the orders.
>
> ```sh
> wget -qO - 203.0.113.1
> ```

Closed hints:

> **Hint 1.** Follow a ping from desk, one router at a time. The option *-i any* of tcpdump shows where a packet comes in and where it goes out (lesson 9.2).
>
> **Hint 2.** What does the internet need, to answer a host with a private address? Lesson 9.1 has it.
>
> **Hint 3.** The shop has the internet, and the depot does not. What on r1 makes a difference between the two?
>
> **Outline**
>
> 1. Look whether desk, stock and r2 know a way to the internet.
> 2. On r1, watch the pings of desk. Do they go out? From which address?
> 3. Read the rule on r1, one word after the other, with a packet from desk in mind.
> 4. Change the rule, or add one. It must not fit packets between the offices.
> 5. Get the page on all four hosts, and the orders on the till.

Tabs: till, tablet, r1, r2, desk, stock, internet.

| Check | Must |
|---|---|
| Those of step 2 | pass |
| `desk-gets-the-internet`, `stock-gets-the-internet` | pass |
| `tablet-gets-the-internet`, `internet-as-it-was` | pass (they were right) |
| `desk-knows-the-way-out` and the same for stock and r2 | pass: also for addresses that nobody has here |

| Result | Hint |
|---|---|
| Something that was right has changed, also on the host internet, or a route of step 2 | Says what it is, and to put it back or to reset. |
| `r2-translates-nothing` fails | r2 does not have to translate: r1 has the line to the internet. |
| `r1-translates-only-outwards` fails | The rule also fits packets between the offices. It has to name the interface that leads to the internet. |
| desk, stock or r2 does not know the way out | Which route fits every address that has no route of its own? |
| The till or the tablet does not get the internet | r1 has to put its address into the packets of both offices. |
| Only one of desk and stock gets the internet | The rule has to fit the whole network of the depot. |
| Neither desk nor stock gets the internet, first or second wrong Check | Watch four packets on r1. |
| The same, later wrong Checks | Read the rule. Which addresses does it fit? |
| Any other result | Something else changed: reset. |

Passed:

> **Step 3 is done.** For the internet, both offices are one address: 203.0.113.2. Between the offices, everybody keeps their own.

Answer (shown after three wrong Checks):

> The rule on r1 begins with *ip saddr 10.30.4.0/26*, so it fits only the shop. On r1, put one in its place that fits everything that goes to the internet:
>
> ```sh
> nft flush chain ip nat postrouting
> nft add rule ip nat postrouting oifname eth1 masquerade
> ```
>
> desk, stock and r2 need a default route. If one of them has none, add it. On desk and on stock:
>
> ```sh
> ip route add default via 10.30.4.129
> ```
>
> On r2:
>
> ```sh
> ip route add default via 10.30.4.65
> ```

Why this is not chapter 9 again: there the rule is missing, or names the wrong interface. Here the rule is right for the office that it was made for, and a second
office came later. A rule without an interface gives the depot the internet, and takes the orders away from the till.

---

## Step 4: The tablet for the customers

When the step begins, r1 and r2 each get a table *guard* with the empty lists *incoming* (`hook input`) and *passing* (`hook forward`), both with `policy accept`. The pings of desk end.

> Customers use the tablet in the shop. The owner does not want them to get into the depot with it. So the owner asks for this:
>
> - The tablet still gets the internet.
> - The tablet can begin nothing with a host in the depot: no ping, no page, nothing.
> - desk still gets the page with the settings of the tablet, at 10.30.4.20.
> - For everybody else, nothing changes.
>
> For this, r1 and r2 each have a table *guard* now, with two empty lists. One rule in one of the four lists is enough. You choose the router, the list and the rule.
>
> The owner also wants to know whether somebody tries to get in. So a rule has to count the packets that it stops, and no others. Then `nft` shows their number when it prints the rule. The course has not shown the word for this. It is in the manual:
>
> ```sh
> man nft
> ```
>
> **Done when:** all of this is so, and each packet that is stopped is counted.

Closed hints:

> **Hint 1.** Which kind of list is for packets that a router passes on? It is in lesson 10.1.
>
> **Hint 2.** When desk gets the page of the tablet, the tablet sends packets into the depot too. How can a rule tell these from the ones that the tablet begins? It is in lesson 10.3.
>
> **Hint 3.** What are the three things that all packets to stop have in common? Think of who sends them, where they go, and what they begin.
>
> **Hint 4.** A rule is made of statements, and the manual has a part for each. Search the page for *hit count*.
>
> **Outline**
>
> 1. Choose a router that all these packets pass, and its list for packets that it passes on.
> 2. Write a rule that fits only what the tablet begins with the depot, and drops it.
> 3. Try it: from the tablet to stock and to the internet, and from desk to the tablet.
> 4. Find the word that counts, and put it into the rule where only the stopped packets get to it.
> 5. Ping stock from the tablet, and look whether the number goes up. Then use the tablet for the internet. The number has to stay.

Tabs: tablet, till, r1, r2, desk, stock.

| Check | Must |
|---|---|
| Those of step 3 | pass |
| `desk-reads-the-tablet` | pass (it was right) |
| `tablet-gets-no-reply`, `tablet-gets-no-page` | pass: nothing from desk and stock, also not at a port that the text does not name |
| `r1-counts-the-pings` or the same for r2, and `r1-counts-the-pages` or the same for r2 | one of each two passes: the number went up while the tablet pinged, and again while it asked for pages |
| `r1-counts-others`, `r2-counts-others` | both fail: the number stays while everybody else uses the network, and the tablet the internet |
| `r1-rule-for-itself`, `r2-rule-for-itself` | not needed to pass; they only choose a hint |

`r1-notes-its-count` and `r2-notes-its-count` write the numbers down before the tablet tries. So the order counts, and these checks run first.

| Result | Hint |
|---|---|
| Something that was right has changed, also a rule that translates | Says what it is, and to put it back or to reset. |
| The till and the depot do not reach each other | A rule fits more than the tablet. |
| Nobody in the firm gets the internet | The rule on r1 from step 3 is gone, or a new one stops too much. |
| `tablet-gets-the-internet` fails | The rule has to fit only what goes to the depot. |
| The till, desk or stock has no internet | A rule fits more than the tablet. |
| `desk-reads-the-tablet` fails | A rule that stops everything from the tablet stops its answers as well. |
| The tablet is not stopped, and a list *incoming* drops something | This list is for packets to the router itself. |
| The tablet is not stopped | No rule stops all that the tablet begins. |
| No router counts the tablet | No rule counts what it stops. In the manual, search for *hit count*. |
| Only its pings are counted, or only its requests for pages | Each rule that stops something has to count. |
| A router counts others | nft reads a rule from left to right, and counts every packet that has fitted so far. |

Passed:

> **Step 4 is done.** The tablet can begin nothing in the depot, its answers still pass, and you can see how often somebody tries. Look at the number again after the tablet has pinged stock.

Answer (shown after three wrong Checks):

> The word is `counter`. It stands just before the last word of the rule, so it counts only what the rule stops. On r1, the list *passing* is for packets that r1 passes on:
>
> ```sh
> nft flush chain ip guard passing
> nft add rule ip guard passing ip saddr 10.30.4.20 oifname eth2 ct state new counter drop
> ```
>
> If you have added rules to other lists, choose **Reset network** first.

Right ways that the check takes: a rule on r2 in place of r1, *ip daddr* with the network of the depot, *reject*, two rules (one that accepts answers, and one that drops), and a rule of its own that
only counts, above the one that drops.

---

## Step 5: No orders at the till

When the step begins, r2 gets a table *nat* with one rule: `oifname eth1 masquerade`. The till starts to ping stock every few seconds.

> Since this morning the till does not get the orders from stock. The list of parts still comes. Try both on the till.
>
> Nobody has touched stock. Its rules are still what the owner wants: the till gets the orders, and nobody else. So change nothing on stock.
>
> Find out why stock does not give the orders to the till, and mend it at the place where it goes wrong. To help you, the till pings stock every few seconds by itself.
>
> **Done when:** the till gets the orders again, stock is as it was, and everything from steps 1 to 4 still works.

Closed hints:

> **Hint 1.** How does stock know that it is the till that asks? Read its rules.
>
> **Hint 2.** What does stock see of the till? Lesson 9.2 shows how to look at packets that come in.
>
> **Hint 3.** You see an address where you did not expect it. Which host has this address?
>
> **Outline**
>
> 1. On stock, read the rules. What do they look at?
> 2. On stock, watch the pings of the till, and compare what you see with the address of the till.
> 3. Find the host that the address belongs to, and look for the reason there.
> 4. Take away only what is wrong.
> 5. Get the orders on the till.

Tabs: till, tablet, r1, r2, desk, stock. The checks are those of step 4, but a rule that counts others does no harm here:
it is a good way to look for the fault.

| Result | Hint |
|---|---|
| Something that was right has changed, also the rules on stock | Says what it is, and to put it back or to reset. |
| The offices do not share the line to the internet any more | r1 was right. |
| The tablet is not stopped, or not counted, or its page does not come | The rule from step 4 is gone or has changed. |
| `r2-translates-nothing` fails, and the till gets the orders | A rule on r2 still puts another address into packets, and r2 needs no such rule. |
| `r2-translates-nothing` fails, first or second wrong Check | Watch the pings on stock. Which address stands before the `>`? |
| The same, later wrong Checks | The address is that of r2. Look at the rules there. |
| Any other result | Something else changed: reset. |

Passed:

> **Step 5 is done.** r2 had put its own address into everything that it sent into the depot. So for stock, the till looked like r2.

Answer (shown after three wrong Checks):

> On stock, the pings of the till come from 10.30.4.129, the address of r2 in the depot:
>
> ```sh
> tcpdump -n -c 2 icmp
> ```
>
> So r2 translates. r1 does that for the internet already, and between the offices nobody has to. On r2, empty the list:
>
> ```sh
> nft flush chain ip nat postrouting
> ```

Why this is not lesson 9.2 again: there the address that the server sees is right, and its list is wrong. Here it is the other way round. A learner who opens the list on stock for
r2's address gets the orders for the till, and for the whole shop. Check refuses that.

---

## Decisions

1. **One plan is right.** Two networks could lie in many places, but the later steps name addresses, and a reload has to build the same network. So the page gives rules that leave one plan: the line right after the shop, the smallest sizes, and
   a depot that fits at one place only.
2. **The later steps show addresses.** Every step can be read at any time, as in Part 1. Steps 2 to 5 need the addresses of the hosts. They show no prefix, and the sizes are what step 1 asks for.
3. **The manual question is in step 4, not in the last step.** The word belongs to the rule for the tablet. The last step needs a network that is finished, so that its fault can be anywhere.
4. **The count is tried, not read.** The word can stand in several places that work. So the check lets the tablet try, and then everybody else, and looks at the numbers.
5. **The host internet stands for the whole internet,** and r1 is connected to it directly. A provider's router would be one more host to build, and no step needs it.
6. **Forwarding is on.** Chapter 5's task has a router that does not forward. Here it would be the same find again.
7. **One service is not in the text:** desk has a page at port 9100. Only a check asks for it, to see that the tablet is stopped at every port.
8. **The rules that translate are read, not tried.** What stock and the till see of each other would need a program that watches on both. So one rare right way is refused: a rule that accepts what goes to the firm, above
   a *masquerade* that names no interface.
9. **IPv6 is off,** and the introduction says chapters 1 to 10. Chapter 11's task gives two offices IPv6.

## Manuals panel for this project

| Page | Note |
|---|---|
| `ip-address` | Adds and takes away addresses. |
| `ip-route` | Shows, adds and takes away routes. |
| `tcpdump` | Shows the packets that a host sends and gets. |
| `nft` | How a rule is written, and what can stand in it. The word that step 4 asks for is further down in this page. |

## What I verified

In the site's own machine, with `spike/v86/bench/branch-offices-steps.mjs`. Each result below is that of all checks of the step together.

- **The start of each step** fails its Check, also when the learner goes on from the step before with another right way. A rebuild of step 5 from nothing gives the same start.
- **Step 1:** the answer passes. Refused: the line with `/25`, r2 the other way round, stock with the last address of all, and two addresses at once.
- **Step 2:** the answer passes, and so do the old route sent to r2 with a second `/26` beside it, and routes for the shop only in the depot. Refused: the old route left, a route for stock alone, a route for the till alone, and address translation
  between the offices. With the old route, the till's ping to stock prints *From 10.30.4.1 icmp_seq=1 Destination Host Unreachable*.
- **Step 3:** six right rules pass beside the one for the shop: for everything that leaves through `eth1`, for the depot's network, for the whole firm with *oif*, *snat to* r1's address, and two that name the destination. The first of them passes alone too. Refused: rules that also translate between the offices, a rule for desk alone,
  a rule for the depot's address without its prefix, the shop forgotten, translation on r2, and a route on the host internet.
- **Step 4:** six right ways pass, five on r1 and one on r2. Refused: a rule in the list *incoming*, one that stops everything from the tablet, one that stops its answers, one for pings only, one for the whole shop, one on stock, a rule that does not count, one that counts too early, and two rules of
  which only one counts. nft refuses *drop counter* with an error.
- **Step 5:** an empty list, the rule taken away by its handle, the table deleted, and `nft flush ruleset` on r2 pass. So does a counter that the learner added on r2 to look for the fault. Refused: stock opened for r2, an exception for the till on r2, and the rule on r2 with the other interface.
- **Something right taken away** is refused: forwarding on r1, the rules of stock, the rule of step 3 in steps 4 and 5.
- **`tests/branch-offices-browser.cjs`:** all five steps at 390 px light and 1200 px dark, with the hints of the wrong answers that it tries, beside four other emulators, and again with the browser's processor at a third of its speed. Looked at: the screenshots of both widths.

Not tried: a real phone, and Firefox or Safari.
