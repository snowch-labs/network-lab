# One address, three servers

The last project of the final part, "Rebuild real systems": five steps on one network. It builds by hand what MetalLB does for
Kubernetes, first in its layer 2 mode and then in its BGP mode. The network is the scenario `scenarios/three-servers`, in the
shared format. Every command and output below was run in a real guest: see "What I verified".

**Relies on:** chapters 2, 6, 18, 21, 27 and 29, and with them on addresses and interfaces (1), `sysctl` (5.4), one address for many people (9), `curl` and layers (16), and BIRD and its files (17).

## Summary

| Step | What the learner does | Ideas from | What is in the way |
|---|---|---|---|
| 1. One server gets the address | Gives web1 the address that the visitors ask for | 1.3, 2.3, 2.5 | No host has it |
| 2. Another server takes over | Gives the address to web2, sees that this is not enough, and announces it | 2.3, 21.4, and the page | web1 has no power, and the router keeps web1's hardware address |
| 3. All three at once | Lets every server announce the address with BGP, and lets the router use all three ways | 18, 27.2, 29.1 | The address is on one server, BIRD runs on none, and the router uses one way only |
| 4. One stops: compare | Turns one server off, looks at who gets a page, and answers a question about the two ways | 21.2, 27.3 | Nothing is broken. The learner breaks it |
| 5. A whole company behind one address | Makes the router choose by the ports too | 16.2, 27.2, and the manual | The router looks only at the two addresses |

How to read this document: quoted text (`>`) is what the learner reads. In the tables and the "Done when" lines a command stands
inside the sentence to save space; on the page, a command with arguments gets a block of its own. Hints are tried from
the top, and the first one that fits is shown.

The introduction:

> A web service has one address, and three servers that can answer for it. When a server stops, the visitors should not notice much.
> In this project you build this twice. First, the address moves from server to server with ARP. Then all three servers have it at the same time, with BGP.
>
> MetalLB is a program that does the same for Kubernetes, a system that runs programs on many machines. It has these two ways too, and calls them *layer 2 mode* and *BGP mode*. You need no Kubernetes here, and you do each part by hand.
>
> There are five steps, all on the same network, and the page checks each one. One step has its answer only in the manual. The project is optional.
>
> The page remembers your step. The network itself lives in this tab only. When you come back later, the page builds it again as it is at the start of your step.

---

## Step 1: One server gets the address

```text
visitors ───────── router ─────┬── web1  10.9.1.11
10.9.9.11 to    10.9.1.1       ├── web2  10.9.1.12
10.9.9.22                      └── web3  10.9.1.13
```

Picture: yes. The learner needs the address of each server. The address of the service stands in the text, because no host has it yet.

> The service has the address 10.9.1.100. It is in the network of the three servers, but no host has it yet. Each of the three hosts runs a web server. Its page
> says which host sent it.
>
> The host visitors stands for twelve computers. This file asks for the page once for each of them, as in lesson 29.1. A visitor waits one second at most, so twelve that get nothing take about twelve seconds:
>
> ```sh
> curl -K /etc/visitors
> ```
>
> Let web1 answer for 10.9.1.100, beside its own address. The router finds it as it finds every host in this network: it asks with ARP. So change nothing on the router.
>
> **Done when:** all twelve visitors get the page of web1, and no other host has the address.

Tabs: visitors, router, web1, web2, web3. Chip: `curl -K /etc/visitors`.

Closed hints:

> **Hint 1.** A host answers every ARP question for an address that it has (lesson 2.5). An interface can have more than one address.
>
> **Hint 2.** Lesson 1.3 has the command that gives a host an address. The network of the servers is 10.9.1.0/24.
>
> **Outline**
>
> 1. Let the visitors ask, and see that nobody answers.
> 2. Give web1 the address on `eth0`, beside the one that it has.
> 3. Let the visitors ask again.

| Check | Must |
|---|---|
| `webN-has-its-own`, `webN-page-runs` for each server, `router-has-it-not`, `visitors-have-it-not`, `nobody-typed-on-the-router` | pass (they were right). Below, this is "what was right" |
| `web1-has-the-address`, `web2-has-it-not`, `web3-has-it-not`, `web1-has-no-network-on-lo`, `web1-sends-every-page` | pass |
| `router-asks-again` | not needed to pass. It runs first: the router forgets the hardware address for 10.9.1.100, because the address may have been on another server before |
| `web1-eth0-on` | not needed to pass; they only choose a hint |

Hints after a wrong Check. "What was right" comes first in every step:

| Result | Hint |
|---|---|
| `router-has-it-not` or `visitors-have-it-not` fails | The address 10.9.1.100 is on the router now (or: on visitors). It belongs to a server. Take it away there, and look at the name before the line where you type. |
| `nobody-typed-on-the-router` fails | On the router, somebody typed a route or a hardware address. The router has to find the server by itself. Choose **Reset network**. |
| `webN-has-its-own` fails for a server | webN does not have its own address any more. It needs that one too: the address of the service comes beside it. Choose **Reset network**. |
| `webN-page-runs` fails for a server | The web server on webN does not run any more. It was right. Choose **Reset network**. |
| `web2-has-it-not` or `web3-has-it-not` fails | web2 (or: web3) has the address of the service. In this step only web1 may have it. Take it away there. |
| `web1-has-the-address` fails | web1 does not have 10.9.1.100 yet. So nobody answers when the router asks for it. |
| `web1-eth0-on` fails | web1 has the address, but its `eth0` is off. Turn it on. If the visitors still get nothing then, choose **Reset network**. |
| `web1-has-no-network-on-lo` fails | web1 has an address on `lo` with a whole network behind it. So it takes every address of this network for its own, also those of the other hosts. Take it away there. |
| Any other result | web1 has the address now. But not every visitor gets its page. Count to ten, and choose **Check** again. If that does not help, choose **Reset network**. |

Passed: "**Step 1 is done.** MetalLB does this in its layer 2 mode: one machine answers ARP for the address of the service, and gets all the visitors."

Answer:

> On web1:
>
> ```sh
> ip addr add 10.9.1.100/24 dev eth0
> ```

---

## Step 2: Another server takes over

When the step begins, web1's `eth0` goes off. The router keeps web1's hardware address for 10.9.1.100 for an hour or more, and writes down
each ARP message about this address.

Picture: that of step 1, with web1 crossed out, "no power", and 10.9.1.100 beside it.

> web1 has lost its power, and nobody can repair it today. Let the visitors ask once, and remember how many of them get a page. You need this in step 4.
>
> Now let web2 take the address over. The address alone is not enough here. The router still knows web1's hardware address, and this router keeps
> what it has learned for an hour or more. So web2 has to tell it.
>
> A host can send an ARP message that nobody asked for. It says: this address is at my hardware address now. It is called a *gratuitous* ARP. A host that has an entry for this address changes it. Almost every system does this. The course has not shown the command, so here it is:
>
> ```text
> arping -U -c COUNT -I INTERFACE ADDRESS
> ```
>
> `-U` means unsolicited: nobody asked for it. `-c` says how many messages to send, and `-I` on which interface. ADDRESS is the one that has moved. No answer comes back, so
> *Received 0 response(s)* is right.
>
> **Done when:** all twelve visitors get the page of web2, and web2 itself has told the router. Change nothing on the router.

Tabs: visitors, router, web2, web3. Chips: `curl -K /etc/visitors`, `ip neigh show dev eth0`.

Closed hints:

> **Hint 1.** web2 needs the address before it can announce it. Without it, arping says *Cannot assign requested address*.
>
> **Hint 2.** On the router, this shows which hardware addresses it has on the side of the servers (lesson 2.3):
>
> ```sh
> ip neigh show dev eth0
> ```
>
> On web2, *ip link* shows web2's. Compare the two before and after the announcement.
>
> **Outline**
>
> 1. Let the visitors ask, and count the pages.
> 2. Give web2 the address of the service.
> 3. Look at the entry for this address on the router. Whose hardware address is it?
> 4. Announce the address from web2.
> 5. Look at the entry again, and let the visitors ask.

| Check | Must |
|---|---|
| What was right, without web1 | pass |
| `web2-has-the-address`, `web3-has-it-not`, `web2-has-no-network-on-lo`, `web2-sends-every-page` | pass |
| `router-heard-it` | pass: the router heard an announcement, or never had to ask everybody. It fails when somebody took the entry away on the router |
| `web2-eth0-on`, `router-knows-web2` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| Something that was right fails | As in step 1. |
| `web3-has-it-not` fails | web3 has the address of the service. In this step only web2 may have it. Take it away there. |
| `web2-has-the-address` fails | web2 does not have 10.9.1.100 yet. Give it the address first, and announce it then. |
| `web2-eth0-on` fails, or `web2-has-no-network-on-lo` fails | As in step 1, for web2. |
| `web2-sends-every-page` passes, `router-heard-it` fails | The visitors get the page of web2. But the router did not learn it from web2: it lost its old entry, and had to ask. With a real service there are often routers that you cannot change. Announce the address from web2 now. |
| `router-knows-web2` passes | The router has web2's hardware address for 10.9.1.100 now, but a visitor still gets no page. Count to ten, and choose **Check** again. If that does not help, choose **Reset network**. |
| `web2-sends-every-page` fails, first or second wrong Check | web2 has the address, and the visitors do not get its page. Which hardware address does the router have for 10.9.1.100? Compare it with web2's. |
| `web2-sends-every-page` fails, later wrong Checks | The router still has the hardware address of another server for 10.9.1.100. On web2, announce the address: the command is in the text of this step. The interface is `eth0`. |

Passed: "**Step 2 is done.** MetalLB does this by itself: when a machine stops, another one takes the address, and sends such messages. In lesson 21.4, VRRP did the same for a gateway."

Answer:

> On web2:
>
> ```sh
> ip addr add 10.9.1.100/24 dev eth0
> arping -U -c 3 -I eth0 10.9.1.100
> ```

---

## Step 3: All three at once

When the step begins, web1 is back without the address, and BIRD starts on the router.

Picture: that of step 1, with AS 65001 at the router and AS 65050 at the servers. 10.9.1.100 is not in it.

> web1 is repaired. An address that was typed is lost when a host starts again, so web1 has only its own.
>
> Now two servers have nothing to do. Let all three work: each of them announces 10.9.1.100 to the router with BGP. The files for BIRD already name the neighbours on every host. On the servers, BIRD does not run yet.
> When it runs, it announces each address that it finds on `lo`, as in lesson 29.1. On the router it runs, and waits for the three servers.
>
> **Done when:** the router has a way to 10.9.1.100 through each of the three servers, and every visitor gets a page. All the ways come from BIRD.

Tabs: visitors, router, web1, web2, web3. Chips: `birdc show protocols`, `ip route`.

Closed hints:

> **Hint 1.** Each server needs two things: the address where BIRD looks for it, and BIRD itself.
>
> **Hint 2.** For a single address, the prefix is /32.
>
> **Hint 3.** All three sessions are up, and the router still has one way only? Lesson 27.2 has a file that decides this.
>
> **Outline**
>
> 1. On each server, put the address of the service on `lo`.
> 2. Start BIRD on each server.
> 3. On the router, look at the sessions, and then at the routes.
> 4. Let the router use all the ways that are equally good.

| Check | Must |
|---|---|
| What was right, and `webN-has-it-on-lo` and `webN-has-no-network-on-lo` for each server | pass |
| `router-has-three-ways` | pass. It runs first, and waits up to 12 seconds for sessions that start |
| `every-visitor-gets-a-page` | pass |
| `webN-eth0-on`, `webN-runs-bird`, `router-runs-bird`, `router-has-three-sessions`, `router-merges` | not needed to pass; they only choose a hint |

Each server's file for BIRD names its own address (`local 10.9.1.12 as 65050`). Without it, BIRD on web2 can take 10.9.1.100 for its own end of the session, when that is on `eth0` with /25, or stands there first. So web2 may keep the address on `eth0` too. The router does not ask for it with ARP any more, because the way with /32 wins.

Hints after a wrong Check:

| Result | Hint |
|---|---|
| Something that was right fails | As in step 1. |
| `webN-has-no-network-on-lo` fails for a server | webN has an address on `lo` with a whole network behind it. So it takes every address of this network for its own, also the router's. Take it away there. The address of the service needs /32 on `lo`. |
| `webN-has-it-on-lo` fails for a server | webN does not have 10.9.1.100/32 on `lo` yet. BIRD looks for the address only there. |
| `webN-eth0-on` fails for a server | The `eth0` of webN is off. It was on. Choose **Reset network**. |
| `webN-runs-bird` fails for a server | BIRD does not run on webN yet. Start it there: `bird`. |
| `router-runs-bird` fails | BIRD does not run on the router any more. Start it there: `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| `router-has-three-sessions` fails | Each server has the address, and BIRD runs on it. But the router has not heard from all three yet. Count to ten, and choose **Check** again. If that does not help, choose **Reset network**. |
| `router-merges` fails, first or second wrong Check | The router knows a way through each of the three servers, but it uses only one of them. BIRD does that when nobody tells it otherwise. |
| `router-merges` fails, later wrong Checks | At the start, the file `/etc/bird/ways.conf` on the router said *off*. The word has to be *on*, in small letters. |
| `router-has-three-ways` fails | The file on the router is right now. But BIRD reads a file only when you tell it to. On the router: `birdc configure`. If you have done that, count to ten, and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result | The router has all three ways, but a visitor gets no page. Count to ten, and choose **Check** again. If that does not help, choose **Reset network**. |

Passed: "**Step 3 is done.** This is MetalLB's BGP mode. The router does not ask for 10.9.1.100 with ARP any more: its new route is for this one address, and the longest prefix wins (lesson 6.1)."

Answer:

> On each of the three servers:
>
> ```sh
> ip addr add 10.9.1.100/32 dev lo
> bird
> ```
>
> On the router:
>
> ```sh
> sed -i s/off/on/ /etc/bird/ways.conf
> birdc configure
> ```

---

## Step 4: One stops: compare

When the step begins, nothing changes that the learner sees.

Picture: that of step 3, with 10.9.1.100 at each server.

> Now one server stops without a word, as web1 did in step 2. The router notices it only when it has heard nothing for 30 seconds. That is the hold time of lesson 21.2.
>
> 1. Let the visitors ask, and choose a server that is in the list.
> 2. On this server, turn `eth0` off.
> 3. Let the visitors ask again at once. How many get no page?
> 4. Count to thirty, and let them ask once more.
>
> The last message from this server can be some seconds old, so the router may notice a little sooner. If everybody got a page in part 3, turn `eth0` on again, count to forty, and try again.
>
> Leave this server off, and choose **Check**. Then compare this with step 2, in the question.
>
> **Done when:** one server is off, the router uses the two others, and the question is answered.

This step has both parts of a project's step: a Check, and a question under it. The learner can do them in any order.

**The question: One server stops without a word. Before anybody or anything reacts, which visitors get no page?**

| Choice | Shown as | Reply |
|---|---|---|
| A | All of them, in step 2 and also in this step | **Not this one.** In step 2, all the visitors went to one server. Here the router shares them out between three, and two of these still work. |
| B (right) | All of them in step 2, and only some of them in this step | **Right.** With ARP, one server has all the visitors. With BGP, only those of the server that stopped get nothing. |
| C | Only some of them, in step 2 and also in this step | **Not this one.** That is right for this step. But in step 2 only one server had the address. How many visitors went to it? |
| D | None of them, because another server answers | **Not this one.** Somebody has to notice first. Until then, the router still sends packets to the server that is off. Let the visitors ask again, right after you turn it off. |

Answer, after three wrong tries:

> All of them in step 2, and only some of them in this step. In step 2, one server had all the visitors. Here each of the three has a part of them.

Tabs: visitors, router, web1, web2, web3. Chips: `curl -K /etc/visitors`, `ip route`.

Closed hints:

> **Hint 1.** Lesson 2.2 has the command that turns an interface off.
>
> **Hint 2.** A visitor whose server has stopped gets a line with *Failed to connect* in place of a page. Compare the number of these lines with the number of visitors.
>
> **Outline**
>
> 1. Do the four parts above, and write the numbers down.
> 2. In step 2, how many servers had the address? And how many visitors went to this server?
> 3. Here, which visitors went to the server that you turned off?
> 4. Leave this server off, choose **Check**, and answer the question.

| Check | Must |
|---|---|
| What was right, and `webN-has-it-on-lo` and `webN-has-no-network-on-lo` for each server | pass |
| `router-has-two-ways` | pass. It runs first. When exactly one server does not reply, it waits until the router has taken it out, up to 45 seconds |
| `webN-eth0-on` | exactly one of the three has to fail |
| `every-visitor-gets-a-page` | pass |
| `webN-runs-bird`, `router-runs-bird`, `router-merges` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| Something that was right fails, or `webN-has-it-on-lo` fails | As in step 1, or: webN does not have just 10.9.1.100/32 on `lo` any more. It was right. Choose **Reset network**. |
| `webN-runs-bird` fails for a server | BIRD does not run on webN any more. A server that ends BIRD says goodbye to the router, so no visitor is lost. That is right for a repair that is planned. Here the server has to stop without a word: start BIRD again, and turn `eth0` off. |
| `router-runs-bird` or `router-merges` fails | BIRD on the router does not run, or uses one way only. It was right. Choose **Reset network**. |
| All three `eth0` are on | All three servers are on. Turn `eth0` of one of them off, look at what the visitors get, and leave it off. |
| More than one `eth0` is off | More than one server is off. Turn `eth0` on again on all but one. |
| `router-has-two-ways` or `every-visitor-gets-a-page` fails | One server is off, but the router does not use exactly the two others yet. Count to forty, and choose **Check** again. If that does not help, choose **Reset network**. |

Passed:

> **Step 4 is done.** With ARP, all the visitors wait until another server takes over. With BGP, only those of one server wait, until the router notices.
>
> BGP has a price too. When the list of ways gets shorter, the router chooses again, also for visitors whose server is healthy. Some of them get another server, and it knows nothing of their open connections. So these break. MetalLB's own documentation warns of this.

Answer:

> On one server, such as web3:
>
> ```sh
> ip link set eth0 down
> ```

---

## Step 5: A whole company behind one address

When the step begins, the server that was off is back, and the router has three ways again.

Picture: that of step 4, with the company, 10.9.9.50, beside the visitors.

> All three servers work again. Now a big company uses the service. Its people share one address, 10.9.9.50, as in chapter 9. This file asks for sixteen pages, each with a new connection:
>
> ```sh
> curl -K /etc/company
> ```
>
> All sixteen come from the same server, while the two others wait. The router chooses the server by the two addresses in the packet (lesson 27.2), and these are the same for the whole company. But each connection has a port of its own.
>
> Make the router look at the ports too. This is a setting of its kernel. The course has not named it. The manual page about these settings has it. The page is very long, so search for the word `multipath`:
>
> ```sh
> man ip-sysctl
> ```
>
> **Done when:** the company gets pages from more than one server, and everything else is as it was.

Tabs: visitors, router, web1, web2, web3. Chips: `curl -K /etc/company`, `man ip-sysctl`.

Closed hints:

> **Hint 1.** On this page, the settings that begin with `net.ipv4` stand without these words. Lesson 5.4 shows how to change such a setting.
>
> **Hint 2.** Ports belong to layer 4 (lesson 16.2).
>
> **Outline**
>
> 1. Let the company ask, and see which server it gets.
> 2. In the manual page, find the setting that says how the router picks one of several ways. Read what its values mean.
> 3. Change it on the router.
> 4. Let the company ask again.

| Check | Must |
|---|---|
| Those of step 3 | pass |
| `company-gets-two-servers` | pass: 24 new connections from 10.9.9.50 get to more than one server. With three servers, all 24 get to the same one by luck once in 94 billion times |
| `router-setting-changed`, and the hint checks of step 3 | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| Something that was right fails, or `webN-has-it-on-lo` fails | As in step 4. |
| `webN-eth0-on` fails for a server | The `eth0` of webN is off. Turn it on. |
| `webN-runs-bird` fails for a server, or `router-runs-bird` fails | BIRD does not run on webN (or: on the router). Start it there: type `bird`. If that prints *syntax error*, choose **Reset network**. |
| `router-has-three-ways` or `every-visitor-gets-a-page` fails | The router does not have a way through all three servers any more, or a visitor gets no page. Count to ten, and choose **Check** again. If that does not help, choose **Reset network**. |
| `router-setting-changed` passes | You found the setting, and it is not 0 any more. But the router still sends the whole company to one server. In which layer are the ports? Look at the list of values again. |
| Any other result, first or second wrong Check | The router still chooses by the addresses only. The setting has *multipath* and *policy* in its name. Change it on the router, because the router chooses. |
| Any other result, later wrong Checks | The setting is `net.ipv4.fib_multipath_hash_policy`. On the router it is 0 now, which stands for layer 3. |

Passed: "**Step 5 is done.** Now the router chooses a server for each connection, and not for each address. All the packets of one connection still go to the same server."

Answer:

> On the router:
>
> ```sh
> sysctl -w net.ipv4.fib_multipath_hash_policy=1
> ```

Done: "Project done. You moved one address from server to server with ARP, gave it to three servers with BGP, and saw what each way costs when a server stops."

---

## Decisions

1. **One address from beginning to end.** 10.9.1.100 is in the network of the servers, because ARP can only move an address inside one network. With BGP the same address gets a
   route of its own, with /32, which is longer than the /24 of the network. So nothing about the service changes for the visitors, and step 3 can say why ARP is out of the game.
   A real MetalLB often has other addresses for BGP.
2. **The router keeps an ARP entry for an hour or more** in step 2, and the page says so. With Linux' usual times, a router that sends to a dead server asks again after about half a minute. Then a learner who only waits
   would pass, and the announcement would look useless.
3. **The router has to hear it from the server.** Taking the entry away on the router gives the visitors their page too. The step refuses it, because with a real service the router is often not yours. For this
   the router writes down the ARP messages about the address.
4. **The page gives `arping`,** and neither the interface nor the address. No lesson has it, and the guest has no manual page for it.
5. **`merge paths` is not on the page.** 27.2 teaches it, and hint 3 names the lesson. The learner has to see that one way is missing, and remember why.
6. **The comparison is a choice.** Which server a visitor gets changes with every new machine, so the page asks for no number of its own. "All" and "only some" are true on every machine, because
   the learner stops a server that is in the list.
7. **The learner turns `eth0` off,** and does not end BIRD. When BIRD ends, it tells the router, and nobody loses a page. A hint says so. The hold time is 30 seconds and not 9 as in chapter 29, so that there is time to change
   the tab and ask, also on a phone.
8. **MetalLB's own words** are from its documentation, the pages about layer 2 mode and BGP mode, read on 2026-12-29: that one machine gets all the traffic, that it sends gratuitous ARP when another takes over, and that a change of the
   list breaks open connections.
9. **The question about the setting** is step 5 itself. The outcome counts and not the value: 3 with fields that include the ports is right too.

## The parts of the scenario

`up.sh` builds the five hosts. No host has the address of the service, and BIRD runs nowhere. As in the project of Part 1, `begin-N` is what changes when step N begins, and `done-N` is what
the learner does in it. Step 4 has no `begin-4`, because nothing changes. Turning `eth0` off takes a host's default route away, so each server puts it back by itself, and the learner can do the experiment more than once.

- **`begin-2`** ends BIRD on the router, in case the learner started it already. It turns web1's `eth0` off. Before that, the router asks for the address and keeps the answer. After it, tcpdump on the router writes each ARP message about the address into `/run/heard`.
- **`begin-3`** takes the address from web1, ends its BIRD if it runs, turns its `eth0` on, and starts BIRD on the router.
- **`begin-5`** sets the router's setting to 0, in case the learner changed it before, turns every server on, starts all sessions anew, and waits until the router has three ways.

## Manuals panel for this project

| Page | Note |
|---|---|
| `ip-sysctl` | The settings of the kernel for the network. Step 5 asks you to find one of them. |
| `sysctl(8)` | Shows and changes a setting of the kernel. |
| `ip-address(8)` | Adds and takes away addresses. |
| `ip-neighbour(8)` | Shows which hardware address goes with an IP address. |
| `ip-link(8)` | Shows the interfaces, and turns them on or off. |
| `ip-route(8)` | Shows the routes of a host. |
| `bird(8)` | BIRD, and birdc, which talks to it while it runs. |
| `curl(1)` | curl -K takes its options and addresses from a file. |

The course has all these pages already.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), on the site's own machine, with this scenario. This runs every command below and compares the result:

```sh
node bench/first-network.mjs --steps ./three-servers-steps.mjs
```

- **Step 1** Nobody gets a page at the start. Refused: the address on web2 too, or on web2 only; /24 on `lo`, with which web1 answers for the whole network; a route typed on the router. Accepted: /24 or /32 on `eth0`, and /32 on `lo`. Step 2 begins right too when the learner did BGP ahead in step 1.
- **Step 2** All twelve visitors get nothing. The address on web2 alone changes nothing, also 40 seconds later. After `arping -U -c 3`, all twelve get the page of web2. Refused: the router's entry taken away by hand, without an announcement. Accepted:
  `arping -A`, and the announcement after the entry was taken away. arping without the address says *Cannot assign requested address*. When web2's `eth0` goes off and on, web2 works again.
- **Step 3** With three sessions and `merge paths off`, the router has one way. Refused: the file changed without `birdc configure`; the address on `eth0` only; /24 on `lo`. Accepted: `merge paths limit 3`; BIRD started before the address is there; web2's address left on `eth0` too, also with /25, and also when it stands there before web2's own address.
- **Step 4** After `eth0` of web2 went off, 6 of 12 visitors got no page in this run, and the others did. When the router had noticed, all twelve did. After `pkill bird` in place of it, nobody lost a page. Refused: no server off; two servers off; BIRD ended.
- **Step 5** The company gets one server with the setting at 0, and at 2 and 3. With 1 it got three servers for sixteen connections. Accepted: 3 with `fib_multipath_hash_fields` 0x0037. Refused: the setting on web1 in place of the router.
- **Both ways to begin a step** give the same addresses, routes, BIRD, settings and files on all five hosts, for steps 2 to 5, also when the learner started BIRD on web1 too early, or changed the setting of step 5 before it.
- **Memory.** With the network of step 5 up, `free` shows 19 of 95 MB available.

`tests/three-servers-browser.cjs` does all five steps in Chromium with the real hosts, at 390 px light and 1200 px dark.

**MetalLB.** Its pages about layer 2 mode and BGP mode were read in its repository on GitHub on 2026-12-29. The website metallb.io itself was not reachable.

**Not verified**

- The links to manpages.debian.org.
- Nothing was run on a real phone. No learner has tried the text.
