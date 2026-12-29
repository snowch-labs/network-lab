# The project "One address, many programs"

The second project of the last part, "Rebuild real systems": a Kubernetes Service, built by hand in four steps on one network. The network is
the scenario `scenarios/many-programs`, in the shared format. Every command and output below was run in a real guest: see "What I verified".

**Relies on:** address translation and `dnat` (9.3), `nft flush chain` (9.1), `saddr` (9.2), the order of rules (10.2), what remembers a connection (10.3), ports and who listens
(12.1, 12.2), one connection for several requests (13.2), and a host as a namespace (22.1). Step 1 names chapter 22 for the word *pod*, and otherwise the steps name no lesson. Their closed hints do.

## Summary

| Step | What the learner does | Ideas from | What is in the way |
|---|---|---|---|
| 1. Send one address to a program | Writes a rule for an address that no host has | 9.3, 9.2 | The rule of 9.3 fits by interface, and would catch too much here |
| 2. Share the connections between three | Gives each number of a counter a program | New: `numgen` and `map`, shown once with other values. 9.1, 10.2 | The old rule stands above the new one |
| 3. Find the program that does not listen | Finds the program from what the clients get, and takes it out | 12.2, 9.3 | web-2 listens only at 127.0.0.1. Without it, the numbers change too |
| 4. Keep each client with the same program | Finds in the manual how to make the number from the client's address | The manual | A counter does not know who asks |

How to read this document: quoted text (`>`) is what the learner reads. In the tables and the "Done when" lines a command stands
inside the sentence to save space; on the page, a command with arguments gets a block of its own. Hints are tried from
the top, and the first one that fits is shown.

The introduction:

> Kubernetes runs programs on many machines. It starts and stops them all the time, and a new program has a new address. So how does anybody find them? Kubernetes
> gives a group of programs one address that stays. It calls this a **Service**. In this project you build one by hand, with nothing but rules of nft.
>
> You need what chapters 9, 10, 12, 13 and 22 taught, and one word from the manual. There are four steps, all on the same network, and the page
> checks each one. The project is optional.
>
> The page remembers your step. The network itself lives in this tab only. When you come back later, the page builds it again as it is
> at the start of your step.

---

## Step 1: Send one address to a program

```text
             clients   10.7.1.11
                │
             10.7.1.1
              node      10.96.0.10 ?
             10.7.2.1
     ┌──────────┼──────────┐
   web-1      web-2      web-3
 10.7.2.11  10.7.2.12  10.7.2.13
```

Picture: yes. The learner needs the address of each program, and has to see that node is between the two networks. The address of the service stands beside node with
a dashed line around it, because no host has it.

> web-1, web-2 and web-3 are web servers with the same page. Each listens at port 80 of its own address, and says on the page which one it is. In Kubernetes, each would run in a
> *pod*: a namespace with an address of its own, as in chapter 22.
>
> The clients are on another network. The router between the two is called node, as Kubernetes calls the machines that it runs on.
>
> The clients should need one address only, 10.96.0.10. No host has it, and no host should get it. Write a rule on node that sends every connection for this address
> to web-1.
>
> node has the list *prerouting* in the table *nat* already, and it is empty. In a rule, `daddr` is the destination address of a packet, as `saddr` is the address of the sender.
>
> To ask for the page, on clients:
>
> ```sh
> wget -qO - 10.96.0.10
> ```
>
> **Done when:** every connection from the clients to 10.96.0.10 gets the page of web-1, no host has this address, and each program can still be reached at its
> own address.

Tabs: node, clients, web-1, web-2, web-3. Chips: `nft list ruleset`, `wget -qO - 10.96.0.10`.

Closed hints:

> **Hint 1.** A rule can put another destination into a packet when it comes in, before the router chooses a route. Lesson 9.3 has such a rule.
>
> **Hint 2.** The rule in 9.3 fits every packet to a port that comes in through one interface. Here that is too much: the clients also want to reach web-2 and web-3 at their own
> addresses. By what can you tell the packets for the service from all others?
>
> **Outline**
>
> 1. On clients, ask for the page. wget says *Network is unreachable*, because node has no way to 10.96.0.10.
> 2. On node, look at the empty list.
> 3. Add a rule to it: for packets to the address of the service, put in web-1's address as the destination.
> 4. Ask again. Then ask web-2 at its own address.

| Check | Must |
|---|---|
| `one-client-is-answered` | pass: 40 connections of one client, and each gets a page. It runs first, and the checks below that name web-N read what it got |
| `only-web-1-is-asked` | pass |
| `web-1-answers-itself`, `web-2-answers-itself`, `web-3-answers-itself` | pass: the clients get the page of each program at its own address |
| `HOST-has-no-such-address` for each of the five hosts, `clients-have-no-rules`, `list-is-there` | pass (they were right) |
| `a-rule-sends-on`, `a-rule-names-the-service`, `more-than-one-rule` | not needed to pass; they only choose a hint |

Hints after a wrong Check. The first five rows come first in every step:

| Result | Hint |
|---|---|
| `HOST-has-no-such-address` fails | The host HOST has the address 10.96.0.10 now. The service needs no host for it. Take it away with `ip addr del`, or choose **Reset network**. |
| `clients-have-no-rules` fails | There are rules on clients now. The clients should not have to know anything about the service. Choose **Reset network**, and write your rules on node. |
| `list-is-there` fails | On node, the list *prerouting* in the table *nat* is gone. Choose **Reset network**. To start again, empty the list, and leave the table where it is. |
| `web-N-answers-itself` fails, `a-rule-sends-on` passes, `a-rule-names-the-service` fails | The clients do not reach web-N at its own address any more. A rule on node catches more than the packets for 10.96.0.10. Empty the list, and write a rule that names this address. |
| `web-N-answers-itself` fails | The clients do not reach web-N at its own address any more. They did when this step began. Look at your rules on node for one that catches too much. If you changed something on web-N, choose **Reset network**. |
| `a-rule-sends-on` fails | No rule on node sends the packets for 10.96.0.10 to a program yet. The list is *prerouting*, in the table *nat*. |
| `more-than-one-rule` passes | There is more than one rule in the list, and the first that fits decides. Empty the list, and add only the one that you need. |
| `one-client-is-answered` fails, `a-rule-names-the-service` fails | There is a rule, but it is not for 10.96.0.10. Which address does a packet from the clients have as its destination? |
| `one-client-is-answered` fails | The rule is for 10.96.0.10, but not every connection gets a page. Compare the address after *dnat to* with the one of web-1. Is there a port in the rule? The programs listen at port 80. Is there an interface? The packets of the clients come in through `eth0`. |
| `only-web-1-is-asked` fails | Every connection gets a page, but not always that of web-1. In this step, web-1 gets them all. |
| Any other result | Something else changed. Choose **Reset network**, and do this step again. |

Passed:

> **Step 1 is done.** node puts another destination into each packet for 10.96.0.10, and puts the address of the service back into the replies. A program can now get another address, and
> only the rule on node has to change.
>
> Kubernetes calls this address the *ClusterIP* of the Service. In 29.1 three servers shared an address too, but there each server had it, and announced it. Here no host has it.

Answer (shown after three wrong Checks):

> On node:
>
> ```sh
> nft add rule ip nat prerouting ip daddr 10.96.0.10 dnat to 10.7.2.11
> ```
>
> If there are other rules in the list, empty it first:
>
> ```sh
> nft flush chain ip nat prerouting
> ```

Why this is not chapter 9's task again: there the router has the address that the visitors ask for, and the rule fits by the interface. Here the address belongs to nobody, and the rule of 9.3
takes the other programs away from the clients.

---

## Step 2: Share the connections between three

Nothing changes when the step begins. The picture is that of step 1.

> web-1 has all the work, and web-2 and web-3 have none. Share the connections between the three, also those of one client.
>
> A rule can choose the destination by a number. This one shares the connections for another address between two hosts:
>
> ```text
> nft add rule ip TABLE CHAIN ip daddr 192.0.2.80 dnat to numgen inc mod 2 map { 0 : 192.0.2.1, 1 : 192.0.2.2 }
> ```
>
> | Part | What it says |
> |---|---|
> | `numgen inc` | Make a number by counting: one more for each new connection. *numgen* is short for *number generator*, and *inc* for *increment*, to count up |
> | `mod 2` | Use two numbers, 0 and 1. After the last one, begin at 0 again |
> | `map { … }` | A list that has an address for each number. Leave the spaces where they are |
>
> The line is long. Later you can copy it from the terminal, and change it.
>
> This file on clients asks nine times. Each time is a new connection:
>
> ```sh
> sh /srv/nine.sh
> ```
>
> It uses curl, which gets a page as wget does. A connection that fails gives a line that begins with *curl: (7)*.
>
> **Done when:** every connection to 10.96.0.10 gets a page, and each of the three programs gets some of the connections of one client.

Tabs: as in step 1. Chips: `nft list ruleset`, `sh /srv/nine.sh`.

Closed hints:

> **Hint 1.** Does web-1 still get everything? nft reads a list from the top, and the first rule that fits decides (lesson 10.2). Lesson 9.1 has the command that empties a list.
>
> **Hint 2.** Three programs need three numbers. Which one is the first, and which one is the last?
>
> **Outline**
>
> 1. On node, empty the list.
> 2. Add a rule for the address of the service. It counts, and its map has a line for each program.
> 3. On clients, ask nine times. Does every program get three connections?

| Check | Must |
|---|---|
| Those of step 1, without `only-web-1-is-asked` | pass |
| `web-1-gets-one-client`, `web-2-gets-one-client`, `web-3-gets-one-client` | pass: among the pages that the one client got is one of this program |
| `more-than-one-rule`, `a-rule-has-a-map`, `a-rule-uses-jhash` | not needed to pass; they only choose a hint |

Hints after a wrong Check, below the first five of step 1:

| Result | Hint |
|---|---|
| `a-rule-sends-on` fails | No rule on node sends the packets for 10.96.0.10 to a program now. Add the one that shares. |
| `more-than-one-rule` passes | There is more than one rule in the list, and the first that fits decides. Empty the list, and add only the one that you need. |
| `one-client-is-answered` fails, `a-rule-names-the-service` fails | There is a rule, but it is not for 10.96.0.10. In the example, this address is another one. |
| `one-client-is-answered` fails | Some connections get no page. Is every address in the rule that of a program? If the rule has a map, the numbers begin at 0, and *mod* says how many there are. Each number needs a line, and each line the address of a program. |
| `a-rule-uses-jhash` passes | This rule makes the number from the address of the client, so one client always gets the same program. In this step, the connections of one client are shared too. Use the counter. |
| `a-rule-has-a-map` fails | Your rule sends every connection to one program. The example shows a rule that chooses by a number. |
| `web-N-gets-one-client` fails | Every connection gets a page, but web-N gave none of them. Is web-N in the map? Does *mod* say how many programs there are? |
| Any other result | Something else changed. Choose **Reset network**, and do this step again. |

Passed:

> **Step 2 is done.** node chooses once for each new connection, and then all its packets go to the same program. So when a client sends several
> requests over one connection (13.2), one program gets them all.
>
> Kubernetes calls the three programs the *endpoints* of the Service. On each node, a program called *kube-proxy* can write rules like yours. It does not count: with nft it writes `numgen random`, which draws a number by chance.
>
> The proxy in 16.5 shared the work too. But it took each request itself, and asked a server from its own address. node only changes the address in the packets, so the page greets the client, and not node.

Answer:

> On node:
>
> ```sh
> nft flush chain ip nat prerouting
> nft add rule ip nat prerouting ip daddr 10.96.0.10 dnat to numgen inc mod 3 map { 0 : 10.7.2.11, 1 : 10.7.2.12, 2 : 10.7.2.13 }
> ```

---

## Step 3: Find the program that does not listen

When the step begins, the program of web-2 starts again, and listens only at 127.0.0.1. The rule stays as the learner wrote it. The page does not say which program it is.

Picture: that of step 2.

> A few minutes ago, some connections to 10.96.0.10 began to fail. One of the three programs does not listen for the clients any more. Its owner will mend it, so change nothing on its host.
>
> Until it is mended, no connection should go to this program. Find out which one it is, and take it out of your rule. The other two share all the connections.
>
> **Done when:** every connection to 10.96.0.10 gets a page, the two programs that work both get some, and the third gets none.

Tabs: clients, node, web-1, web-2, web-3. Chips: `sh /srv/nine.sh`, `nft list ruleset`, `ss -ltn`.

Closed hints:

> **Hint 1.** You do not need the service to reach a program. On clients, ask each program at its own address, with wget. What does *Connection refused* mean (lesson 9.3)?
>
> **Hint 2.** On the host of this program, look where it listens (lesson 12.2). Compare it with one that works:
>
> ```sh
> ss -ltn
> ```
>
> **Hint 3.** You take a program out, and some connections still fail? Then you took out the wrong one, or the counter still gives a number that has no program.
>
> **Outline**
>
> 1. On clients, ask nine times, and see how many connections fail.
> 2. Ask each program at its own address. Which one refuses?
> 3. On its host, see at which address it listens.
> 4. On node, empty the list, and add a rule with the other two. How many numbers do two programs need?

| Check | Must |
|---|---|
| Those of step 2, without `web-2-answers-itself` and `web-2-gets-one-client` | pass |
| `web-2-is-left-out` | pass: web-2 got none of the 40 connections |
| `more-than-one-rule`, `a-rule-names-web-2`, `web-2-listens-for-all` | not needed to pass; they only choose a hint |

Hints after a wrong Check, below the first five of step 1 (with web-1 and web-3 only):

| Result | Hint |
|---|---|
| `a-rule-sends-on` fails | No rule on node sends the packets for 10.96.0.10 to a program now. Add one with the two programs that work. |
| `more-than-one-rule` passes | There is more than one rule in the list, and the first that fits decides. Empty the list, and add only the one that you need. |
| `web-2-listens-for-all` passes, `a-rule-names-web-2` passes | You found the program and mended it. But its owner does not know that, and in this step it has to be left out. Take it out of your rule. |
| `a-rule-names-web-2` passes, first or second wrong Check | Your rule still sends connections to a program that does not listen for them. On clients, ask web-1, web-2 and web-3 each at its own address: |
|  | `wget -qO - 10.7.2.11` |
| `a-rule-names-web-2` passes, later wrong Checks | The program of web-2 listens only at 127.0.0.1, so nobody but web-2 itself reaches it. Write the rule without web-2. |
| `one-client-is-answered` fails, `a-rule-names-the-service` fails | There is a rule, but it is not for 10.96.0.10. |
| `one-client-is-answered` fails | Your rule does not name web-2 any more, but some connections still get no page. Two programs need two numbers, 0 and 1. Look at the number after *mod*, and at the numbers in the map. |
| `web-1-gets-one-client` or `web-3-gets-one-client` fails | Every connection gets a page, but web-N gave none of them, and it works. The two programs that work share the connections. |
| Any other result | Something else changed. Choose **Reset network**, and do this step again. |

Passed:

> **Step 3 is done.** The program of web-2 ran all the time, but it listened only at 127.0.0.1. So its host answered every client with a refusal.
>
> A rule does not notice that a program is gone. Something has to ask. Kubernetes can ask each program again and again, as the watch in 29.3 did. It calls this a *readiness probe*.
> A program that does not pass is not *ready*, and kube-proxy writes the rules without it.

Answer:

> The program of web-2 listens only at 127.0.0.1. On node:
>
> ```sh
> nft flush chain ip nat prerouting
> nft add rule ip nat prerouting ip daddr 10.96.0.10 dnat to numgen inc mod 2 map { 0 : 10.7.2.11, 1 : 10.7.2.13 }
> ```

---

## Step 4: Keep each client with the same program

When the step begins, web-2 listens for everybody again.

Picture: that of step 2.

> The owner has mended the program that you took out. Put it back, so that all three programs work again.
>
> There is something new. Each program now keeps a shopping basket for each client, in its own memory. When the next connection of a client goes to another program, the basket there is
> empty. So all connections of one client have to go to the same program. Different clients still share the three.
>
> A counter does not know who asks. But nft can also make the number from something that is in the packet. The course has not shown how. The answer is in the manual:
>
> ```sh
> man nft
> ```
>
> This file on clients lets six clients ask, two times each:
>
> ```sh
> sh /srv/clients.sh
> ```
>
> Six clients are few. It can happen that one program gets none of them, and your rule is still right. Check asks from 40 other addresses of the clients' network.
>
> **Done when:** every connection gets a page, both connections of each client get the same program, and all three programs have clients.

Tabs: node, clients, web-1, web-2, web-3. Chips: `nft list ruleset`, `sh /srv/clients.sh`, `man nft`.

Closed hints:

> **Hint 1.** The manual has a part about the counter, and the part that you need comes right after it. Search the page for `load-balancing`.
>
> **Hint 2.** The manual has two functions for this. With one of them, you name the part of the packet that it looks at.
>
> **Hint 3.** Which part of a packet is the same in all connections of one client, and another one for another client?
>
> **Outline**
>
> 1. In the manual, find how a rule makes a number from a packet.
> 2. Choose the part of the packet that says who the client is.
> 3. On node, empty the list. Add a rule with this number in place of the counter, and with all three programs.
> 4. Let the six clients ask, and compare the two lines of each.

| Check | Must |
|---|---|
| `every-client-is-answered` | pass: 40 clients open two connections each, and each gets a page. It runs first, and the four checks below read what it got |
| `each-client-keeps-its-program` | pass: no client got pages from two programs |
| `web-1-gets-a-client`, `web-2-gets-a-client`, `web-3-gets-a-client` | pass |
| `web-N-answers-itself`, `HOST-has-no-such-address`, `clients-have-no-rules`, `list-is-there` | pass, as in step 1 |
| `more-than-one-rule`, `a-rule-uses-jhash`, `a-rule-uses-symhash`, `a-rule-names-web-2` | not needed to pass; they only choose a hint |

Hints after a wrong Check, below the first five of step 1:

| Result | Hint |
|---|---|
| `a-rule-sends-on` fails | No rule on node sends the packets for 10.96.0.10 to a program now. Add the new one. |
| `more-than-one-rule` passes | There is more than one rule in the list, and the first that fits decides. Empty the list, and add only the one that you need. |
| `every-client-is-answered` fails, `a-rule-names-the-service` fails | There is a rule, but it is not for 10.96.0.10. |
| `every-client-is-answered` fails | Some clients get no page. Check asks from 40 other addresses of their network. The number after *mod* says how many numbers there are. Each one, from 0 on, needs a line in the map, with the address of a program. |
| `each-client-keeps-its-program` fails, `a-rule-uses-symhash` passes | Some clients still get two programs. *symhash* also looks at the ports, and each connection of a client comes from another port. The other function in the manual lets you name what it looks at. |
| The same, `a-rule-uses-jhash` passes | Some clients still get two programs. *jhash* looks at the part of the packet that you name after it. Which part is the same in all connections of one client? |
| The same, neither passes | Some clients still get two programs. The rule counts connections, or draws a number, and does not look at who asks. In the manual, read the part after the one about *numgen*. |
| `web-2-gets-a-client` fails, `a-rule-names-web-2` fails | Each client keeps its program now. But web-2 is not in the rule yet, and it works again. |
| `web-N-gets-a-client` fails, `a-rule-uses-jhash` passes | Each client keeps its program now, but web-N has no client. Is it in the map? Does *mod* say how many programs there are? And is the part that you named after *jhash* another one for each client? |
| `web-N-gets-a-client` fails | Each client keeps its program now, but web-N has no client. All three programs should have some. |
| Any other result | Something else changed. Choose **Reset network**, and do this step again. |

Passed:

> **Step 4 is done.** With *jhash*, the same address always gives the same number, so node needs no list of its clients. A new rule, or another number of programs, gives other numbers. Then many clients
> change their program, and find an empty basket.
>
> Kubernetes calls this *session affinity*. You have to turn it on. Then kube-proxy remembers which program a client got, until the client has opened no connection for three hours, or
> another time that you set. So a new program does not take clients away from the others.

Answer:

> The function is *jhash*, and it looks at the address of the client. On node:
>
> ```sh
> nft flush chain ip nat prerouting
> nft add rule ip nat prerouting ip daddr 10.96.0.10 dnat to jhash ip saddr mod 3 map { 0 : 10.7.2.11, 1 : 10.7.2.12, 2 : 10.7.2.13 }
> ```

Done: "**Project done.** You built what Kubernetes calls a Service: one address, several programs behind it, and a rule that you change when a program comes or goes."

---

## Decisions

1. **The client is on another network than the programs.** On the same bridge the replies would go straight back, past node, and the client would get them from an address that it did not ask.
2. **The rule names no port.** A real Service has a port, and its programs can listen at another one. Leaving it out keeps the line about 20 signs shorter, and the learner types it three times, on a phone
   perhaps. A rule with the port is right too.
3. **The form of the rule is on the page.** No lesson has `numgen` or `map`, and to find both in the manual would be a second manual step. The form has other addresses and two programs. The count of the numbers and
   their order are left to the learner, and step 3 needs them again.
4. **A counter in the text, and chance in Kubernetes.** With `numgen inc` nine connections show the turns at a glance. Check accepts both.
5. **Check asks 40 times.** `numgen random` would leave out one of three programs in 40 connections once in about 3.7 million times (3 · (2/3)^40), and `jhash` begins at another random number in each new rule. No check looks at the
   size of a share.
6. **Step 1 wants web-1, and step 2 the connections of one client.** Without the second, a rule by the address of the client would pass step 2, and step 4 would have nothing to teach.
7. **web-2 listens at 127.0.0.1, and is not stopped.** Then `pgrep` shows a program that runs, and only 12.2's question finds the fault. It is also a usual fault of programs in containers.
8. **A learner who mends web-2 is told to take it out.** When it is mended and out of the rule, the step passes: nothing is wrong then.
9. **Rules on the clients are refused.** They would work, and kube-proxy does write its rules on the machine where the client runs. But the step says node, and a client in this story knows nothing.
10. **What the page leaves out:** connections from node itself (kube-proxy has a second list for them, *output*), Services that can be reached from outside, and IPv6.

## Manuals panel for this project

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `nft` | Writes the rules, and shows them. The answer of step 4 is in this page. | `man nft` | [nft(8)](https://manpages.debian.org/bookworm/nftables/nft.8.en.html) |
| `ss` | Shows at which addresses and ports programs listen. | `man ss` | [ss(8)](https://manpages.debian.org/bookworm/iproute2/ss.8.en.html) |
| `curl` | Gets a web page, as wget does. | `man curl` | [curl(1)](https://manpages.debian.org/bookworm/curl/curl.1.en.html) |
| `ip addr` | Shows the addresses of a host. | `man ip-address` | [ip-address(8)](https://manpages.debian.org/bookworm/iproute2/ip-address.8.en.html) |

The course has all these pages already. No note names what step 3 or step 4 look for.

## In the guest

The kernel of the machine has neither `nft_numgen` nor `nft_hash`. The page puts these two modules of Debian's kernel into the running machine (`site/nft-modules/`, 6 KB), and the scenario's
service on node loads them. So no other lesson changes, and the machine stays as it is.

## What I verified

In the course's own machine (Debian 12, kernel 6.1.0-59-686, 32-bit, 128 MB, under v86 in headless Chromium), with the two modules of `site/nft-modules/` put in as the page does it. This runs
the commands of step 1 and compares the results:

```sh
node bench/first-network.mjs --steps ./many-programs-steps.mjs "1 one program" "1 other ways"
```

The other sections go in pairs too: four guests with these checks starve each other on a computer with four processors. There are 128 expectations, and each of them held.

- **Step 1** Without a rule, wget says *Network is unreachable*. Refused: a rule for everything that comes in at `eth0`, which takes web-2 and web-3 away; the interface `eth1` of 9.3; web-3 in place of web-1; an address that no host has;
  the address of the service on web-1 with a route to it, which gives the right page; the table taken away. Accepted: with the port, with the interface `eth0`, with a counter, and with 10.96.0.1 on node.
- **Step 2** Nine connections go to web-1, web-2 and web-3 in turn, three times. Refused: the new rule below the old one; `mod 4` and `mod 2` with a map of three; an empty list; `jhash ip saddr`; one rule for each program where each counts for itself. Accepted:
  `numgen random`; one rule for each program with a chance of one in three and then one in two; the new rule above the old one; `symhash`, which looks at the ports too.
- **Step 3** Of nine connections some fail with *curl: (7)*. web-2 replies to a ping, wget says *Connection refused*, and `ss -ltn` shows 127.0.0.1:80. Refused: the right rule below the old one; `mod 3` with a map of two; a gap in the numbers of the map; all to web-1; web-2 mended
  and left in the rule; web-3 stopped. Accepted: three numbers for two programs; by chance.
- **Step 4** The state that step 3 leaves fails after `begin-4`. Refused: a counter; the right rule below it; `symhash`; `jhash tcp sport`; web-2 left out; a number without a program. Accepted: `jhash ip saddr` seven times, each with another random start; with `ip daddr` beside it;
  a map with ranges of addresses; and with masquerade on node, where every program greets node.
- **The build** of step 4 from nothing, with its five faults, gives the same results of the checks as going there step by step.

`tests/many-programs-browser.cjs` does all four steps in Chromium at 390 px light and 1200 px dark, with the rules typed as the page shows them. It also passes with the browser's processor at a third of its
speed (`SLOW=3`), beside the two browsers of the small office's test.

**Kubernetes.** Read in the sources of its documentation (*Virtual IPs and Service Proxies*, *Service*, *Pod Lifecycle*) and in kube-proxy's own code for nftables (`pkg/proxy/nftables/proxier.go`), on 2026-12-29: ClusterIP and
endpoints; a program chosen at random, with `numgen random mod N map`; the readiness probe that takes a pod out; and session affinity, which is off by default and lasts 10800 seconds.

**The manual page.** Read in the course's own set, nft(8): the part on hash expressions comes right after the one on numgen, and has the word *load-balancing*.

**Not verified**

- The links to manpages.debian.org, and kubernetes.io itself: this session's network does not allow those hosts.
- Nothing was run on a real phone. No learner has tried the text.
