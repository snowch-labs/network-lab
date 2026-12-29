# Rebuild real systems: A home router from nothing

The first project of the optional part "Rebuild real systems", in five steps on one network. The page is
`site/projects/home-router`, its id is `rebuild-1-project`, and the network is the scenario `scenarios/home-router`. Its form is that
of [the small office](small-office.md), and of [writing-a-project.md](../writing-a-project.md). Every command and output below
was run in a real guest: see "What I verified".

**Relies on:** chapters 5, 8, 9 and 10, and the addresses of chapters 1 to 3. The steps name no lesson. Their closed hints do.

## Summary

| Step | What the learner does | Ideas from | What is in the way |
|---|---|---|---|
| 1. Join the house and the provider | Two addresses, a default route, forwarding | 1.1, 3.3, 5.2, 5.4 | Nothing is set up. The two sides are easy to mix up |
| 2. Give the house its addresses | Writes dnsmasq's settings from nothing. The printer always gets the same address | 8.1, 8.2, 2.2, and the manual | The setting for one host is only in `man dnsmasq` |
| 3. Answer names | The router answers for the printer, and asks the provider for all other names | 8.3, 8.4, the task of 8 | dnsmasq knows no other server |
| 4. Two hosts, one outside address | One rule for address translation | 9.1 | The answers are lost, because nobody has a route to the house |
| 5. Close the door | Drops what comes in from outside except replies, in two lists | 9.3, 10.1 to 10.4 | A rule that drops too much takes the house its addresses, names or pages |

**No step repeats a chapter's task.** The task of chapter 5 has three networks and no internet. In that of chapter 8 the learner fills gaps
in a file, and the server is no router; here the file is empty, and one host gets a fixed address. That of chapter 9 is about visitors
and a web server. In that of chapter 10 a server's own list drops everything at first, and the learner opens it. Here two lists on a router accept everything, and
the learner closes them without breaking the house. The project of Part 2 is two offices with routes between them, and has no DHCP and no names.

The introduction:

> The box that an internet provider sends you is a small computer, very often with Linux. In this project you get one that does nothing yet, and
> make a home router of it. At the end, a laptop and a printer use the internet through it, and nobody outside gets in.
>
> You need only what chapters 5, 8, 9 and 10 taught, with the addresses of Part 1, and one setting from the manual. You choose the commands yourself. There are
> five steps, all on the same network, and the page checks each one. The project is optional.
>
> The page remembers your step. The network itself lives in this tab only. When you come back later, the page builds the house again as it is at the start of
> your step.

LINES in a hint table stands for: "An older line can still be in the file too. Look at all of them: `cat /etc/dnsmasq.d/home.conf` To begin again, write the first line with one `>`, and the others with two."

How to read this document: quoted text (`>`) is what the learner reads. On the page, a command with arguments gets a block of its own. Hints are tried
from the top, and the first one that fits is shown.

---

## Step 1: Join the house and the provider

```text
laptop    printer
   └───┬─────┘       the house: 192.168.8.0/24
     eth0
    router
     eth1
       │
      isp            203.0.113.1
       │             the internet
 www.news.test       198.51.100.80
```

Picture: yes. It shows which interface is on which side. The router's own addresses do not stand in it.

> The router has two interfaces. `eth0` is for the house, and `eth1` is the line to the provider. Neither has an address yet. The provider has sent
> this letter:
>
> | | |
> |---|---|
> | Your address | 203.0.113.20/24 |
> | Our router | 203.0.113.1 |
> | Our server for names | 203.0.113.1 |
>
> In the house you choose the network yourself. Take the private one 192.168.8.0/24, and give the router the first address that a host can have in it.
>
> The house will use the internet through this router. So the router has to know the way there, and it has to pass on packets that are for others.
>
> **Done when:** the router has these two addresses and no others, it gets a reply from 198.51.100.80, a server on the internet, and it passes packets on.
>
> The laptop and the printer have no address yet. That is step 2.

Tabs: router.

Closed hints:

> **Hint 1.** Which address is the first one is in lesson 3.3. An address needs its prefix, and the right one of the two interfaces.
>
> **Hint 2.** The router knows only the two networks that it is on. For all others it needs a default route (lesson 5.2).
>
> **Hint 3.** A new Linux host drops packets that are not for itself. One setting changes that (lesson 5.4).
>
> **Outline**
>
> 1. Give `eth0` the address in the house.
> 2. Give `eth1` the address from the letter.
> 3. Send everything else to the provider's router, and ping 198.51.100.80.
> 4. Turn on what makes a host a router.

| Check | Must |
|---|---|
| `home-address`, `outside-address`, `no-other-address`, `default-route`, `forwards`, `router-reaches-web` | pass |
| `address-on-wrong-side` | not needed to pass; it only chooses a hint |

| Result | Hint |
|---|---|
| `address-on-wrong-side` passes | An address is on the wrong side. `eth0` is the house, and `eth1` is the line to the provider. |
| `home-address` fails | `eth0` does not have the router's address in the house yet. It is the first address that a host can have in 192.168.8.0/24, with this prefix. |
| `outside-address` fails | `eth1` does not have the address from the provider's letter yet, with its prefix. |
| `no-other-address` fails | Both addresses are there, and another one as well. Find it, and take it away: `ip addr` |
| `default-route` fails | The router has its two addresses. But what is for the rest of the world does not go to the provider's router yet. The letter has the address of that router. |
| `forwards` fails | The router has its addresses and its default route. But it drops packets that are for others, in place of passing them on. Lesson 5.4 has the setting. |
| Any other result | The addresses, the route and the setting are right, but the router gets no reply from the internet. Something else changed: choose **Reset network**, and do this step again. |

Passed: "**Step 1 is done.** The router stands with one foot in the house, and with the other on the internet."

Answer (shown after three wrong Checks): on the router,

```sh
ip addr add 192.168.8.1/24 dev eth0
ip addr add 203.0.113.20/24 dev eth1
ip route add default via 203.0.113.1
sysctl -w net.ipv4.ip_forward=1
```

---

## Step 2: Give the house its addresses

Picture: as in step 1, with the router's outside address and the printer's. The router's address in the house stands in it from step 3 on, because step 1 asks for it.

> Nobody wants to type an address on every phone and laptop. The router should hand them out, with *dnsmasq*, the program of chapter 8. It is there, but it has
> no settings yet. They go into a new file:
>
> ```text
> /etc/dnsmasq.d/home.conf
> ```
>
> The terminal has no editor. This command adds LINE at the end of the file, and makes the file when there is none. With one `>` in place of two, LINE takes the
> place of everything in the file, so you can begin again when a line is wrong:
>
> ```text
> echo LINE >> /etc/dnsmasq.d/home.conf
> ```
>
> - **The laptop**, and whatever else comes to the house later, gets an address from 192.168.8.100 to 192.168.8.199.
> - **The printer** gets 192.168.8.20, and always this one, so that everybody finds it there. This address comes from the router too: type nothing on the printer.
>
> The course has not shown the setting for the printer. The answer is in the manual:
>
> ```sh
> man dnsmasq
> ```
>
> The manual writes every setting as an option of the command, with two dashes in front. In the file, the setting stands without them.
>
> You need no line for the gateway and none for the server for names. Without such lines, dnsmasq names its own host for both, and in a house that is right.
>
> **Done when:** the laptop and the printer have these addresses from the router, and the printer gets the same one each time that it asks.

Tabs: router, laptop, printer.

Closed hints:

> **Hint 1.** Lesson 8.2 shows the line with a range: the first address, the last one, and the time. The same lesson says what to do after you have changed the file.
>
> **Hint 2.** How can the router know that it is the printer that asks? Each interface has a hardware address (lesson 2.2). Look for the printer's.
>
> **Hint 3.** In the manual, search for *always allocated*. The setting that these words belong to has many parts in square brackets, which can all be left out. You need two of them.
>
> **Hint 4.** Start dnsmasq (lesson 8.1). Then ask for an address on each of the two hosts. A host that has an address already gives it back first.
>
> **Outline**
>
> 1. Write the line with the range into the file.
> 2. Find the printer's hardware address.
> 3. Find the setting in the manual, and write a line with this hardware address and 192.168.8.20.
> 4. Start dnsmasq. If it runs already, stop it first.
> 5. Ask for an address on the laptop and on the printer, and look at what they got.

| Check | Must |
|---|---|
| `router-is-set-up` | pass: all of step 1 in one |
| `laptop-has-a-lease`, `printer-has-its-lease` | pass: the host has the address that its dhclient got. An address without an end is not marked *dynamic*, so the word does not count |
| `laptop-uses-the-router`, `printer-uses-the-router` | pass: the gateway and the server for names |
| `printer-always-gets-it` | pass: a small program asks in the printer's place, gives the address back, and asks again. Both times it gets 192.168.8.20. The printer itself stays as it is |
| `range-is-right` | pass: every range in the settings is the one of the text. So a second range of one address, for the printer, is not the way |
| `names-settled` | runs first, and waits until a dnsmasq that was just started answers |
| `dnsmasq-runs`, `has-a-range`, `settings-name-the-20`, `laptop-has-the-20`, `laptop-has-an-address`, `printer-has-an-address`, `printer-has-a-lease` | not needed to pass; they only choose a hint |

| Result | Hint |
|---|---|
| `router-is-set-up` fails | The router no longer has just its two addresses, its default route and forwarding from step 1. They were right. Put them back, or choose **Reset network**. |
| `has-a-range` fails | The router's settings have no range of addresses yet. The line for it is in lesson 8.2. Look at what your file has now: `cat /etc/dnsmasq.d/home.conf` |
| `range-is-right` fails | The range in the router's settings does not go from 192.168.8.100 to 192.168.8.199. The order is: the first address, a comma, the last address. LINES |
| `dnsmasq-runs` fails | dnsmasq does not run on the router. Start it there: `dnsmasq` If it prints an error, it names the line of the file where it stopped. LINES |
| `laptop-has-the-20` and `settings-name-the-20` pass | The laptop has the address of the printer. Whose hardware address is in your line? It has to be the printer's. Mend the line, and start dnsmasq again. Then, on the laptop: `dhclient -r eth0` and `dhclient -v eth0` |
| `laptop-has-a-lease` fails, `laptop-has-an-address` passes | The laptop has an address, but the router did not give it one from this range. If you typed the address, take it away. If the router gave it, dnsmasq had other settings then. Start it again: `pkill dnsmasq` and `dnsmasq` Then, on the laptop: `dhclient -r eth0` and `dhclient -v eth0` |
| `laptop-has-a-lease` fails | The settings have the right range, and the laptop has no address yet. Ask for one there: `dhclient -v eth0` If nobody answers: did you change the file while dnsmasq was running? It reads the file only when it starts. |
| `laptop-uses-the-router` fails | The laptop has its address, but not the router as its gateway and its server for names. Without a line about them, dnsmasq names itself for both. If your file has such lines, write it again without them, the first line with one `>`, and start dnsmasq again. Then, on the laptop: `dhclient -r eth0` and `dhclient -v eth0` |
| `printer-has-its-lease` fails, `printer-has-a-lease` and `settings-name-the-20` pass | The settings name 192.168.8.20 now, but the printer has another address. Perhaps it still has what it got before. Start dnsmasq again, and then, on the printer: `dhclient -r eth0` and `dhclient -v eth0` If it gets another address again, compare your line with the hardware address of the printer. |
| `printer-has-its-lease` fails, `printer-has-a-lease` passes | The laptop is ready. The printer has an address from the router too, but not 192.168.8.20. The router needs one more setting, for this one host. Look for it in the manual: `man dnsmasq` |
| `printer-has-its-lease` fails, `printer-has-an-address` passes | The laptop is ready. The printer has an address that somebody typed there. After the next start it is gone. Take it away: the printer has to get its address from the router, as the laptop does. |
| `printer-has-its-lease` fails, `settings-name-the-20` passes | The laptop is ready, and the settings name 192.168.8.20. The printer has no address yet. If dnsmasq was running while you wrote the line, start it again. Then, on the printer: `dhclient -v eth0` |
| `printer-has-its-lease` fails | The laptop is ready. For the printer, the settings have no line yet that gives it 192.168.8.20. Look for this setting in the manual: `man dnsmasq` |
| `printer-uses-the-router` fails | The printer has its address, but not the router as its gateway and its server for names. Something changed there. Ask again on the printer: `dhclient -r eth0` and `dhclient -v eth0` |
| Any other result | The printer has 192.168.8.20 now. But when it gives this address back and asks again, it does not get it. Look at the line for the printer, and start dnsmasq again. |

Passed: "**Step 2 is done.** Whatever joins the house gets an address by itself, and the printer is always at the same one."

Answer: on the printer, `ip link` shows its hardware address, 5a:10:00:00:00:20. The setting is `dhcp-host`. On the router,

```sh
echo dhcp-range=192.168.8.100,192.168.8.199,1h > /etc/dnsmasq.d/home.conf
echo dhcp-host=5a:10:00:00:00:20,192.168.8.20 >> /etc/dnsmasq.d/home.conf
pkill dnsmasq
dnsmasq
```

and then, on the laptop and on the printer,

```sh
dhclient -r eth0
dhclient -v eth0
```

If you typed an address on one of them, take it away first.

---

## Step 3: Answer names

> The laptop asks the router for names now, and the router knows none. It should answer two kinds:
>
> - *printer.home.test* is the printer. Only this router can know that.
> - For every other name, such as *www.news.test*, the router asks the provider's server for names, and passes the answer on.
>
> The first kind you know from chapter 8. For the second, dnsmasq has to know whom to ask. This line in its settings names a server for all names that it does not know itself:
>
> ```text
> server=ADDRESS
> ```
>
> **Done when:** on the laptop, *dig* shows 192.168.8.20 for *printer.home.test* and 198.51.100.80 for *www.news.test*, and both answers come from the router. The
> addresses in the house stay as they are.
>
> The laptop does not reach *www.news.test* yet. It only learns the address. That is step 4.

Tabs: router, laptop, printer.

Closed hints:

> **Hint 1.** The file in the task of chapter 8 has a line that gives a name its address.
>
> **Hint 2.** The letter of step 1 has the address of the provider's server for names.
>
> **Hint 3.** dnsmasq reads its file only when it starts (lesson 8.2). When dig shows the status *REFUSED*, the router has nobody to ask.
>
> **Outline**
>
> 1. Add a line that gives *printer.home.test* its address.
> 2. Add a line that names the provider's server.
> 3. Stop dnsmasq, and start it again.
> 4. On the laptop, ask for both names.

| Check | Must |
|---|---|
| Those of step 2 | pass |
| `names-the-printer`, `names-the-news` | pass |
| `names-all-others` | pass: the laptop asks the router for a name that is new each time, and only the provider's server knows it |
| `dnsmasq-runs`, `has-a-range`, `printer-has-two-addresses`, `settings-name-the-printer`, `settings-name-the-provider` | not needed to pass; they only choose a hint |

| Result | Hint |
|---|---|
| `router-is-set-up` or `dnsmasq-runs` fails | As in step 2. |
| `has-a-range` fails | The range of step 2 is gone from the router's settings. With one `>`, *echo* puts its line in place of the whole file. Write the lines of step 2 again, or choose **Reset network**. |
| Another check of step 2 fails | The laptop or the printer no longer gets from the router what step 2 says. The lines of step 2 were right: put them back, start dnsmasq again, and ask again on both hosts. Or choose **Reset network**. |
| `printer-has-two-addresses` passes | The router gives two addresses for *printer.home.test*, because two lines in its settings have this name. LINES Then start dnsmasq again. |
| `names-the-printer` fails, `settings-name-the-printer` passes | The settings have the printer's name now, but the router does not give it. The program can still have the old settings, because it reads them only when it starts. On the router, stop it, and start it again: `pkill dnsmasq` and `dnsmasq` |
| `names-the-printer` fails | The router does not give the address 192.168.8.20 for *printer.home.test* yet. One line in its settings gives a name its address. You have seen such a line in the task of chapter 8. |
| `names-all-others` fails, `settings-name-the-provider` passes | The settings name the provider's server now, but the router does not ask it. The program can still have the old settings, … as above. |
| `names-all-others` fails, `names-the-news` passes | The router gives the address of *www.news.test*, but not those of other names on the internet. The provider's server has them all. Let the router ask it for every name that it does not know itself. |
| `names-all-others` fails | The router knows the printer's name. But it does not get answers about names on the internet: its settings do not name the provider's server yet. The address is in the letter of step 1. |
| Any other result | The router gets answers from the provider's server. But for *www.news.test* it gives a wrong address, because its own settings have a line for this name. LINES Leave this line out, and start dnsmasq again. |

Passed: "**Step 3 is done.** The house asks only the router, for names inside and outside. The router keeps the answers for a while, so the next question is faster."

Answer: on the router,

```sh
echo host-record=printer.home.test,192.168.8.20 >> /etc/dnsmasq.d/home.conf
echo server=203.0.113.1 >> /etc/dnsmasq.d/home.conf
pkill dnsmasq
dnsmasq
```

If your file has other lines for these names, write it again without them first, with the two lines of step 2.

---

## Step 4: Two hosts, one outside address

> The laptop knows the address of *www.news.test* now, but it does not get the page:
>
> ```sh
> wget -qO - www.news.test
> ```
>
> The provider gave you one address, for the whole house. Its router does not know the network 192.168.8.0/24, and you cannot change it. Whatever you do, you do it on your own
> router. It has a table *nat* with the empty list *postrouting*.
>
> **Done when:** the laptop and the printer both get the page of *www.news.test*, and a ping from them to any host outside gets a reply. Packets that go into the house keep the address of their sender.

Tabs: router, laptop, printer.

Closed hints:

> **Hint 1.** Follow a ping from the laptop. It gets to the web server. To which address does the server reply, and who has a route to it?
>
> **Hint 2.** Lesson 9.1 has the rule, and says why it names an interface.
>
> **Outline**
>
> 1. Find out which interface leads to the provider.
> 2. Add one rule to the list *postrouting*.
> 3. Get the page on the laptop, and then on the printer.

| Check | Must |
|---|---|
| Those of step 3 | pass |
| `laptop-gets-the-news`, `printer-gets-the-news` | pass |
| `laptop-pings-out` | pass: a ping to the web server and one to the provider's router. So a rule for one port or one address is not enough |
| `only-outside-changed` | pass: no rule changes the sender of packets that go into the house |
| `dnsmasq-runs`, `has-a-range`, `rule-for-outside` | not needed to pass; they only choose a hint |

| Result | Hint |
|---|---|
| A check of step 1 or 2 fails | As in step 3. |
| A check of names fails | The router no longer answers all names, as it did after step 3. The settings of step 3 were right: put them back, and start dnsmasq again. Or choose **Reset network**. |
| `only-outside-changed` fails | A rule is not only for what leaves on the provider's side. Packets that go into the house have to keep their sender. Empty the list, and add a rule for the provider's side only: `nft flush chain ip nat postrouting` |
| Both get the page (`laptop-pings-out` fails) | The page comes, but not every host outside replies to a ping of the laptop. The rule names something more than the side on which the packets leave. Empty the list, and add a rule that fits all of them: `nft flush chain ip nat postrouting` |
| `laptop-gets-the-news` passes | The laptop gets the page, but the printer does not. A rule for one host helps only this host. The rule has to fit everything that leaves on the provider's side. |
| `rule-for-outside` passes | A rule for what leaves through `eth1` is there, but the page does not come. The rule can name something more that does not fit, or something else changed: choose **Reset network**, and add only this rule. |
| Any other result | The laptop's packets get to the web server. But they carry an address of the house, and nobody out there has a route to it. So the answers are lost. Lesson 9.1 shows what the router can do about it. |

Passed: "**Step 4 is done.** For the internet, the whole house is one address, 203.0.113.20."

Answer: on the router,

```sh
nft flush chain ip nat postrouting
nft add rule ip nat postrouting oifname eth1 masquerade
```

---

## Step 5: Close the door

When the step begins, the neighbour gets a route to the house through the router, and the router gets the table *guard* with two empty lists.

Picture: as before, with the neighbour, 203.0.113.66, on the same network as `eth1` and the provider's router.

> The house uses the internet. But who can use the house? The neighbour has the same provider. Try this on the neighbour:
>
> ```sh
> wget -qO - 203.0.113.20
> wget -qO - 192.168.8.20
> ```
>
> The first one is the page with your router's settings, and the second one is your printer. The neighbour has typed a route to 192.168.8.0/24 through your router, and your router passes
> everybody's packets on. So address translation is no firewall.
>
> Your router now has a table *guard* with two lists, *incoming* and *passing*. Both are empty, and accept everything:
>
> ```sh
> nft list ruleset
> ```
>
> Drop everything that comes in from outside, also pings, except the replies to what the house or the router itself has asked for. Messages of other routers about these packets count as
> replies.
>
> **Done when:** nobody outside gets a page, a name or a reply to a ping, neither from the router nor from the printer, and from whatever port they send. In the house everything works as before:
> addresses, names, pages, and *traceroute* from the laptop.

Tabs: router, laptop, printer, neighbour.

Closed hints:

> **Hint 1.** Some packets are for the router itself, and others it passes on. Lesson 10.1 says which list each of them meets.
>
> **Hint 2.** A reply is a packet of its own. The rule that lets it in is in lesson 10.3.
>
> **Hint 3.** nft reads a list from the top (lesson 10.2). What has to stand first: the rule that accepts, or the one that drops?
>
> **Hint 4.** If you drop too much, the house gets no addresses and no names from the router any more. A rule can name the interface through which a packet comes in (lesson 9.3). To begin again, empty a
> list: `nft flush chain ip guard incoming`
>
> **Outline**
>
> 1. Find out which interface is the outside, and which list is for which packets.
> 2. In each list, accept the replies.
> 3. In each list, drop the rest that comes in from outside.
> 4. Try the two pages again on the neighbour, and then the house: a page and a name on the laptop.

| Check | Must |
|---|---|
| Those of step 4 | pass. `printer-always-gets-it` asks for an address through the new rules, and `names-all-others` makes the router ask the provider |
| `laptop-gets-the-settings`, `router-reaches-itself` | pass: the router's page, from the laptop and at 127.0.0.1 |
| `router-reaches-web` | pass: the router itself gets replies too |
| `laptop-hears-of-errors`, `router-hears-of-errors` | pass: the message of the provider's router that traceroute needs |
| `no-rule-for-a-sender-port` | pass: no rule lets in a port of a sender outside, whatever the state |
| `outside-reaches-the-router` | pass: the neighbour gets no page, no name, by UDP and by TCP, and no reply to a ping |
| `outside-reaches-the-house` | pass: the neighbour gets nothing from the printer, neither its page nor its port for print jobs, 631, nor a reply |
| `a-port-opens-no-door` | pass: the neighbour gets nothing when it sends from port 53 or 80, and for names from an address that is new each time |
| `nor-does-the-provider` | pass: the provider's router gets no page, no name and no reply either |
| `dnsmasq-runs`, `has-a-range`, `a-rule-translates`, `lists-are-there` | not needed to pass; they only choose a hint |

| Result | Hint |
|---|---|
| `router-is-set-up` or `dnsmasq-runs` fails | As in step 2. |
| `lists-are-there` fails | The table *guard* has lost one of its two lists. To take rules away, empty the list, and leave it there. Now choose **Reset network**. |
| `has-a-range` fails | As in step 3. |
| `router-reaches-itself` fails | The router does not reach itself any more, at 127.0.0.1. A rule in *incoming* drops what comes in through `lo` too. Only what comes from outside should be dropped. To begin again with this list: `nft flush chain ip guard incoming` If the list is empty and this still fails, something else changed: choose **Reset network**. |
| `laptop-gets-the-settings`, `printer-always-gets-it` or `names-the-printer` fails | The house does not get everything from the router any more: its page, addresses and names. A rule in *incoming* also drops what comes from the house. Which interface is the outside? To begin again with this list: `nft flush chain ip guard incoming` If the list is empty and this still fails, something else changed: choose **Reset network**. |
| Another check of step 2 fails | As in step 3. |
| A check of names, or `router-reaches-web`, fails | The house reaches the router. But the router itself does not get every answer from outside, for a name that it asks for, or for a ping. Its own questions need replies too, and these meet the list *incoming*. Which rule lets replies in, and does it stand above the one that drops? |
| `only-outside-changed` fails | A rule for address translation changes packets that go into the house now. That was right after step 4: choose **Reset network**. |
| `laptop-gets-the-news`, `printer-gets-the-news` or `laptop-pings-out` fails, `a-rule-translates` passes | The router gets its own answers. But the house does not get every page and every reply to a ping: the list *passing* drops something that it needs. Which rule lets replies in, and does it stand above the one that drops? And does a rule drop what comes from the house, too? |
| `laptop-gets-the-news` or `printer-gets-the-news` fails | The rule for address translation from step 4 is gone, so the house gets no page. Put it back, or choose **Reset network**. |
| `laptop-hears-of-errors` fails | Replies come in. But the messages of other routers about the house's own packets do not, and *traceroute* on the laptop needs them. Which state do they have? The table is in lesson 10.3. |
| `router-hears-of-errors` fails | The house gets everything. But the messages of other routers about the router's own packets are dropped in *incoming*. Which state do they have? The table is in lesson 10.3. |
| Router and printer both answer, first or second wrong Check | The house works. But the neighbour still gets answers, from the router and from the printer. Packets to the router itself meet one list, and packets that it passes on meet the other one. Which is which? Look at the word after *hook*. |
| Router and printer both answer, later wrong Checks | The house works, but the neighbour still gets in. Each of the two lists needs two rules, in this order: accept the replies that come in through `eth1`, and then drop the rest that comes in through `eth1`. |
| `outside-reaches-the-router` fails | The neighbour gets nothing from the printer any more. But the router itself still answers something: a page, a name or a ping. The list for packets to the router is *incoming*. A rule for one port leaves all the others open. |
| `outside-reaches-the-house` fails | The router itself is closed. But the neighbour still gets something from the printer: a page, a reply to a ping, or its port 631 for print jobs. What the router passes on meets the list *passing*. A rule for one port leaves all the others open. |
| `nor-does-the-provider` fails | The neighbour gets nothing any more, but the provider's own router still does. A rule for an address is only about this one. Let in only replies, and drop the rest that comes in through `eth1`, from whatever address. |
| Only `no-rule-for-a-sender-port` fails | A rule in *guard* accepts packets by the port that they come from. A sender can choose this port. Take the rule away: the rule for the state is enough. |
| Any other result (`a-port-opens-no-door` fails) | Somebody outside can still get in: by sending from a port that a rule names, such as 53 or 80, or from an address that no rule names. A sender can choose both. A rule for the state lets in replies, and nothing else. So accept only by the state, and drop the rest that comes in through `eth1`. |

Passed: "**Step 5 is done.** The house gets what it asks for, and nobody outside gets in."

Answer: on the router,

```sh
nft flush chain ip guard incoming
nft flush chain ip guard passing
nft add rule ip guard incoming iifname eth1 ct state established,related accept
nft add rule ip guard incoming iifname eth1 drop
nft add rule ip guard passing iifname eth1 ct state established,related accept
nft add rule ip guard passing iifname eth1 drop
```

Done:

> **Project done.** You made a home router: it hands out addresses, answers names, shares one address, and keeps strangers out.
>
> A real box does more: Wi-Fi, updates of its own software, and IPv6. Under IPv6 the hosts at home have addresses that the whole internet can reach, so there only a firewall like yours keeps
> strangers out.
>
> OpenWrt, a free Linux for such boxes, does this work with the programs that you used: dnsmasq hands out the addresses and answers names, and nftables has the rules. *hostapd* does the Wi-Fi, and
> *odhcpd* hands out the IPv6 addresses.

---

## Decisions

1. **The lines of dnsmasq are typed in the terminal,** with `echo LINE >> FILE`. The other way was the field of chapter 26, and both were tried on the
   screen of a phone. The field is better to type in: the four lines have 145 characters there and 277 in the terminal, and the terminal's input shows 16 of them at a time. The terminal stayed all the same. It is where the learner types
   everything else, also the rules of step 5, which are longer, and what is in the file is never something else than what is on the screen. A field in a project would have to follow one file through three steps, a reload and Reset network, and `site/project.mjs` has none. That is left for issue #99.
2. **The laptop's range and the printer's address do not overlap.** So the printer cannot get 192.168.8.20 by chance.
3. **`server=` stands on the page.** No lesson shows this line, and the project has one setting from the manual, not two. The learner still decides which server it is. The labs' dnsmasq does not read
   `/etc/resolv.conf` for this (`no-resolv` in its settings), so the line of 8.3 would not work on the router.
4. **The tables are there, with empty lists,** as in chapters 9 and 10: no braces on a phone. The lists of step 5 accept everything at first. So the learner sees the open door before closing it, and has to keep the house
   working. In the task of chapter 10 it is the other way round.
5. **The neighbour, and not somebody far away.** Only somebody on the provider's network can send a packet for 192.168.8.20 to the router. This shows why address translation is no firewall. At the
   router's own address, everybody could ask.
6. **The printer's hardware address is always the same,** 5a:10:00:00:00:20, so that the answer can name it and a reload can build it. It is easy to type.
7. **The manual gives two ways,** by hardware address and by the name that the printer sends. Both pass, with or without a name and a time in the line.
8. **The router's page and port 631 of the printer** are there so that a rule for port 80 alone is not enough.
9. **Only step 5 changes something when it begins.** In the other steps nothing is broken: the learner builds.
10. **OpenWrt is named,** because the plan asks which program does this work in a real box. That many boxes run Linux is common knowledge, not a measurement.

## The parts of the scenario

`up.sh` builds the house, the provider, the web server and the neighbour, with nothing set up in the house. `done-N` is what the learner does in step N, and `begin-5` is the only change that a step begins with. After a
reload, `lab-up` builds the start of step 5 from all that comes before it:

```sh
lab-up home-router done-1 done-2 done-3 done-4 begin-5
```

A question for names from the neighbour's port 53 is remembered by the router for up to two minutes. In that time the same question gets in, also through a list that is closed since: it belongs to a conversation that the router knows. So
`a-port-opens-no-door` asks from another address each time.

## Manuals panel for this project

`dnsmasq`, `dhclient`, `dig`, `ip addr`, `ip route`, `sysctl`, `nft` and `traceroute`. The course has all these pages. The note for `dnsmasq` says that the setting is one of its options, and not which.

## What I verified

In the course's own guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), the machine of the site as it is. This runs every
command below, takes the checks and the hints from the page's own `project-steps.mjs`, and compares what the page says:

```sh
node bench/first-network.mjs --steps ./home-router-steps.mjs
```

It has 29 sections with 107 Checks, and each gave the expected answer. The answer that the page shows after three wrong Checks passes in every step.

- **Step 1** Accepted: the four commands in another order, the setting through its file, `0.0.0.0/0` in place of *default*. Refused: an address on the wrong side, `/16`, two addresses, the neighbour as the gateway, no forwarding.
- **Step 2** Accepted: the printer by its hardware address or by its name, with or without a name and a time without end; two files in place of one; lines that name the router as gateway and server; the printer asking first. Refused: an address typed on either
  host; another range; a second range for the printer alone; a wrong hardware address, also the laptop's; another gateway; the printer's line taken away after the printer got its address. Two lines for 192.168.8.20 stop dnsmasq with *duplicate dhcp-host IP address*.
- **Step 3** Accepted: `host-record`, `address=/…/` and `/etc/hosts` for the printer; `server` for all names, or for those that end in *test*. Refused: *www.news.test* typed into the settings; two addresses for the printer; the lines of step 2 lost with one `>`; the provider's server handed out to the
  laptop; the router as its own server.
- **Step 4** Accepted: `masquerade` or `snat to` for `eth1`, and a rule for the addresses of the house. Refused: a rule for `eth0`, for every interface, for one host, for one port and for one address outside.
- **Step 5** At first, the neighbour gets both pages, and a reply from the printer. Accepted: the four rules; one rule that drops what is *new*; everything but the house and the replies; `!= { established, related }`. Refused: a drop without a rule for replies, or above it; a drop for the house or for `lo`; *established* without *related*, in either
  list; one list only; single ports; single addresses; port 53 or 80 of a sender; one protocol of the provider; the table deleted.
- **The build** takes 19 seconds for the start of step 1, and 26 for that of step 5, on this computer. With all of it running, `free` shows 20 of 95 MB available.
- **The page.** `tests/home-router-browser.cjs` does all five steps at 390 px light and 1200 px dark, also with the browser's processor at a third of its speed and the test of the small office beside it.

**The manual page.** dnsmasq(8) in the course's own set says of the setting: "This allows a machine with a particular hardware address to be always allocated the same hostname, IP address and lease time."

**Not verified**

- That many boxes of providers run Linux, and which programs OpenWrt uses, are common knowledge, not measurements. The page has no link to OpenWrt.
- Nothing was run on a real phone. No learner has tried the text.
