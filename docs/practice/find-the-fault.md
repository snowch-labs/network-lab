# The practice pages: Find the fault, and Find the fault, with programs

Two optional pages, at the end of Part 2 and at the end of Part 3. A lesson says roughly where to look, and a real problem does not. Each page has one
network, which the learner sees with its whole plan, and breaks it with one of 14 faults. It says only what does not work.

| Page | Folder | Network | Relies on |
|---|---|---|---|
| Find the fault | `site/practice/find-the-fault/`, id `practice-2` | `scenarios/practice-office` | chapters 1 to 11 |
| Find the fault, with programs | `site/practice/find-the-fault-programs/`, id `practice-3` | `scenarios/practice-programs` | chapters 1 to 16 |

The texts of a page are in its `index.html`, and those of its faults in its `practice-faults.mjs`: symptom, hints, wrong mends, and the answer. The steps file and the
browser test read that file too, so all of them are about the same words. `site/practice.mjs` runs both pages, and those of the other parts, which have a document each.

## How a practice page works

1. **What does not work.** One sentence, as somebody in the firm would say it. It names no layer, and several faults share it.
2. **The plan.** A picture, the address, way out and job of each host, the rules of the firewall, and what should work, with the commands that show it.
   Comparing with it is part of the work.
3. **The order of checking.** Link, address, route, forwarding, firewall, name, and on the second page program. Each point has its lessons and a box to tick.
4. **The hosts.** A terminal with a tab for each of the seven hosts, **Check**, **Hint**, **Reset network** and **Another fault**.

**Check** runs what people can do, and compares every host with the plan. It passes when both are right, whatever commands did it. So a detour that makes the page open and leaves
the fault there is refused, and the page says what is left. After a wrong Check the page lists what does not work, and what was right when the
fault came and is not now. For some wrong mends it has a hint of its own.

**Hint** asks the network as it is now, one layer with each press: *Link: Every interface is on.* The first layer that is not as planned takes three presses: that it is not, which host it is,
and what was wrong there when the fault came. When a wrong mend fits, the hint is about that, and when the learner's own change is what differs, it says so. Rules that are written in another way than in the plan, and do the same, are good; rules that let in too much are not.

**The answer** comes when the learner gives up, after a question, or after three wrong Checks without one. Such a fault does not count as found, and comes back later. The page says so under the answer.

**Another fault** takes the faults that the learner has not met first, then those not found, then all. When every fault was found, the page says so. There are no points and no clock.

Kept in the browser: the fault, the ticks, which faults were met and found. A reload builds the network again with the same fault, and so does Reset network, also when the fault was mended: the page then says that it is back.

## Page 1: Find the fault

```text
pc       10.7.1.10 --+                                               +-- till  10.7.3.20
printer  10.7.1.30 --+-- office -- r1 ==== line, MTU 1300 ==== r2 -- shop
ns       10.7.1.53 --+   10.7.1.1  10.7.2.1            10.7.2.2  10.7.3.1  +-- web   10.7.3.80
```

Hints of the layers:

| Layer | When it is good | When it is not |
|---|---|---|
| Link | Every interface is on. | One interface is not on. |
| Address | Every host has its address and its prefix, and the pc knows the right hardware address. | One host is not as the plan says: its address, its prefix, or a hardware address that it knows. |
| Route | Every host sends its packets the way that the plan says. | One host does not send its packets the way that the plan says. |
| Forwarding | Both routers pass packets on. | One of the two routers does not pass packets on. |
| Firewall | The rules do what the plan says. | One host has other rules than the plan. |
| Name | ns gives the right address, and the pc and the till ask ns. | Something about the names is not as the plan says. |

### The faults of page 1

| Fault | Layer | Lesson | What somebody says |
|---|---|---|---|
| `printer-off` The printer’s interface was off | link | 1.4 | The printer does not print. I send it a page from the pc, and nothing comes out. |
| `shop-off` The interface of r2 in the shop was off | link | 1.4 | Nobody can open www.bikes.test, neither on the pc nor on the till. The printer works. |
| `printer-moved` The printer had another address | address | 1.2 | The printer does not print. I send it a page from the pc, and nothing comes out. |
| `pc-prefix` The pc had the prefix /16 | address | 3.4 | On the pc, www.bikes.test does not open. On the till it opens. The printer works. |
| `pc-old-entry` The pc had a wrong hardware address for the printer | address | 2.3 | The printer does not print. I send it a page from the pc, and nothing comes out. |
| `pc-gateway` The pc’s default route led to the wrong host | route | 5.2 | On the pc, www.bikes.test does not open. On the till it opens. The printer works. |
| `no-way-back` r2 had no route back to the office | route | 5.5 | Nobody can open www.bikes.test, neither on the pc nor on the till. The printer works. |
| `old-route` r2 had an old route for web | route | 6.1 | On the pc, www.bikes.test does not open. On the till it opens. The printer works. |
| `r1-keeps` r1 did not forward | forwarding | 5.4 | Nobody can open www.bikes.test, neither on the pc nor on the till. The printer works. |
| `early-drop` A rule on r2 dropped port 80 before another one could accept it | firewall | 10.2 | On the pc, www.bikes.test does not open. On the till it opens. The printer works. |
| `no-answers` r2 dropped the answers to the shop | firewall | 10.3 | The till cannot open www.bikes.test. The pc can. |
| `web-is-deaf` web dropped the message that a packet is too big | firewall | 7.4 | On the pc, www.bikes.test opens. But the price list, www.bikes.test/prices.txt, never comes. |
| `wrong-record` ns gave a wrong address for www.bikes.test | name | 8.3 | Nobody can open www.bikes.test, neither on the pc nor on the till. The printer works. |
| `pc-asks-r1` The pc asked r1 for names | name | 8.3 | On the pc, www.bikes.test does not open. On the till it opens. The printer works. |

#### The printer’s interface was off

`printer-off`, link, lesson 1.4. Fails with it: `pc-prints`, `printer-link`. All other checks pass.

> The printer does not print. I send it a page from the pc, and nothing comes out.

- **The last hint:** On the printer, `eth0` has no `UP` in its first line. Which command turns an interface on?
- **A short way to find it:**
  1. A ping from the pc to the printer says *Destination Host Unreachable*: in its own network, nobody answers for this address.
  2. *ip link* on the printer shows `eth0` without `UP`. Somebody turned it off.
- **Its mend:** printer: `ip link set eth0 up`
- **Another one that passes:** pc: `ip neigh flush dev eth0`; printer: `ip link set dev eth0 up`; printer: `ip addr replace 10.7.1.30/24 dev eth0`
- **Refused:** pc: `ip link set eth0 down`; pc: `ip link set eth0 up`. No hint of its own: the page lists what does not work, and what the learner has changed.

#### The interface of r2 in the shop was off

`shop-off`, link, lesson 1.4. Fails with it: `pc-opens-www`, `pc-gets-the-list`, `ns-opens-www`, `till-opens-www`, `till-reaches-the-office`, `r2-link`, `r2-route`, `till-reaches-the-pc`, `pc-reaches-web`. All other checks pass.

> Nobody can open www.bikes.test, neither on the pc nor on the till. The printer works.

- **The last hint:** r2 has two interfaces. The one in the shop, `eth1`, has no `UP` in its first line.
- **A short way to find it:**
  1. The till does not even reach its own router, 10.7.3.1. The pc reaches r2 at 10.7.2.2, and nothing behind it.
  2. So the place is r2, on the side of the shop: *ip link* there shows `eth1` without `UP`.
- **Its mend:** r2: `ip link set eth1 up`
- **Another one that passes:** r2: `ip link set eth0 up`; r2: `ip link set dev eth1 up`; till: `ip neigh flush dev eth0`
- **Refused:** r2: `ip route add 10.7.3.0/24 via 10.7.2.1`. No hint of its own: the page lists what does not work, and what the learner has changed.

#### The printer had another address

`printer-moved`, address, lesson 1.2. Fails with it: `pc-prints`, `printer-address`. All other checks pass.

> The printer does not print. I send it a page from the pc, and nothing comes out.

- **The last hint:** The printer has 10.7.1.130, and the plan says 10.7.1.30. Give it the right address, and take the other one away.
- **A short way to find it:**
  1. A ping from the pc to the printer says *Destination Host Unreachable*: nobody answers for 10.7.1.30.
  2. The printer’s `eth0` is on, so look at its address: *ip addr* shows 10.7.1.130.
- **Its mend:** printer: `ip addr add 10.7.1.30/24 dev eth0`; printer: `ip addr del 10.7.1.130/24 dev eth0`
- **Another one that passes:** printer: `ip addr flush dev eth0`; printer: `ip addr add 10.7.1.30/24 dev eth0`
- **Refused:** printer: `ip addr add 10.7.1.30/24 dev eth0`. Hint: The printer answers at 10.7.1.30 again. But it still has another address beside it, or a prefix that is not `/24`.
- **Refused:** printer: `ip addr add 10.7.1.30/32 dev eth0`; printer: `ip addr del 10.7.1.130/24 dev eth0`. No hint of its own: the page lists what does not work, and what the learner has changed.

#### The pc had the prefix /16

`pc-prefix`, address, lesson 3.4. Fails with it: `pc-opens-www`, `pc-gets-the-list`, `pc-address`, `pc-route`, `till-reaches-the-pc`, `pc-reaches-web`. All other checks pass.

> On the pc, www.bikes.test does not open. On the till it opens. The printer works.

- **The last hint:** The pc has `/16`. So 10.7.3.80 looks local to it, and it does not ask the router. Add the address with the right prefix first, and take the wrong one away after that.
- **A short way to find it:**
  1. A ping from the pc to 10.7.3.80 says *Destination Host Unreachable*, and the message comes from the pc itself: it looked for web in its own network.
  2. *ip addr* on the pc shows `/16`. With it, every address that begins with 10.7 is local.
- **Its mend:** pc: `ip addr add 10.7.1.10/24 dev eth0`; pc: `ip addr del 10.7.1.10/16 dev eth0`
- **Another one that passes:** pc: `ip addr del 10.7.1.10/16 dev eth0`; pc: `ip addr add 10.7.1.10/24 dev eth0`; pc: `ip route add default via 10.7.1.1`
- **Refused:** pc: `ip addr del 10.7.1.10/16 dev eth0`; pc: `ip addr add 10.7.1.10/24 dev eth0`. Hint: The pc has the right prefix now. But it had no address for a moment, and then Linux also forgets the routes. The pc needs its default route again.
- **Refused:** pc: `ip route add 10.7.3.0/24 via 10.7.1.1`. Hint: The pc gets the page again. But its address or its prefix is still not that of the plan.

#### The pc had a wrong hardware address for the printer

`pc-old-entry`, address, lesson 2.3. Fails with it: `pc-prints`, `pc-neighbour`. All other checks pass.

> The printer does not print. I send it a page from the pc, and nothing comes out.

- **The last hint:** On the pc, *ip neigh* shows an entry for 10.7.1.30 with the word `PERMANENT`. Somebody typed it, and it is not the hardware address of the printer. Take the entry away.
- **A short way to find it:**
  1. A ping from the pc to the printer gets no reply, and no message either. From ns the same ping works, so the printer is well.
  2. *ip neigh* on the pc has an entry for 10.7.1.30 that is `PERMANENT`. The printer’s *ip link* shows another hardware address.
- **Its mend:** pc: `ip neigh del 10.7.1.30 dev eth0`
- **Another one that passes:** pc: `ip link set eth0 down`; pc: `ip link set eth0 up`; pc: `ip route add default via 10.7.1.1`
- **Refused:** printer: `ip addr add 10.7.1.31/24 dev eth0`. No hint of its own: the page lists what does not work, and what the learner has changed.

#### The pc’s default route led to the wrong host

`pc-gateway`, route, lesson 5.2. Fails with it: `pc-opens-www`, `pc-gets-the-list`, `pc-route`, `till-reaches-the-pc`, `pc-reaches-web`. All other checks pass.

> On the pc, www.bikes.test does not open. On the till it opens. The printer works.

- **The last hint:** The default route of the pc leads to 10.7.1.53. That is ns, and ns is not a router.
- **A short way to find it:**
  1. A trace from the pc to 10.7.3.80 shows no router at all, not even r1.
  2. *ip route* on the pc shows a default route via 10.7.1.53, and the plan says 10.7.1.1.
- **Its mend:** pc: `ip route replace default via 10.7.1.1`
- **Another one that passes:** pc: `ip route del default`; pc: `ip route add default via 10.7.1.1`
- **Refused:** pc: `ip route add 10.7.3.0/24 via 10.7.1.1`. Hint: The pc gets the page again. But its default route is not that of the plan: not all packets for other networks go to 10.7.1.1.
- **Refused:** ns: `sysctl -w net.ipv4.ip_forward=1`. Hint: The pc gets the page again. But its default route is not that of the plan: not all packets for other networks go to 10.7.1.1.

#### r2 had no route back to the office

`no-way-back`, route, lesson 5.5. Fails with it: `pc-opens-www`, `pc-gets-the-list`, `ns-opens-www`, `till-opens-www`, `till-reaches-the-office`, `r2-route`, `till-reaches-the-pc`, `pc-reaches-web`. All other checks pass.

> Nobody can open www.bikes.test, neither on the pc nor on the till. The printer works.

- **The last hint:** r2 has no route to 10.7.1.0/24. So it can deliver what the office sends, and not the replies.
- **A short way to find it:**
  1. r1 reaches 10.7.3.80, and the pc does not. The way there is the same, so look at the way back.
  2. A ping from the till to ns says *Destination Net Unreachable*, and the message comes from r2, 10.7.3.1.
  3. *ip route* on r2 has no line for 10.7.1.0/24.
- **Its mend:** r2: `ip route add 10.7.1.0/24 via 10.7.2.1`
- **Another one that passes:** r2: `ip route add default via 10.7.2.1`
- **Refused:** r2: `ip route add 10.7.1.10 via 10.7.2.1`. Hint: The pc gets the page again, and the till does not. r2 needs a route to the whole network of the office, 10.7.1.0/24.

#### r2 had an old route for web

`old-route`, route, lesson 6.1. Fails with it: `pc-opens-www`, `pc-gets-the-list`, `ns-opens-www`, `r2-route`, `pc-reaches-web`. All other checks pass.

> On the pc, www.bikes.test does not open. On the till it opens. The printer works.

- **The last hint:** r2 has a route of its own for 10.7.3.80, and it leads back to r1. Its prefix is longer than that of 10.7.3.0/24, so it wins.
- **A short way to find it:**
  1. The pc reaches the till, 10.7.3.20, and not web, 10.7.3.80. They are in the same network.
  2. The ping to 10.7.3.80 says *Time to live exceeded*: the packets go round in a loop.
  3. *ip route* on r2 has a line for 10.7.3.80 alone, via 10.7.2.1.
- **Its mend:** r2: `ip route del 10.7.3.80`
- **Another one that passes:** r2: `ip route replace 10.7.3.80 dev eth1`
- **Refused:** r1: `ip route add 10.7.3.80 via 10.7.2.2`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** r2: `ip route del 10.7.3.0/24`. No hint of its own: the page lists what does not work, and what the learner has changed.

#### r1 did not forward

`r1-keeps`, forwarding, lesson 5.4. Fails with it: `pc-opens-www`, `pc-gets-the-list`, `ns-opens-www`, `till-opens-www`, `till-reaches-the-office`, `r1-forwarding`, `till-reaches-the-pc`, `pc-reaches-web`. All other checks pass.

> Nobody can open www.bikes.test, neither on the pc nor on the till. The printer works.

- **The last hint:** On r1, the setting `net.ipv4.ip_forward` is 0.
- **A short way to find it:**
  1. The pc gets a reply from r1 at both of its addresses, 10.7.1.1 and 10.7.2.1, and from nothing behind it.
  2. r1 itself reaches web, so its routes are right.
  3. *sysctl net.ipv4.ip_forward* on r1 says 0.
- **Its mend:** r1: `sysctl -w net.ipv4.ip_forward=1`
- **Another one that passes:** r1: `sysctl -w net.ipv4.conf.all.forwarding=1`
- **Refused:** pc: `sysctl -w net.ipv4.ip_forward=1`. No hint of its own: the page lists what does not work, and what the learner has changed.

#### A rule on r2 dropped port 80 before another one could accept it

`early-drop`, firewall, lesson 10.2. Fails with it: `pc-opens-www`, `pc-gets-the-list`, `ns-opens-www`. All other checks pass.

> On the pc, www.bikes.test does not open. On the till it opens. The printer works.

- **The last hint:** The list of r2 has two rules for port 80. The first one that fits decides, and it drops.
- **A short way to find it:**
  1. The pc gets a reply to a ping to 10.7.3.80, so the way is good. The page ends with *Connection timed out*: somebody drops only this.
  2. *nft list ruleset* on r2 has a rule at the top that drops port 80.
- **Its mend:** r2: `nft -a list ruleset`; r2: `nft delete rule ip shield transit handle NUMBER`
- **Another one that passes:** r2: `nft insert rule ip shield transit tcp dport 80 accept`
- **Refused:** r2: `nft add rule ip shield transit tcp dport 80 accept`. Hint: You have added a rule that accepts port 80. But another rule stands above it, and the first one that fits decides.
- **Refused:** r2: `nft flush chain ip shield transit`; r2: `nft add rule ip shield transit ct state established,related accept`; r2: `nft add rule ip shield transit iifname eth1 accept`; r2: `nft add rule ip shield transit icmp type echo-request accept`. Hint: No rule of r2 accepts port 80 now, and the plan has one. Add it, or choose **Reset network**. Only the rule that drops was wrong.
- **Refused:** r2: `nft insert rule ip shield transit iifname eth0 accept`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** r2: `nft delete table ip shield`. Hint: The page does not find the list of the plan on r2, with policy drop. Without it, the firewall can let in what nobody has allowed. Choose **Reset network**.
- **Refused:** r2: `nft insert rule ip shield transit ip saddr 10.7.1.10 tcp dport 80 accept`. No hint of its own: the page lists what does not work, and what the learner has changed.

#### r2 dropped the answers to the shop

`no-answers`, firewall, lesson 10.3. Fails with it: `till-opens-www`, `till-reaches-the-office`, `r2-lets-answers-in`, `till-reaches-the-pc`. All other checks pass.

> The till cannot open www.bikes.test. The pc can.

- **The last hint:** The till asks ns, and the answer comes back through r2. Compare the list of r2 with the plan: the rule for *established,related* is missing.
- **A short way to find it:**
  1. The till gets no reply from ns, 10.7.1.53. But a ping from ns to the till works, so packets go through in both directions.
  2. So it matters who asks. That is not a route: somebody on the way lets in the questions of the office, and drops the answers to the shop.
  3. The list of r2 has no rule for answers.
- **Its mend:** r2: `nft add rule ip shield transit ct state established,related accept`
- **Another one that passes:** r2: `nft add rule ip shield transit ct state != new accept`
- **Refused:** r2: `nft add rule ip shield transit iifname eth0 accept`. Hint: The shop gets its answers again. But your rule lets in much more than answers: the pc gets the page for the staff now. Take your rule away, and let in only what belongs to a conversation that is there.
- **Refused:** r2: `nft add rule ip shield transit ip saddr 10.7.1.53 accept`. Hint: The till gets its answers from ns again. But your rule lets in everything that ns sends, not only answers: ns gets the page for the staff now. Take your rule away, and let in only what belongs to a conversation that is there.
- **Refused:** r2: `nft add rule ip shield transit udp sport 53 accept`. Hint: The till gets its names again. But r2 still has no rule for answers, and the shop asks others in the office too, and other questions. A rule should let in every answer, whoever it comes from and whatever the question was.

#### web dropped the message that a packet is too big

`web-is-deaf`, firewall, lesson 7.4. Fails with it: `pc-gets-the-list`, `web-hears-routers`. All other checks pass.

> On the pc, www.bikes.test opens. But the price list, www.bikes.test/prices.txt, never comes.

- **The last hint:** The line between the routers is narrow. When a packet of web is too big for it, r2 says so. web has a rule that drops this message.
- **A short way to find it:**
  1. The short page comes, and the long one does not. So the size matters, and the line between the routers has an MTU of 1300.
  2. A ping of 1400 bytes in one piece, from the till to 10.7.1.10, says *Frag needed*: r2 sends this message. The same ping from web says nothing, so web does not get to see it.
  3. *nft list ruleset* on web has a rule that drops *destination-unreachable*.
- **Its mend:** web: `nft delete table ip guard`
- **Another one that passes:** web: `nft flush chain ip guard incoming`
- **Refused:** web: `ip link set eth0 mtu 1300`. Hint: The pc gets the price list again. But web still has the rule that drops what routers tell it, and the plan has no rules there.

#### ns gave a wrong address for www.bikes.test

`wrong-record`, name, lesson 8.3. Fails with it: `pc-opens-www`, `pc-gets-the-list`, `till-opens-www`, `ns-knows-www`. All other checks pass.

> Nobody can open www.bikes.test, neither on the pc nor on the till. The printer works.

- **The last hint:** ns says that www.bikes.test has the address 10.7.3.8. The line is in the file `/etc/dnsmasq.d/names.conf` on ns. Change it, and then stop and start dnsmasq, because it reads the file only when it starts.
- **A short way to find it:**
  1. The page opens by its address, 10.7.3.80, and not by its name. So everything up to the name is good.
  2. *dig www.bikes.test* on the pc gives 10.7.3.8, and the plan says 10.7.3.80.
- **Its mend:** ns: `echo host-record=www.bikes.test,10.7.3.80 > /etc/dnsmasq.d/names.conf`; ns: `pkill dnsmasq`; ns: `dnsmasq`
- **Another one that passes:** ns: `sed -i s/10.7.3.8/10.7.3.80/ /etc/dnsmasq.d/names.conf`; ns: `pkill dnsmasq; sleep 1; dnsmasq`
- **Refused:** ns: `sed -i s/10.7.3.8/10.7.3.80/ /etc/dnsmasq.d/names.conf`. Hint: The file on ns has the right address now. But dnsmasq reads it only when it starts: stop it, and start it again.
- **Refused:** ns: `sed -i s/10.7.3.8/10.7.3.80/ /etc/dnsmasq.d/names.conf`; ns: `pkill dnsmasq`. Hint: dnsmasq does not run on ns now. Start it again. If it says that something in its file is wrong, mend that line first.
- **Refused:** ns: `sed -i s/10.7.3.8/10.7.3.80/ /etc/dnsmasq.d/names.conf`; ns: `sed -i s/10.7.3.8/10.7.3.80/ /etc/dnsmasq.d/names.conf`. Hint: The file on ns has neither the old address nor 10.7.3.80 for www.bikes.test. Look at it with *cat*, and write the whole line again.
- **Refused:** ns: `echo host-record=www.bikes.test,10.7.3.80 >> /etc/dnsmasq.d/names.conf`; ns: `pkill dnsmasq; sleep 1; dnsmasq`. Hint: The file on ns has two lines for www.bikes.test now, the wrong one and the right one. Only the right one may stay.
- **Refused:** pc: `echo 10.7.3.80 www.bikes.test >> /etc/hosts`; till: `echo 10.7.3.80 www.bikes.test >> /etc/hosts`. Hint: The page opens again on both. But ns still gives the wrong address, and the next host that asks will get it.

#### The pc asked r1 for names

`pc-asks-r1`, name, lesson 8.3. Fails with it: `pc-opens-www`, `pc-gets-the-list`, `pc-asks-ns`. All other checks pass.

> On the pc, www.bikes.test does not open. On the till it opens. The printer works.

- **The last hint:** The file `/etc/resolv.conf` on the pc names 10.7.1.1. That is r1, and r1 knows no names.
- **A short way to find it:**
  1. On the pc, the page opens by its address, 10.7.3.80, and not by its name. On the till the name works, so ns is well.
  2. `/etc/resolv.conf` on the pc has 10.7.1.1, and the plan says 10.7.1.53.
- **Its mend:** pc: `echo nameserver 10.7.1.53 > /etc/resolv.conf`
- **Another one that passes:** pc: `echo search bikes.test > /etc/resolv.conf`; pc: `echo nameserver 10.7.1.53 >> /etc/resolv.conf`
- **Refused:** pc: `echo 10.7.3.80 www.bikes.test >> /etc/hosts`. Hint: The pc gets the page again. But it still does not ask ns for names, so it will not find a new name.
- **Refused:** pc: `echo nameserver 10.7.3.80 > /etc/resolv.conf`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** pc: `echo nameserver 10.7.1.53 >> /etc/resolv.conf`. Hint: The pc asks ns now, but not only ns: the file names another host too. The plan has only 10.7.1.53. The sign &gt; writes the file anew.

## Page 2: Find the fault, with programs

```text
pc     10.7.1.10 --+                                             +-- till  10.7.3.20
store  10.7.1.60 --+-- office -- r1 ---- line ---- r2 -- shop
ns     10.7.1.53 --+   10.7.1.1  10.7.2.1  10.7.2.2  10.7.3.1  +-- web   10.7.3.80
```

Hints of the layers:

| Layer | When it is good | When it is not |
|---|---|---|
| Link | Every interface is on. | One interface is not on. |
| Address | Every host has its address and its prefix, and the store knows the right hardware address. | One host is not as the plan says: its address, its prefix, or a hardware address that it knows. |
| Route | Every host sends its packets the way that the plan says. | One host does not send its packets the way that the plan says. |
| Forwarding | Both routers pass packets on. | One of the two routers does not pass packets on. |
| Firewall | The rules of r1 do what the plan says. | One host has other rules than the plan. |
| Name | ns has the right address for both names, and the pc asks ns. | Something about the names is not as the plan says. |
| Program | The programs stock, door, rental, dnsmasq and nginx are there, listen where the plan says, and answer as they should. | One program is not as the plan says. |

### The faults of page 2

| Fault | Layer | Lesson | What somebody says |
|---|---|---|---|
| `office-off` The interface of r1 in the office was off | link | 1.4 | Nothing from the shop arrives at the store: no sales, and no messages of the door. And no page of our web server opens on the pc. |
| `store-old-entry` The store had a wrong hardware address for r1 | address | 2.3 | The sales of the till do not arrive at the store. The messages of the door do. The pages open on the pc. |
| `r1-lost-route` r1 had no route to the shop | route | 5.5 | The sales of the till do not arrive at the store. The messages of the door do. And no page of our web server opens on the pc. |
| `r2-keeps` r2 did not forward | forwarding | 5.4 | Nothing from the shop arrives at the store: no sales, and no messages of the door. And no page of our web server opens on the pc. |
| `sales-rule` The rule for the sales on r1 named UDP, and they come over TCP | firewall | 12.3 | The sales of the till do not arrive at the store. The messages of the door do. The pages open on the pc. |
| `web-refused` A rule on r1 refused port 80 in the place of web | firewall | 13.4 | On the pc, neither www.bikes.test nor rental.bikes.test opens. The sales arrive at the store. |
| `no-record` ns had no address for rental.bikes.test | name | 8.3 | On the pc, rental.bikes.test does not show the page of the rental. The page of the shop, www.bikes.test, opens. |
| `web-stopped` nginx did not run on web | program | 16.2 | On the pc, neither www.bikes.test nor rental.bikes.test opens. The sales arrive at the store. |
| `names-for-itself` dnsmasq on ns listened only at 127.0.0.1 | program | 12.2 | On the pc, neither www.bikes.test nor rental.bikes.test opens. The sales arrive at the store. |
| `stock-port` The program stock listened at another port | program | 13.1 | The sales of the till do not arrive at the store. The messages of the door do. The pages open on the pc. |
| `stock-hangs` The program stock did not read what arrived | program | 15.2 | The sales of the till do not arrive at the store. The messages of the door do. The pages open on the pc. |
| `rental-port` The program rental listened at another port than the one where nginx asks it | program | 16.5 | On the pc, rental.bikes.test does not show the page of the rental. The page of the shop, www.bikes.test, opens. |
| `other-site` nginx had the site of the rental under a wrong name | program | 16.1 | On the pc, rental.bikes.test does not show the page of the rental. The page of the shop, www.bikes.test, opens. |
| `test-certificate` nginx sent a certificate that nobody had signed for it | program | 16.3 | On the pc, https://www.bikes.test shows a warning in place of the page. With http in place of https, it opens. |

#### The interface of r1 in the office was off

`office-off`, link, lesson 1.4. Fails with it: `sales-arrive`, `door-arrives`, `pc-opens-www`, `pc-opens-https`, `pc-opens-rental`, `r1-link`, `till-reaches-the-store`, `till-finds-names`. All other checks pass.

> Nothing from the shop arrives at the store: no sales, and no messages of the door. And no page of our web server opens on the pc.

- **The last hint:** r1 has two interfaces. The one in the office, `eth0`, has no `UP` in its first line.
- **A short way to find it:**
  1. The pc does not even reach its own router, 10.7.1.1, and it reaches ns and the store.
  2. *ip link* on r1 shows `eth0` without `UP`.
- **Its mend:** r1: `ip link set eth0 up`
- **Another one that passes:** r1: `ip link set dev eth0 up`; r1: `ip addr replace 10.7.1.1/24 dev eth0`
- **Refused:** r1: `ip link set eth1 down`; r1: `ip link set eth1 up`; r1: `ip link set eth0 up`. No hint of its own: the page lists what does not work, and what the learner has changed.

#### The store had a wrong hardware address for r1

`store-old-entry`, address, lesson 2.3. Fails with it: `sales-arrive`, `store-neighbour`, `till-reaches-the-store`. All other checks pass.

> The sales of the till do not arrive at the store. The messages of the door do. The pages open on the pc.

- **The last hint:** On the store, *ip neigh* shows an entry for 10.7.1.1 with the word `PERMANENT`. Somebody typed it, and it is not the hardware address of r1. Take the entry away.
- **A short way to find it:**
  1. The messages of the door need no answer, and they arrive. The sales come over TCP, which needs answers.
  2. The store gets the first packet of each connection, and answers it, but it reaches nobody outside the office, not even r1.
  3. *ip neigh* on the store has an entry for 10.7.1.1 that is `PERMANENT`, and r1 has another hardware address.
- **Its mend:** store: `ip neigh del 10.7.1.1 dev eth0`
- **Another one that passes:** store: `ip link set eth0 down`; store: `ip link set eth0 up`; store: `ip route add default via 10.7.1.1`
- **Refused:** store: `ip route replace default via 10.7.1.53`. No hint of its own: the page lists what does not work, and what the learner has changed.

#### r1 had no route to the shop

`r1-lost-route`, route, lesson 5.5. Fails with it: `sales-arrive`, `pc-opens-www`, `pc-opens-https`, `pc-opens-rental`, `r1-route`, `till-reaches-the-store`, `till-finds-names`. All other checks pass.

> The sales of the till do not arrive at the store. The messages of the door do. And no page of our web server opens on the pc.

- **The last hint:** r1 has no route to 10.7.3.0/24.
- **A short way to find it:**
  1. The messages of the door need no answer, and they arrive. So the way into the office is good, and the way out is not.
  2. A ping from the pc to 10.7.3.80 says *Destination Net Unreachable*, and the message comes from r1.
  3. *ip route* on r1 has no line for 10.7.3.0/24.
- **Its mend:** r1: `ip route add 10.7.3.0/24 via 10.7.2.2`
- **Another one that passes:** r1: `ip route add default via 10.7.2.2`
- **Refused:** r1: `ip route add 10.7.3.80 via 10.7.2.2`. Hint: The pages open again, and the sales do not arrive. r1 needs a route to the whole network of the shop, 10.7.3.0/24.

#### r2 did not forward

`r2-keeps`, forwarding, lesson 5.4. Fails with it: `sales-arrive`, `door-arrives`, `pc-opens-www`, `pc-opens-https`, `pc-opens-rental`, `r2-forwarding`, `till-reaches-the-store`, `till-finds-names`. All other checks pass.

> Nothing from the shop arrives at the store: no sales, and no messages of the door. And no page of our web server opens on the pc.

- **The last hint:** On r2, the setting `net.ipv4.ip_forward` is 0.
- **A short way to find it:**
  1. The pc gets a reply from r2 at both of its addresses, 10.7.2.2 and 10.7.3.1, and from nothing behind it.
  2. *sysctl net.ipv4.ip_forward* on r2 says 0.
- **Its mend:** r2: `sysctl -w net.ipv4.ip_forward=1`
- **Another one that passes:** r2: `sysctl -w net.ipv4.conf.all.forwarding=1`
- **Refused:** r1: `sysctl -w net.ipv4.ip_forward=1`. No hint of its own: the page lists what does not work, and what the learner has changed.

#### The rule for the sales on r1 named UDP, and they come over TCP

`sales-rule`, firewall, lesson 12.3. Fails with it: `sales-arrive`. All other checks pass.

> The sales of the till do not arrive at the store. The messages of the door do. The pages open on the pc.

- **The last hint:** The list of r1 has a rule for port 6002, but it says `udp`. The sales come over TCP.
- **A short way to find it:**
  1. On the store, stock listens at port 6002, and a connection from the pc works.
  2. From the till, *nc -v* gets no answer and times out: somebody drops the packets.
  3. *nft list ruleset* on r1 has port 6002 with `udp`, and the plan says `tcp`.
- **Its mend:** r1: `nft add rule ip shield transit tcp dport 6002 accept`
- **Another one that passes:** r1: `nft insert rule ip shield transit tcp dport 6002 accept`
- **Refused:** r1: `nft add rule ip shield transit ip saddr 10.7.3.20 accept`. Hint: The sales arrive again. But your rule lets in more than the sales: the till gets the books now. Take your rule away, and let in only TCP port 6002.
- **Refused:** r1: `nft delete table ip shield`. Hint: The page does not find the list of the plan on r1, with policy drop. Without it, the firewall can let in what nobody has allowed. Choose **Reset network**.

#### A rule on r1 refused port 80 in the place of web

`web-refused`, firewall, lesson 13.4. Fails with it: `pc-opens-www`, `pc-opens-rental`. All other checks pass.

> On the pc, neither www.bikes.test nor rental.bikes.test opens. The sales arrive at the store.

- **The last hint:** The list of r1 has a rule at the top with the word `reject`. It refuses the packets before they reach web.
- **A short way to find it:**
  1. *curl -v* says *Connection refused*. That looks like a program that is not there, but nginx listens at port 80 on web, and https works.
  2. On the till, in the same network as web, the page opens. So somebody between the pc and web refuses it.
  3. *nft list ruleset* on r1 has a rule that rejects port 80.
- **Its mend:** r1: `nft -a list ruleset`; r1: `nft delete rule ip shield transit handle NUMBER`
- **Another one that passes:** r1: `nft insert rule ip shield transit tcp dport 80 accept`
- **Refused:** web: `nginx -s reload`. No hint of its own: the page lists what does not work, and what the learner has changed.

#### ns had no address for rental.bikes.test

`no-record`, name, lesson 8.3. Fails with it: `pc-opens-rental`, `ns-knows-rental`. All other checks pass.

> On the pc, rental.bikes.test does not show the page of the rental. The page of the shop, www.bikes.test, opens.

- **The last hint:** The file `/etc/dnsmasq.d/names.conf` on ns has a line for www.bikes.test, and none for rental.bikes.test. Both names have the same address. Add the line, and then stop and start dnsmasq.
- **A short way to find it:**
  1. curl says *Could not resolve host*, so it never came as far as web.
  2. *dig rental.bikes.test* says `NXDOMAIN`: ns knows no such name.
  3. The file of dnsmasq on ns has no line for it.
- **Its mend:** ns: `echo host-record=rental.bikes.test,10.7.3.80 >> /etc/dnsmasq.d/names.conf`; ns: `pkill dnsmasq`; ns: `dnsmasq`
- **Another one that passes:** ns: `echo address=/rental.bikes.test/10.7.3.80 >> /etc/dnsmasq.d/names.conf`; ns: `pkill dnsmasq; sleep 1; dnsmasq`
- **Refused:** ns: `echo host-record=rental.bikes.test,10.7.3.80 >> /etc/dnsmasq.d/names.conf`. Hint: The file on ns has the name now. But dnsmasq reads it only when it starts: stop it, and start it again.
- **Refused:** ns: `echo host-record=rental.bikes.test,10.7.3.80 >> /etc/dnsmasq.d/names.conf`; ns: `pkill dnsmasq`. Hint: dnsmasq does not run on ns now. Start it again. If it says that something in its file is wrong, mend that line first.

#### nginx did not run on web

`web-stopped`, program, lesson 16.2. Fails with it: `pc-opens-www`, `pc-opens-https`, `pc-opens-rental`, `web-gives-www`, `web-gives-rental`, `web-has-certificate`. All other checks pass.

> On the pc, neither www.bikes.test nor rental.bikes.test opens. The sales arrive at the store.

- **The last hint:** On web, no program listens at port 80 or 443. nginx is not there. Start it.
- **A short way to find it:**
  1. *curl -v* says *Connection refused*, and a ping to web works. So something says no, and nothing drops the packets.
  2. *ss -ltnp* on web has no line for port 80: nobody listens there.
- **Its mend:** web: `nginx`
- **Another one that passes:** web: `nginx -t`; web: `nginx; sleep 1; nginx -s reload`
- **Refused:** web: `httpd -h /srv/www`. Hint: The page of the shop opens again. But another program gives it now, and only nginx has the rental and HTTPS. Stop your program, and start nginx.

#### dnsmasq on ns listened only at 127.0.0.1

`names-for-itself`, program, lesson 12.2. Fails with it: `pc-opens-www`, `pc-opens-https`, `pc-opens-rental`, `ns-listens`, `till-finds-names`. All other checks pass.

> On the pc, neither www.bikes.test nor rental.bikes.test opens. The sales arrive at the store.

- **The last hint:** On ns, dnsmasq listens only at 127.0.0.1, so nobody else can ask it. The line `listen-address` in `/etc/dnsmasq.d/names.conf` says where it listens. It needs both addresses, with a comma between them.
- **A short way to find it:**
  1. curl says *Could not resolve host*, and *dig www.bikes.test* on the pc says *connection refused*. On ns itself, dig works.
  2. *ss -lunp* on ns shows dnsmasq at 127.0.0.1, and not at 10.7.1.53.
- **Its mend:** ns: `sed -i s/127.0.0.1/127.0.0.1,10.7.1.53/ /etc/dnsmasq.d/names.conf`; ns: `pkill dnsmasq`; ns: `dnsmasq`
- **Another one that passes:** ns: `echo listen-address=10.7.1.53 >> /etc/dnsmasq.d/names.conf`; ns: `pkill dnsmasq; sleep 1; dnsmasq`
- **Refused:** ns: `sed -i s/127.0.0.1/127.0.0.1,10.7.1.53/ /etc/dnsmasq.d/names.conf`. Hint: The file on ns has the right address now. But dnsmasq reads it only when it starts: stop it, and start it again.
- **Refused:** ns: `sed -i s/127.0.0.1/10.7.1.53/ /etc/dnsmasq.d/names.conf`; ns: `pkill dnsmasq; sleep 1; dnsmasq`. Hint: Others can ask ns again. But ns itself asks at 127.0.0.1, and nobody listens there now. dnsmasq needs both addresses.

#### The program stock listened at another port

`stock-port`, program, lesson 13.1. Fails with it: `sales-arrive`, `stock-takes-sales`. All other checks pass.

> The sales of the till do not arrive at the store. The messages of the door do. The pages open on the pc.

- **The last hint:** stock listens at port 6020, and the till uses 6002. The port is in `/etc/stock/stock.conf` on the store. Change it, and stop stock. It starts again by itself, and reads its file.
- **A short way to find it:**
  1. From the till, *nc -v 10.7.1.60 6002* says *Connection refused*: the store is there, and nobody listens at this port.
  2. *ss -ltnp* on the store shows stock at port 6020.
- **Its mend:** store: `sed -i s/6020/6002/ /etc/stock/stock.conf`; store: `pkill stock`
- **Another one that passes:** store: `echo port=6002 > /etc/stock/stock.conf`; store: `pkill stock`
- **Refused:** store: `sed -i s/6020/6002/ /etc/stock/stock.conf`. Hint: The file on the store has port 6002 now. But stock reads it only when it starts. Stop stock: it starts again by itself.
- **Refused:** r1: `nft add rule ip shield transit tcp dport 6020 accept`. No hint of its own: the page lists what does not work, and what the learner has changed.

#### The program stock did not read what arrived

`stock-hangs`, program, lesson 15.2. Fails with it: `sales-arrive`, `stock-takes-sales`. All other checks pass.

> The sales of the till do not arrive at the store. The messages of the door do. The pages open on the pc.

- **The last hint:** stock is there and listens at the right port, but bytes stay under *Recv-Q* in its connections: it does not read them. Stop stock. It starts again by itself.
- **A short way to find it:**
  1. From the till, a connection to port 6002 of the store opens. So the network is good, and stock listens.
  2. *ss -tanp* on the store shows connections of stock with bytes under *Recv-Q* that nobody reads.
- **Its mend:** store: `pkill stock`
- **Another one that passes:** store: `kill $(pgrep -xo stock); pkill stock`
- **Refused:** store: `pkill door`. No hint of its own: the page lists what does not work, and what the learner has changed.

#### The program rental listened at another port than the one where nginx asks it

`rental-port`, program, lesson 16.5. Fails with it: `pc-opens-rental`, `web-gives-rental`. All other checks pass.

> On the pc, rental.bikes.test does not show the page of the rental. The page of the shop, www.bikes.test, opens.

- **The last hint:** nginx asks for the page at port 8000, and the program rental listens at 8001. The port of rental is in `/etc/rental/rental.conf` on web. Change it, and stop rental. It starts again by itself.
- **A short way to find it:**
  1. curl shows *502 Bad Gateway*: nginx is there, and the program behind it does not answer.
  2. The settings of nginx name port 8000, and *ss -ltnp* on web shows rental at 8001.
- **Its mend:** web: `sed -i s/8001/8000/ /etc/rental/rental.conf`; web: `pkill rental`
- **Another one that passes:** web: `sed -i s/:8000/:8001/ /etc/nginx/conf.d/sites.conf`; web: `nginx -s reload`; web: `sleep 2`
- **Refused:** web: `sed -i s/8001/8000/ /etc/rental/rental.conf`. Hint: Both files on web have the same port now. But a program reads its file only when it starts: stop rental, which starts again by itself, or tell nginx to read its settings again.

#### nginx had the site of the rental under a wrong name

`other-site`, program, lesson 16.1. Fails with it: `pc-opens-rental`, `web-gives-rental`. All other checks pass.

> On the pc, rental.bikes.test does not show the page of the rental. The page of the shop, www.bikes.test, opens.

- **The last hint:** In `/etc/nginx/conf.d/sites.conf` on web, the site is called rentals.bikes.test. For a name that it does not know, nginx gives its first site. Change the name, and let nginx read its settings again.
- **A short way to find it:**
  1. The page of the shop comes in the place of the rental. So the name leads to web, and nginx answers.
  2. The settings of nginx have rentals.bikes.test, with one s too many, so no site fits the line *Host*.
- **Its mend:** web: `sed -i s/rentals.bikes/rental.bikes/ /etc/nginx/conf.d/sites.conf`; web: `nginx -s reload`
- **Another one that passes:** web: `sed -i s/rentals.bikes.test/rental.bikes.test/ /etc/nginx/conf.d/sites.conf`; web: `pkill nginx; sleep 1; nginx`
- **Refused:** web: `sed -i s/rentals.bikes/rental.bikes/ /etc/nginx/conf.d/sites.conf`. Hint: The settings name rental.bikes.test now. But nginx reads them only when it is told to: *nginx -s reload*.
- **Refused:** web: `sed -i s/rentals.bikes.test.// /etc/nginx/conf.d/sites.conf`. Hint: nginx cannot read its settings now. *nginx -t* on web says where the mistake is.

#### nginx sent a certificate that nobody had signed for it

`test-certificate`, program, lesson 16.3. Fails with it: `pc-opens-https`, `web-has-certificate`. All other checks pass.

> On the pc, https://www.bikes.test shows a warning in place of the page. With http in place of https, it opens.

- **The last hint:** nginx sends `test.crt`, which has signed itself. In the same folder, `/etc/nginx/tls`, there is a certificate that the pc trusts. Name it in `/etc/nginx/conf.d/sites.conf`, and let nginx read its settings again.
- **A short way to find it:**
  1. curl says *self-signed certificate*: nobody that the pc trusts has signed it.
  2. The settings of nginx name `test.crt`, and the folder `/etc/nginx/tls` has `www.crt` too. Its issuer is Harbour Issuing.
- **Its mend:** web: `sed -i s/test.crt/www.crt/ /etc/nginx/conf.d/sites.conf`; web: `nginx -s reload`
- **Another one that passes:** web: `cp /etc/nginx/tls/www.crt /etc/nginx/tls/test.crt`; web: `nginx -s reload`; web: `sleep 2`
- **Refused:** web: `sed -i s/test.crt/www.crt/ /etc/nginx/conf.d/sites.conf`. Hint: The settings name the right certificate now. But nginx reads them only when it is told to: *nginx -s reload*.
- **Refused:** pc: `echo insecure > /root/.curlrc`. Hint: The page opens on the pc. But web still sends a certificate that nobody has signed for it, and every other visitor is warned.

## Decisions

1. **The plan is the measure.** Somebody who mends a network needs to know how it should be. So the page shows the whole plan, and Check holds the network to it. Routes are compared by where packets go (`ip route get`), and
   not by their text, so a default route in the place of a longer one is right on a router.
2. **One network for both pages, nearly.** The second page has the same firm. A store with programs takes the place of the printer, and the firewall stands on r1.
3. **The printer has no default route.** When an interface goes off, Linux forgets the routes through it. On a host with a default route, turning it on again would not be the whole mend. Lesson 3.4
   says this about addresses, so the pages leave it to the learner's own detours, with a hint, and do not hide a second fault in the first.
4. **No fault of address translation or IPv6.** Neither is in the plan's order of checking, and each needs hosts or addresses of its own. Seven hosts are the limit.
5. **No fault of loss or speed** on the second page: a check of it fails by chance, or takes long. The project of Part 3 is about them.
6. **Hints are measured, not written down.** A fixed list of hints would be false as soon as the learner changes something else.
7. **Another fault does not build the network.** The fault `as-planned` puts every host back to the plan, whatever was changed, in 4 seconds against 18 for a build. The page then runs every check, and builds the network after all
   when one does not pass. Reset network always builds.
8. **The learner can find the fault in the page's code.** The page itself shows it nowhere. `?practice-fault=KEY,KEY` fixes the choice, for the tests.
9. **A learner runs one command at a time.** So the short ways need no tcpdump on one host while another one sends. They compare what two hosts see.
10. **Left out:** two hosts with one address (2.5), because which of them answers first is chance, and DHCP (8.1, 8.2), because the hosts here have fixed addresses.
11. **A trace from the office ends at r2** on the first page: traceroute sends UDP, and the firewall lets none in. The plan says so.
12. **A failure that the fault does not explain gets a second look.** The checks run side by side, and on a slow computer one can run out of time. So the page asks again for those that failed, one after the other, before it says so.
13. **No limit on ICMP messages** (`net.ipv4.icmp_ratelimit` is 0 on every host), or a second trace shows stars.

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), on the site's own machine, with these scenarios. In `spike/v86`:

```sh
node bench/first-network.mjs --steps ./find-the-fault-steps.mjs
node bench/first-network.mjs --steps ./find-the-fault-programs-steps.mjs
```

They have 301 and 258 expectations, and each of them held. For every fault they prove:

- the fault makes the listed checks fail, and all others pass;
- what the short way to find it says, as far as a command shows it;
- each refused mend above gives the listed result, and the page has the hint above for it. No such hint fits before the learner has changed anything, because it would tell where the fault is;
- the page's mend and another one pass every check.

They also prove that every host is back to the plan after a learner has changed much, and that a build with a fault gives the same as the fault on a network that runs.

`tests/find-the-fault-browser.cjs` and `tests/find-the-fault-programs-browser.cjs` go through every fault once on the page, half of them at 390 px light and half at 1200 px dark, with the page's own mend typed on its hosts.
They also use a Check before the mend, wrong mends, every hint, the answer, Reset network, a reload, Another fault and the end.

What the guest taught:

- The first version of a hint for a wrong mend fitted a fault as it came, and gave it away.
- A program that answers and closes before it has read the request resets the connection, so nginx now and then said 502.
- A trace from the office ends at the firewall, because traceroute sends UDP.
- `curl` says *Couldn't connect to server*, and only `curl -v` says *Connection refused*.

**Not verified**

- With the browser's processor at a third of its speed, the browser test of each of the two pages passed, but at one width only.
- Nothing was run on a real phone. No learner has tried the pages.
- Two tabs with the same page: each goes on with its own fault, and after a reload both have the one that was kept last. The list of what was found is put together.
