# The project of Part 5: Build a container network by hand

An optional project at the end of Part 5, in five steps on one network. Its form is that of [the project of Part 1](small-office.md).
The network is the scenario `scenarios/container-network`, in the shared format. Every command and output below was run in a real guest:
see "What I verified".

**Relies on:** chapters 5, 8 to 10, 12, 13 and 22. The steps name no lesson. Their closed hints do.

## Summary

| Step | What the learner does | Ideas from | What is new, or in the way |
|---|---|---|---|
| 1. One container | Makes a namespace and a switch, and puts box on the switch too | 22.1 to 22.4 | box takes part. The learner chooses names and addresses |
| 2. Two more, and a name | Makes two more with a short file, and gives one of them a list of names of its own | 22.4, 8.3 | The place of the list is only in the manual |
| 3. The way out | Finds the three things that a container needs to reach the laptop | 5.2, 5.4, 9.1 | Nothing says how many things are missing |
| 4. A port for visitors | Starts a web server in a container, and opens port 8080 of box for the laptop and for box itself | 9.3, 10.1, 12.2 | What box sends itself takes another list. A rule that fits too much catches the laptop's own port 8080 |
| 5. The next morning | Finds out why the port and the name lead to the wrong container | All | The containers were started in another order, so two of them have each other's address |

How to read this document: quoted text (`>`) is what the learner reads. In the tables and the "Done when" lines a command stands
inside the sentence to save space; on the page, a command with arguments gets a block of its own. Hints are tried from
the top, and the first one that fits is shown.

The introduction:

> A program such as Docker runs programs in **containers**. For the network, a container is a namespace with a cable. In this project you build
> by hand what Docker builds for you: three containers on one host, with a way out and a port for visitors. After each step, the page says what
> Docker does there.
>
> You need what chapters 5, 8 to 10, 12, 13 and 22 taught, and one thing from the manual. You choose the commands yourself. There are five steps, all on the same
> network, and the page checks each one. The project is optional.
>
> The page remembers your step. The network itself lives in this tab only. When you come back later, the page builds it again as it is at the start of
> your step. It then uses names and addresses of its own, so look at them first.

---

## Step 1: One container

```text
box                                                  laptop
┌─────┐
│ web │ ──── switch ──── box          eth1 ──────── 192.0.2.50
└─────┘               172.18.0.1    192.0.2.10
```

Picture: yes. The learner needs to see that box is on two networks, and which part is not there yet. The part to build has dashed lines.

> The host box has a cable to a laptop, and nothing else. Build the first container on it.
>
> - The container is a namespace with the name web. It has a cable to a switch on box.
> - The containers get a network of their own, 172.18.0.0/24.
> - box is on this network too, as 172.18.0.1. It will be the router of the containers.
> - web gets any other address of this network that a host can have.
>
> The names of the switch and of the cable's ends are yours to choose. Do not use a single letter: `ip` takes some of them for words of its own.
> Leave `eth1` as it is. It is the cable to the laptop.
>
> **Done when:** in web, 172.18.0.1 and 127.0.0.1 reply to ping.
>
> You need the laptop from step 3 on.

Tabs: box, laptop.

Closed hints:

> **Hint 1.** Making a namespace and a cable is in lessons 22.1 and 22.2, and the switch in 22.3. Lesson 22.4 has the short forms.
>
> **Hint 2.** A switch is also an interface of the host that it is on. Lesson 22.3 shows how the host joins the network of its switch.
>
> **Outline**
>
> 1. Make a switch, turn it on, and give it the address of box.
> 2. Make the namespace web, and turn its loopback on.
> 3. Make a cable with one end in web. Put the other end into the switch.
> 4. Give the end in web its address, with the prefix of the network.
> 5. Turn on both ends.

| Check | Must |
|---|---|
| `switch-is-there`, `switch-has-its-address`, `box-keeps-its-cable` | pass |
| `web-is-there`, `web-is-plugged-in`, `web-has-its-address`, `web-reaches-itself`, `web-reaches-box` | pass. The address is any one from .2 to .254 with `/24`, and web has no second one |
| `address-is-elsewhere`, `switch-is-on`, `ports-are-on`, `web-has-an-end`, `web-has-any-address`, `web-has-one-address`, `web-end-is-on` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `box-keeps-its-cable` fails | `eth1` of box is not as it was. It has to be on, with the address 192.0.2.10/24, and in no switch. Put it back, or choose **Reset network**. |
| `switch-is-there` and `web-is-there` fail | Nothing is there yet. Begin with the switch, or with the namespace web. |
| `switch-is-there` fails | There is no switch on box yet. |
| `web-is-there` fails | There is no namespace with the name web yet. |
| `switch-has-its-address` fails, `address-is-elsewhere` passes | box has 172.18.0.1, but not as an address of the switch with `/24`. Look at `ip addr`: on which interface is it, and with which prefix? Take it away there, and give it to the switch. |
| `switch-has-its-address` fails | box is not on the network of the containers. It joins when its switch has the address 172.18.0.1, with `/24`. |
| `web-has-an-end` fails | web has only its loopback. It needs one end of a cable. |
| `web-is-plugged-in` fails | web has an end of a cable, but the other end is not in a switch on box. `bridge link` lists the ends that are. |
| `web-has-any-address` fails | web is plugged in, but the end of the cable in web has no address yet. |
| `web-has-one-address` fails | web has more than one address beside 127.0.0.1. One is enough. Take the others away. |
| `web-has-its-address` fails | The address of web does not fit. It has to be in 172.18.0.0/24, with this prefix. The first and the last address of the network are not for hosts, and 172.18.0.1 is box. |
| `web-end-is-on` fails | In web, the interface with the address is off. |
| `switch-is-on` fails | A switch on box is off. A new one always is. |
| `ports-are-on` fails | An end of a cable is in the switch, but it is off. `bridge link` says `state disabled` there. |
| `web-reaches-itself` fails | web does not reach itself at 127.0.0.1. Look at its loopback. |
| `web-reaches-box` fails | All parts are there and on, but web gets no reply from box. Something is there twice, such as a switch or an address. If you do not find it, choose **Reset network**, and build this step again. |

Passed: "**Step 1 is done.** web runs on box, and has a network of its own." And below: "**In Docker,** the first network has a switch with the name `docker0`, and
the host has an address on it, as box has here. When you start a container, Docker makes the namespace and the cable, and chooses a free address."

Answer:

> The names br0 and v-web, and the address 172.18.0.2, are only examples. On box:
>
> ```sh
> ip link add br0 type bridge
> ip link set br0 up
> ip addr add 172.18.0.1/24 dev br0
> ip netns add web
> ip -n web link set lo up
> ip link add v-web type veth peer name eth0 netns web
> ip link set v-web master br0 up
> ip -n web addr add 172.18.0.2/24 dev eth0
> ip -n web link set eth0 up
> ```
>
> If you have made some of this before, choose **Reset network** first.

Why this is not chapter 22's task again: there, two hosts are on a switch and box is not one of them. Here box joins, because it will be the router. And the
learner makes the plan: only one address and one name are given.

---

## Step 2: Two more, and a name

When the step begins, the page puts the file `/lab/run.sh` on box.

Picture: web, db and mail on the switch, with box.

> Two more containers come to the same switch: db, for a database, and mail. Each gets a free address of the network.
>
> Nobody types the same lines for every container. So there is a small program on box now. It takes a name, an address and the name of your switch:
>
> ```text
> sh /lab/run.sh NAME ADDRESS SWITCH
> ```
>
> In the file, `$1` stands for the first word after the name of the file, `$2` for the second one, and `$3` for the third. You can read it with *cat*. You can also
> make the containers by hand.
>
> A program in web needs the database in db. It knows only the name. A host has a list of names, `/etc/hosts`, with lines such as this one:
>
> ```text
> 192.0.2.50 laptop
> ```
>
> But a namespace has the files of its host. A line in this file would be there for box and for mail too, and only web may know db. So web needs a list of
> its own. The command `ip netns` has a place for such files. The course has not shown it, and the manual says where it is:
>
> ```sh
> man ip-netns
> ```
>
> You need one more command. *mkdir* makes a folder:
>
> ```text
> mkdir FOLDER
> ```
>
> **Done when:** the three containers reach each other and box. In web, `ping -c 1 db` gets a reply from db. On box and in mail, nobody knows the name db.

Tabs: box, laptop.

Closed hints:

> **Hint 1.** The file does what you did in step 1 for web. Which name did you give your switch? `bridge link` shows it after the word *master*.
>
> **Hint 2.** In the manual, read the section DESCRIPTION. It shows the place with another file, `/etc/resolv.conf`, and another namespace, myvpn.
>
> **Hint 3.** To write one line into a file, use *echo* and the sign `>`, as in lesson 8.3. The folder has to be there first.
>
> **Outline**
>
> 1. Make db and mail, each with an address of its own.
> 2. Find in the manual where a namespace has files of its own.
> 3. Make the folder for web there.
> 4. Write a file with the name hosts into it, with one line: the address of db, and its name.
> 5. Ping db by its name in web, in mail and on box.

| Check | Must |
|---|---|
| `switch-is-there`, `switch-has-its-address`, `box-keeps-its-cable` | pass |
| The five checks of web in step 1, for each of the three | pass |
| `addresses-differ`, `containers-reach-each-other` | pass |
| `web-knows-db` | pass: in web, the name leads to the address that db has now, and it replies |
| `only-web-knows-db` | pass: neither box nor mail has the name in its list |
| The hint checks of step 1 for each of the three, and `box-knows-db`, `web-has-a-list` | not needed to pass; they only choose a hint |

Hints after a wrong Check. The rows of step 1 come first, for web, db and mail in turn, with these differences: when a part of web or of the switch is
missing, the hint adds that it was right after step 1, and when nothing of db is there, the hint names the file. When nothing at all is there: "Nothing of step 1 is there any more. Choose **Reset network**." The row for
`addresses-differ` stands before that for `HOST-reaches-box`. Then:

| Result | Hint |
|---|---|
| `addresses-differ` fails | Two containers have the same address. Give one of them another one. |
| `containers-reach-each-other` fails | Every container reaches box, but not every other container. Are they all on the same switch? Look at `bridge link`. |
| `box-knows-db` passes | box itself knows the name db now, so mail knows it too. The name is in the list of box, and only web may have it. This writes the list of box again, without db: `echo 127.0.0.1 localhost > /etc/hosts` |
| `only-web-knows-db` fails | mail knows the name db too. Only web may have it. Take the list of mail away. |
| `web-has-a-list` fails | The three containers are there. But web does not know the name db yet. The manual of `ip netns` says where a namespace has files of its own. |
| `web-knows-db` fails | web has a list of its own now, but the name db does not lead to db there. Compare the address in the list with the one that db has. In a line, the address comes first, and then the name. |

Passed: "**Step 2 is done.** web finds db by its name." And: "**In Docker,** the command for a new container is *docker run*. In a network that you make yourself
there, all containers find each other by name. For this, Docker has a small name server, which knows the address of each container."

Answer:

> On box, with the name of your switch in place of br0. If web already has one of these addresses, choose another free one:
>
> ```sh
> sh /lab/run.sh db 172.18.0.3 br0
> sh /lab/run.sh mail 172.18.0.4 br0
> ```
>
> The files for web are in the folder `/etc/netns/web`:
>
> ```sh
> mkdir /etc/netns/web
> echo 172.18.0.3 db > /etc/netns/web/hosts
> ```
>
> If db has another address, write that one.

---

## Step 3: The way out

Nothing changes when the step begins.

Picture: that of step 2, with the laptop. Nothing in it is dashed any more.

> The laptop has a small web page. Your containers should get it. At the moment, not even a ping gets out:
>
> ```sh
> ip netns exec web ping -c 1 192.0.2.50
> ```
>
> More than one thing is missing, and all of them are on box or in the containers. The laptop is not yours. It knows only its own network, 192.0.2.0/24, and nothing of
> 172.18.0.0/24. Leave it as it is.
>
> box has a table *nat* already, with three lists: *prerouting*, *output* and *postrouting*. All are empty. Do not take them away.
>
> **Done when:** web, db and mail each get the page. In web, `wget -qO - 192.0.2.50` prints *Hello from the laptop.*
>
> Nothing else may change: when box sends something to a container, the container still sees who sent it.
>
> If a command does not end, choose **Stop**.

Tabs: box, laptop.

Closed hints:

> **Hint 1.** What ping says changes each time that you have found one thing. *Network is unreachable* comes from the container itself. When no reply comes, look how far the packet goes.
>
> **Hint 2.** What does a host need to send to another network (lesson 5.2)? What does a host need to pass on packets that are not for itself (5.4)?
>
> **Hint 3.** Watch on the laptop from which address the packets come. The page runs one command at a time, so let web ping in the background first:
>
> ```sh
> ip netns exec web ping -c 30 192.0.2.50 > /dev/null &
> ```
>
> The `&` lets it go on by itself, and *> /dev/null* throws away what it prints. Then, on the laptop:
>
> ```sh
> tcpdump -n -c 2 icmp
> ```
>
> If no line comes, the packets do not get that far: choose **Stop**. If one comes, can the laptop answer this address? An office with private addresses had the same problem in lesson 9.1.
>
> **Outline**
>
> 1. Give each container a way to other networks. Its router is box.
> 2. Let box pass packets on.
> 3. Let box put its own address into what leaves through `eth1`.
> 4. Get the page in each container.

| Check | Must |
|---|---|
| `switch-is-there`, `switch-has-its-address`, `box-keeps-its-cable`, `web-knows-db`, `only-web-knows-db`, `addresses-differ` | pass (they were right) |
| `HOST-has-one-address`, `HOST-is-on-the-network` for each container | pass (they were right): one address, in the network, and replies from box and from itself |
| `laptop-as-it-was`, `laptop-has-its-pages`, `nat-lists-are-there` | pass (they were right) |
| `box-forwards`, `HOST-gets-the-laptops-page` for each container | pass |
| `containers-see-the-sender` | pass: pings from box with the address 192.0.2.10, and with 172.18.0.1, still have these addresses in web |
| `HOST-knows-the-way-out`, `a-rule-for-the-sender` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `laptop-as-it-was` or `laptop-has-its-pages` fails | The laptop is not as it was. It belongs to somebody else. Choose **Reset network**, and change only box and the containers. |
| `box-keeps-its-cable` fails | As in step 1. |
| `nat-lists-are-there` fails | A list of the table *nat* is gone. Choose **Reset network**. To take a rule away, empty its list, and leave the list where it is. |
| `switch-is-there` or `switch-has-its-address` fails | The switch on box is gone, or it has lost the address 172.18.0.1/24. Both were right. Put them back, or choose **Reset network**. |
| `HOST-has-one-address` fails | HOST has no address beside 127.0.0.1, or more than one. It needs exactly one: `ip -n HOST addr` |
| `addresses-differ` fails | Two containers have the same address. Give one of them another one. |
| `HOST-is-on-the-network` fails | HOST does not reach box or itself any more, or its address does not fit. This was right when the step began. Put it back, or choose **Reset network**. |
| `web-knows-db` or `only-web-knows-db` fails | The names are not right any more. In web, db has to lead to db, and box and mail must not know this name. This was right after step 2. Put it back, or choose **Reset network**. |
| `HOST-knows-the-way-out` fails | HOST does not know the way to the laptop. Which address is its router? Look at its routes: `ip -n HOST route` |
| `box-forwards` fails | The containers send their packets to box now. But box drops what is not for itself. Which setting makes a host a router? |
| `a-rule-for-the-sender` fails | The packets can reach the laptop now. But they carry the address of a container, and the laptop has no way back to it. What did the router of the office do about this in chapter 9? |
| `HOST-gets-the-laptops-page` fails | A rule in *postrouting* changes the sender, but HOST does not get the page. Look at the rule: is it for what leaves through `eth1`? Empty the list, and add the right one. |
| `containers-see-the-sender` fails | The laptop's page arrives in all three. But the rule in *postrouting* also changes what goes to the containers, so web does not see who sent it. Empty this list, and add a rule that is only for what leaves through `eth1`. |

Passed: "**Step 3 is done.** The containers share the address of box when they go out." And: "**In Docker,** these three things are there from the start. Docker lets the host pass packets on, gives each
container a default route, and adds a rule that translates what leaves its network."

Answer:

> On box:
>
> ```sh
> ip -n web route add default via 172.18.0.1
> ip -n db route add default via 172.18.0.1
> ip -n mail route add default via 172.18.0.1
> sysctl -w net.ipv4.ip_forward=1
> nft add rule ip nat postrouting oifname eth1 masquerade
> ```
>
> If you have added another rule before, empty its list first: `nft flush chain ip nat postrouting`

---

## Step 4: A port for visitors

Nothing changes when the step begins.

Picture: that of step 3, with the words *port 8080* where the cable of the laptop meets box. It does not show where the packets go on.

> web should now have a web page for visitors. The page is in the folder `/srv/web`. This starts a web server with it, at port 80 of the host or namespace where the command
> runs. It goes on in the background:
>
> ```text
> httpd -h /srv/web
> ```
>
> Start it in the right place. Then open one port. When the laptop asks for port 8080 at 192.0.2.10, the page comes from web. When box itself asks there, it gets the same page.
>
> These two take different ways. What box itself sends does not use the rules in *prerouting*. It uses those in the list *output*. The other containers need no rule: they use the address of web.
>
> A rule can also look at the address that a packet goes to. As `ip saddr` stands for the source, `ip daddr` stands for the destination:
>
> ```text
> ip daddr ADDRESS tcp dport PORT
> ```
>
> **Done when:** on the laptop and on box, `wget -qO - 192.0.2.10:8080` prints *Welcome to the container web.*
>
> No other port leads to web. And the laptop has a page of its own at port 8080 of 192.0.2.50: box and the containers still get that one there.

Tabs: box, laptop.

Closed hints:

> **Hint 1.** First get the page on box from the address of web, without the new port. `ss -ltn` shows where a program listens, also inside a namespace.
>
> **Hint 2.** Lesson 9.3 has the rule for a visitor, and also the form with another port inside.
>
> **Hint 3.** A rule in *output* cannot name an interface where the packet comes in. The command *nft* takes such a rule, but it never fits. What else tells a packet for 192.0.2.10 from one for the laptop?
>
> **Outline**
>
> 1. Start the web server in web, and get its page from box.
> 2. Add a rule for visitors to *prerouting*, and ask from the laptop.
> 3. Add a rule for box itself to *output*, and ask from box.
> 4. Get the laptop's own page at port 8080 from box and from mail.

| Check | Must |
|---|---|
| Those of step 3 | pass |
| `web-gives-its-page` | pass: at port 80 of web |
| `only-web-gives-a-page` | pass: no program listens at port 80 or 8080 on box, in db or in mail |
| `laptop-gets-the-page`, `box-gets-the-page` | pass |
| `containers-get-port-8080`, `box-gets-port-8080` | pass: mail and box still get the laptop's second page |
| `other-ports-stay-closed` | pass: the laptop gets nothing at ports 80 and 8081 |
| `visitors-rule-names-web`, `visitors-rule-names-80`, `visitors-rule-names-db`, `own-rule-names-web`, `own-rule-names-db`, `own-rule-names-an-interface` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| A check of step 3 fails | As in step 3. For the page of the laptop: HOST does not get the page of the laptop at port 80 any more, and it did after step 3. A new rule catches these packets, or the one in *postrouting* has changed. For forwarding: box does not pass packets on any more. It did after step 3. |
| `only-web-gives-a-page` fails | A web server runs in the wrong place: on box itself, in db or in mail. Only web may have one. This stops all of them. Then start the one in web again: `pkill httpd` |
| `web-gives-its-page` fails | web does not give the page at port 80. The program has to run in the namespace web, with the folder `/srv/web`. This shows whether a program listens there: `ip netns exec web ss -ltn` If one runs there with another folder, stop it first: `pkill httpd` |
| `containers-get-port-8080` fails | When mail asks the laptop for the page at port 8080 of 192.0.2.50, it does not get it: your rule catches these packets too. Empty *prerouting*, and add a rule that is only for packets to 192.0.2.10, or for those that come in through `eth1`. |
| `box-gets-port-8080` fails | When box asks the laptop for the page at port 8080 of 192.0.2.50, it does not get it: your rule in *output* catches these packets too. Empty this list, and add a rule that is only for packets to 192.0.2.10. |
| `other-ports-stay-closed` fails | The laptop gets the page at a port that is not 8080. The rule in *prerouting* has to name port 8080, and no other. |
| `laptop-gets-the-page` and `visitors-rule-names-web` fail | web gives its page, but no rule in *prerouting* sends visitors to the address of web. |
| `laptop-gets-the-page` fails, `visitors-rule-names-80` fails | A rule sends visitors to web, but not to port 80, where its program listens. Lesson 9.3 has the form with two ports. |
| `laptop-gets-the-page` fails | A rule in *prerouting* sends visitors to port 80 of web, but the laptop does not get in. Is the rule for port 8080? Does another rule above it fit first? Empty the list, and add only the right one. |
| `box-gets-the-page` and `own-rule-names-web` fail | The laptop gets the page. box itself does not yet: what box itself sends uses the list *output*, and no rule there leads to the address of web. |
| `box-gets-the-page` fails, `own-rule-names-an-interface` passes | The laptop gets the page. The rule in *output* names an interface where packets come in. What box itself sends does not come in anywhere, so the rule never fits. Look at another part of the packet. |
| `box-gets-the-page` fails | The laptop gets the page, and a rule in *output* names web. But box does not get in. Look at this rule: the address that box asks, the port 8080, and the port of web. Does another rule above it fit first? |

Passed: "**Step 4 is done.** One port of box leads to one container." And: "**In Docker,** all of this is the option `-p 8080:80`. Docker adds rules for both ways too. There, 127.0.0.1:8080 works on the host as well. Your rules leave that out, and box says *Connection refused*. For 127.0.0.1, Docker starts a small program of its own, which passes the bytes on."

Answer:

> On box, with the address of your web in place of 172.18.0.2:
>
> ```sh
> ip netns exec web httpd -h /srv/web
> nft add rule ip nat prerouting ip daddr 192.0.2.10 tcp dport 8080 dnat to 172.18.0.2:80
> nft add rule ip nat output ip daddr 192.0.2.10 tcp dport 8080 dnat to 172.18.0.2:80
> ```
>
> If you have added other rules before, empty both lists first:
>
> ```sh
> nft flush chain ip nat prerouting
> nft flush chain ip nat output
> ```

Why this is not 9.3 or the task of chapter 9 again: there, the rule names the interface where visitors come in, and nobody asks from the router itself. Here one visitor is the
router itself, so the learner needs a second list, and a condition that is new.

---

## Step 5: The next morning

When the step begins, web and db have each other's address. Their programs, cables and default routes are as before. Nothing on the page says this.

Picture: that of step 4, without the addresses of the containers.

> In the night, box stopped your containers and started them again. They all run. The web server runs in web, and nobody changed a rule or a file.
>
> But now the laptop does not get the page at port 8080, and box does not get it either. And the program in web says that db gives strange answers.
>
> Find out what is different, and put it right. There is more than one right way.
>
> **Done when:** all that worked at the end of step 4 works again. The laptop and box get the page of web at 192.0.2.10:8080, and in web, the name db leads to db.

Tabs: box, laptop.

Closed hints:

> **Hint 1.** Somebody answers the laptop: *Connection refused* comes at once. Who? Follow a packet from the rule to the container.
>
> **Hint 2.** You wrote an address into two lists of rules, and one into a file. Does each of them still belong to the same container?
>
> **Outline**
>
> 1. Look at the address of each container.
> 2. Compare them with the addresses in the rules, and with the list of names of web.
> 3. Change what is old. When you add a rule, take the old one away: the first one that fits wins.

| Check | Must |
|---|---|
| Those of step 4 | pass |
| `db-leads-to-web`, and the hint checks of step 4 | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| A check of the network, the laptop, the lists, the way out, the web server or the other ports fails | As in steps 3 and 4. The row of step 3 for the names is left out, because they are not right when this step begins |
| `laptop-gets-the-page` fails, `visitors-rule-names-db` and `visitors-rule-names-web` pass | There is a rule for web in *prerouting* now, but the old one still stands above it. The first rule that fits wins. Empty the list, and add only the right one. |
| `laptop-gets-the-page` fails, `visitors-rule-names-db` passes, first or second wrong Check | The rule for visitors still sends them to an address. Which container has this address now? |
| The same, later wrong Checks | web and db have each other's address since the night. So the rule leads to db, where no web server runs. Empty the lists *prerouting* and *output*, and add the rules again with the new address of web. |
| `box-gets-the-page` fails, `own-rule-names-db` and `own-rule-names-web` pass | As the first of these rows, for *output* |
| `box-gets-the-page` fails, `own-rule-names-db` passes | The laptop gets the page again. box itself does not: its own rule, in *output*, still has the old address. |
| `laptop-gets-the-page` or `box-gets-the-page` fails | As in step 4 |
| `db-leads-to-web` passes | The page is back. But in web, the name db leads to web itself. The address in web's list of names is old too. Only one line there may have the name db. |
| `web-knows-db` fails | The page is back. But in web, the name db does not lead to db. Compare the address in web's list of names with the one that db has. |
| `only-web-knows-db` fails | Only web may know the name db, but box or mail knows it too. The list belongs to web alone. Put this right, or choose **Reset network**. |

Passed: "**Step 5 is done.** Every rule and every name leads to the right container again." And: "**In Docker,** a container can get another address when it starts again. Docker then writes the rules and the names again.
So use the name of a container, and do not write its address into a file."

Answer:

> web and db have each other's address. This shows it, on box:
>
> ```sh
> ip -n web addr
> ip -n db addr
> cat /etc/netns/web/hosts
> nft list ruleset
> ```
>
> With the addresses of the earlier answers, web has 172.18.0.3 now, and db has 172.18.0.2. If yours are others, use yours:
>
> ```sh
> nft flush chain ip nat prerouting
> nft flush chain ip nat output
> nft add rule ip nat prerouting ip daddr 192.0.2.10 tcp dport 8080 dnat to 172.18.0.3:80
> nft add rule ip nat output ip daddr 192.0.2.10 tcp dport 8080 dnat to 172.18.0.3:80
> echo 172.18.0.2 db > /etc/netns/web/hosts
> ```
>
> It is also right to give web and db their old addresses back. A container that has lost its address has lost its default route too, so add this again.

Done: "Project done. You built what a container program builds, and mended it when an address changed."

---

## Decisions

1. **One host with the containers in it, and one outside.** In chapter 22 the learner makes namespaces on box. A tab for each container would hide that box holds them. The laptop is on
   the network of box, so no other router is needed, and it has no route to the containers: this is why the translation is needed.
2. **The learner makes the plan.** Only the network, the address of box and the names of the containers are given. The checks look up the switch, the cables and the addresses.
3. **A file makes the second and the third container.** The same nine lines three times would be typing, and a container program is just such a file. It comes with step 2, because it has the answer of
   step 1. Its words `$1` to `$3` are explained in the text.
4. **The manual's answer is the place of a namespace's own files,** `/etc/netns/NAME/`. Docker gives each container a list of names too. `pids`, on the same page, was the answer in chapter 22.
5. **The table *nat* is there from the start,** with its three lists. Chapter 9 decided the same: braces and semicolons on a phone teach nothing here.
6. **box itself is a visitor of the port.** Docker has a rule for this, and people first try a published port from the host itself. The list *output* and `ip daddr` are explained in the text. 127.0.0.1 stays out:
   it needs a program or another setting of the kernel. Another container that asks for the port of box gets no answer from these rules, and the text says to use the address of web.
7. **What a rule catches by mistake.** The laptop has a second page at port 8080, so a rule without an address or an interface shows its damage.
8. **The containers see the real sender.** A rule that translates everything would work, and web would never know who asks.
9. **The fault of step 5 is an exchange of addresses.** A container that starts again can get another address. The old address then belongs to another container, so the port leads to the wrong place and does not just end.
   The learner may also give the old addresses back.
10. **No firewall and no MTU.** Docker also drops what nobody has allowed between its networks. Lesson 10.4 has the idea, and a sixth step would be long.

## The parts of the scenario

As in the project of Part 1, `begin-N` is what changes when step N begins, and `done-N` is what the learner does in it. Steps 3 and 4 begin without a change. `begin-5` finds out which addresses and interfaces web and db have, and
exchanges the addresses. box has no interface with the number 2: see 22.3, "Decisions".

## Manuals panel for this project

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `ip netns` | Makes namespaces, and runs commands in them. The place that step 2 asks for is in its description. | `man ip-netns` | [ip-netns(8)](https://manpages.debian.org/bookworm/iproute2/ip-netns.8.en.html) |
| `ip link` | Makes switches and cables, and turns interfaces on. | `man ip-link` | [ip-link(8)](https://manpages.debian.org/bookworm/iproute2/ip-link.8.en.html) |
| `ip addr` | Adds and takes away addresses. | `man ip-address` | [ip-address(8)](https://manpages.debian.org/bookworm/iproute2/ip-address.8.en.html) |
| `ip route` | Shows and changes the routes of a host or a namespace. | `man ip-route` | [ip-route(8)](https://manpages.debian.org/bookworm/iproute2/ip-route.8.en.html) |
| `bridge` | Shows the ports of the switches on a host. | `man bridge` | [bridge(8)](https://manpages.debian.org/bookworm/iproute2/bridge.8.en.html) |
| `nft` | Shows and changes the rules for packets. | `man nft` | [nft(8)](https://manpages.debian.org/bookworm/nftables/nft.8.en.html) |
| `ss` | Shows where programs listen. | `man ss` | [ss(8)](https://manpages.debian.org/bookworm/iproute2/ss.8.en.html) |
| `tcpdump` | Shows the packets that a host sends and gets. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |

---

## What I verified

In the course's own machine (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), with this scenario:

```sh
cd spike/v86 && node bench/server.mjs web 8086 &
node bench/first-network.mjs --steps ./container-network-steps.mjs
```

It runs every command of the answers and every state below, and each of its expectations held. The hints were also printed for every one of these states with the page's own code, and read one by one.

- **Step 1** The answer line by line. Another order, other names, 172.18.0.254, and a cable that is moved in. Refused: two addresses; `/16`; no prefix; the first and the last address of the network; the
  address of box; an address outside the network; 172.18.0.1 on a port, or without `/24`; `eth1` in the switch, or off.
- **Step 2** With the file, and by hand. Two names in one line of the list, and two lines. Refused: the name in the list of box, or also in that of mail; a wrong address; the last word of `run.sh` left out; one address twice; two switches.
- **Step 3** Each missing part alone. Accepted: `snat to 192.0.2.10`, a rule for the source network, one for the destination network, and a route for 192.0.2.0/24 only. Refused: a rule for the side of the containers; `masquerade` or `snat` for everything; a route on the
  laptop; the table taken away. The command of Hint 3 goes on in the background, and tcpdump on the laptop shows 172.18.0.2.
- **Step 4** Accepted: `ip daddr`, and `iifname eth1` with `oifname lo` in *output*. Refused: the web server on box, or with another folder; no port at the end of the rule; every port; a rule that catches the laptop's port 8080, from mail or from box; `iifname` in *output*, which nft takes
  without a word; a rule for mail above the right one. 127.0.0.1:8080 says *Connection refused*.
- **Step 5** Accepted: new rules and a new line; the old addresses with their default routes. Refused: the new rule below the old one; the rules without the name; both addresses at once; a web server in db.
- **All steps with other names and addresses,** also through `begin-5`. After the network was built again, nothing of the learner was left. Building the start of step 5 takes 7 seconds on this computer, and its checks 5 to 10.

**In the browser:** `tests/container-network-browser.cjs` does all five steps at 390 px light and 1200 px dark, side by side, also with the page's processor slowed to a third.

**The manual page.** Read in the course's own set, ip-netns(8), under DESCRIPTION: "you would name it /etc/netns/myvpn/resolv.conf".

**Docker.** Read in Docker's own documentation (the repository docker/docs, `content/manuals/engine/network/`), and in the source of Docker 27.5.1 (moby/moby):

- `docker0`, a free address for each container, its default route, the setting `net.ipv4.ip_forward` and the masquerade rule: `_index.md`, `drivers/bridge.md` and `packet-filtering-firewalls.md`.
- `-p 8080:80`: `port-publishing.md`. The rule in *OUTPUT* leaves out 127.0.0.1: `libnetwork/iptables/iptables.go`. *Use userland proxy for loopback traffic*: `cmd/dockerd/config_unix.go`.
- Names in a network that somebody makes: `drivers/bridge.md`. The file `/etc/hosts` is written again after a restart: `links.md`.

**Not verified**

- Nothing was compared with a running Docker, and nothing was run on a real phone. No learner has tried the text.
- The links to manpages.debian.org: this session's network does not allow that host.
