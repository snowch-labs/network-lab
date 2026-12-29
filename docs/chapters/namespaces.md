# Chapter 22: Namespaces, veth and bridges

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 11](ipv6.md). The networks are scenarios in the shared format, in `scenarios/ns-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** interfaces, `ip addr` and `ip addr add` (1.1), ping and its messages (1.2, 1.4), loopback, 127.0.0.1 and `ip link set` (1.3), `ip link` with `NO-CARRIER` and `LOWER_UP` (1.4), reading a manual page (2.1), a prefix (3.1), a switch, its ports, `bridge link`
and `ip link set … master` (4.1), a router and routes (5.1, 5.2), `cat FILE` and `sed -i s/OLD/NEW/ FILE` (8.2), address translation (9.1), and `wget -qO - ADDRESS` (9.3). It relies on nothing of chapters 12 to 21.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 22.1 Inside a new namespace | Yes, 3 choices | A namespace is a part of the host, so it has the host's interfaces | The loopback of one of two namespaces is off |
| 22.2 A cable with two ends | Yes, 3 choices | A host keeps an interface that it has made, also when the interface is moved to a namespace | One end is in the wrong namespace |
| 22.3 A switch of your own | Yes, 3 choices | A host is on every network whose switch is inside it | The end of a cable is in no switch, and off |
| 22.4 How this course builds its labs | Yes, 3 choices | A command makes everything where it runs, or a cable goes into the namespace with both its ends | One line of a file names the wrong host |
| Chapter 22 task | No (checked task) | — | Nothing is there: two hosts and a switch to build |

Commands this chapter teaches, in order: `ip netns`, `ip netns add`, `ip netns exec`, `ip netns del` (22.1), `ip link add … type veth peer name`, `ip link set … netns`, `ip link del` (22.2), `ip link add … type bridge` (22.3), `ip -n`, `sh FILE`, `cat -n FILE`
and `sed -i 5s/OLD/NEW/ FILE` (22.4). The task's manual question is about `ip netns` too.

Each lesson's idea in one sentence:

- **22.1** A network namespace has interfaces, addresses and routes of its own, and a new one has only a loopback that is off.
- **22.2** A veth pair is a cable with two ends, and each end is an interface in one namespace at a time.
- **22.3** A bridge is a switch that you make, and the host that it is on joins the network only when the bridge has an address.
- **22.4** A lab of this course is a file of these commands.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

**Where the learner works.** Every network has one host, box, and so one tab. The learner makes the other hosts on it, as namespaces. box is a namespace itself, inside the lab's machine, and Linux lets namespaces be made in a namespace. Each host of a lab has its own `/run`, so
what `ip netns add` writes there is seen on box only, and goes with it. The shared scenario format is unchanged.

---

## 22.1 Inside a new namespace

### The example network (scenario `ns-new`, no fault)

```text
office ──── box
            10.0.1.10
         ┌─────┐
         │ web │  (inside box)
         └─────┘
```

Picture: yes. It shows box with its address, and web as a small box in it, without a line to anything. The caption says "box, and a namespace on it".

Text before the choices:

> Until now, every tab was a host. In this chapter there is one tab, box, and you make the other hosts yourself, inside it.
>
> Linux can give programs a network of their own, apart from the rest of the host. It is called a **network namespace**. Somebody has just made one on box, with the name web:
>
> ```sh
> ip netns add web
> ```
>
> box is on the network office, and has the address 10.0.1.10 there. The next command runs `ip addr` in the namespace web:

The command, on box:

```sh
ip netns exec web ip addr
```

### Prediction

**Which interfaces does it show?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | `lo` and `eth0`, with box's addresses | "web is on box, so it has what box has." |
| B | No interface | "It is new, so it is empty." |
| C (answer) | `lo`, without an address | — |

Feedback after the run:

- **A:** Not right. The interface `eth0` belongs to box. A namespace has interfaces of its own, and a new one has only `lo`.
- **B:** Not right. Every namespace has a loopback from the start. It is off, and has no address, but it is in the list.
- **C:** Right. A namespace has interfaces of its own. A new one has only `lo`, which is off and has no address.
- **No guess:** Answer: C. A namespace has interfaces of its own. A new one has only `lo`, which is off and has no address.

### What happened

Output (verified):

```text
1: lo: <LOOPBACK> mtu 65536 qdisc noop state DOWN group default qlen 1000
    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00
```

> The command `ip netns exec` runs another command in a namespace: first its name, and then the command. There, `ip addr` sees only what belongs to web.
>
> **A network namespace has its own:**
>
> - interfaces, with their addresses
> - routes and the list of `ip neigh`
> - firewall rules
> - ports: a web server on box and one in web can both wait at port 80
>
> **It shares the rest with box.** The files, the programs and the clock are the same. So web can run every command that box has.
>
> **Why is lo off?** Every interface that Linux makes is off at first, and somebody has to turn it on. On an ordinary computer, a program does this for `lo` at each start. For a namespace, nobody does, and Linux gives `lo` the address 127.0.0.1 only when it is turned on. In 1.3 you met a server whose loopback was off. Forgetting this in a new namespace is the most common way to get there.
>
> **Every host in this course is a namespace.** The hosts behind the tabs all run in one Linux machine. A container, as Docker makes it, has a network namespace too.
>
> These commands list the namespaces, and take one away:
>
> ```text
> ip netns
> ip netns del NAME
> ```
>
> Watch for: a command without `ip netns exec` runs on box. If you forget it, you look at the wrong host, or change it.
>
> Remember: a namespace is a host's network without the host. A new one has only `lo`, and it is off.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `netns` | Short for *network namespace*. |
> | `exec` | Short for *execute*, which means: run. |
> | `qdisc noop` | The interface has not been on yet, so it has no way to send. When it is on, `noqueue` stands here (1.1). |
> | `mode DEFAULT` | Only `ip link` prints this, as in the last step. It is about how an interface follows its cable, and *DEFAULT* means that nobody has changed it. |
>
> Linux has other kinds of namespaces. One gives programs a host name of their own, for example, and another one a list of programs. The hosts in this course have some of these as well, and so do containers. This chapter is about the network only.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. In web, ping 127.0.0.1. Then do the same on box. What does each one say?
>
>    ```sh
>    ip netns exec web ping -c 1 127.0.0.1
>    ```
>
>    ```sh
>    ping -c 1 127.0.0.1
>    ```
>
> 2. Make a namespace of your own, list them, and take yours away:
>
>    ```sh
>    ip netns add db
>    ip netns
>    ip netns del db
>    ```

For the reviewer: ping in web says *ping: connect: Network is unreachable*: no address, and no way to send. On box it gets a reply. The list shows db and web.

### Fix the network and check it (scenario `ns-two-pages`, fault `shop-loopback-off`)

```text
         box
┌─────────┐ ┌─────────┐
│  shop   │ │ library │
└─────────┘ └─────────┘
```

> On box there are two namespaces, shop and library. In each one a web server gives a page at 127.0.0.1, port 80. That is the same address twice, but each namespace has its own. In one of the two, the page does not come.
>
> **Should work:** in both namespaces, `wget -qO - 127.0.0.1` prints a page.
>
> 1. Ask for the page in both namespaces. Here is the command for the first one:
>
>    ```sh
>    ip netns exec shop wget -qO - 127.0.0.1
>    ```
>
> 2. Compare the interfaces of the two:
>
>    ```text
>    ip netns exec NAME ip link
>    ```
>
> 3. Mend the one that is wrong, with a command from chapter 1. It has to run in the namespace:
>
>    ```text
>    ip netns exec NAME COMMAND
>    ```
>
> Then choose **Check**.

There is one tab, box. In shop, wget prints `wget: can't connect to remote host (127.0.0.1): Network is unreachable`.

| Check | Must |
|---|---|
| `shop-gets-its-page` | pass |
| `library-gets-its-page`, `box-reaches-itself`, `programs-are-there` | pass (they were right) |
| `shop-loopback-on` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| `programs-are-there` fails | A namespace is gone, or a web server in one does not run any more. Choose **Reset network**, and change only an interface. |
| `box-reaches-itself` fails | box itself does not reach 127.0.0.1 any more, and at first it did. Choose **Reset network**, and change only the namespace that is wrong. |
| `library-gets-its-page` fails | The library does not get its page any more, and at first it did. Choose **Reset network**, and mend only the other namespace. |
| `shop-loopback-on` fails, first or second wrong check | Run `ip link` in shop and in library. Which word stands between `<` and `>` in one, and not in the other? An address alone does not turn an interface on. |
| `shop-loopback-on` fails, later wrong checks | The loopback of shop is off. In 1.3 you turned one on with `ip link set lo up`. On box alone it changes box. Put `ip netns exec shop` in front of it. |
| Any other result | The loopback of shop is on, but the page does not come. Something else in shop changed. Choose **Reset network**, and turn on only its loopback. |

Done: "Lesson 22.1 done. Both namespaces have their page, at the same address and the same port."

Answer (shown after three wrong checks):

> The loopback of shop is off:
>
> ```sh
> ip netns exec shop ip link set lo up
> ```

Why this fix step is not the example: the example only looks. The learner has to find which of two namespaces it is, and to run a command of chapter 1 in the right place. The commands of the example name web, which is not here.

### Decisions for 22.1

1. **The title.** "A host is a namespace" is the answer to the question. The new title says only where the learner looks.
2. **The fault is the plan's, and 1.3's.** Lesson 1.3 said that this would come back. There, `lo` had its address and was off. Here it has no address either, because nobody ever turned it on, so the message is another one: *Network is unreachable*, at once.
3. **Two web servers at one address and port.** They make the word "own" something to see. The pages are at 127.0.0.1, so no cable is needed yet.
4. **The text does not turn `lo` on in the example,** and Try it does not either, because that is the fix.

---

## 22.2 A cable with two ends

### The example network (scenario `ns-cable`, no fault)

```text
office ──── box          red ? blue
            10.0.1.10
         ┌─────┐
         │ web │
         └─────┘
```

Picture: yes. It shows box with its address, and the namespace web in it, as in 22.1. It does not show the cable, because its place is the question.

Text before the choices:

> Two namespaces cannot reach each other without a cable. Linux makes cables too: a pair of interfaces that are joined, called a **veth pair**. What goes into one end comes out of the other. *Veth* is short for virtual Ethernet, and *peer* is the other end.
>
> On box, somebody has run these two commands. The first makes a cable with the ends red and blue, and the second moves blue to the namespace web:
>
> ```sh
> ip link add red type veth peer name blue
> ip link set blue netns web
> ```
>
> Now box lists its interfaces.

The command, on box:

```sh
ip link
```

### Prediction

**Which interfaces are in the list?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | `lo`, `eth0`, `red` and `blue` | "box made both ends, so it has both." |
| B (answer) | `lo`, `eth0` and `red` | — |
| C | `lo` and `eth0` | "It is one cable, so all of it moves." |

Feedback after the run:

- **A:** Not right. An interface is in one namespace at a time. Now blue belongs to web, and box does not see it any more.
- **B:** Right. An interface is in one namespace at a time. Now blue belongs to web, and red has stayed on box.
- **C:** Not right. Each end is an interface of its own. Only blue has moved, and red has stayed on box.
- **No guess:** Answer: B. An interface is in one namespace at a time. Now blue belongs to web, and red has stayed on box.

### What happened

Output (verified):

```text
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000
    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00
2: eth0@if7: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP mode DEFAULT group default qlen 1000
    link/ether 86:fc:cc:cb:78:9b brd ff:ff:ff:ff:ff:ff link-netnsid 0
10: red@if11: <BROADCAST,MULTICAST> mtu 1500 qdisc noop state DOWN mode DEFAULT group default qlen 1000
    link/ether 6e:15:a0:9d:41:c3 brd ff:ff:ff:ff:ff:ff link-netns web
```

> **What stands after the @?** The other end of the cable. Look at red:
>
> - The number in `@if11` is that of the other end. In web, `ip link` lists blue, and its line begins with 11. When both ends are in the same namespace, the name stands there, as in *red@blue*.
> - The words `link-netns web` say in which namespace the other end is.
>
> **Now `eth0` can be read too.** It is one end of a veth pair, as on every host in this course. The words `link-netnsid 0` say that the other end is in another namespace, whose name box does not know. So it has only a number for it. In 1.1 this word had to wait.
>
> **A new cable does nothing yet.** Both ends are off and have no address. Each end needs what you gave the hosts in chapter 1, in its own namespace. For red, on box:
>
> ```sh
> ip addr add 10.0.5.1/24 dev red
> ip link set red up
> ```
>
> For blue, in web:
>
> ```sh
> ip netns exec web ip addr add 10.0.5.2/24 dev blue
> ip netns exec web ip link set blue up
> ```
>
> While only one end is on, it says `NO-CARRIER`, as in 1.4. There the cable was out. Here the other end is off, and for a veth pair that is the same.
>
> **To take a cable away,** delete one end. The other one goes with it:
>
> ```text
> ip link del INTERFACE
> ```
>
> Watch for: an interface that moves to another namespace is off there, and has lost its addresses. So move it first, and set it up after that.
>
> Remember: a veth pair is a cable, and each of its ends is an interface in one namespace at a time.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `mode DEFAULT` | How the interface follows its cable. *DEFAULT* means that nobody has changed it (22.1). |
> | `(id: 1)` | The list of namespaces shows this after web, now that a cable goes there. It is box's own number for web, like the 0 after `link-netnsid`. The number can differ, and you do not need it. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Find blue. Which number does its line begin with?
>
>    ```sh
>    ip netns exec web ip link
>    ```
>
> 2. Set up both ends, and ping web from box:
>
>    ```sh
>    ip addr add 10.0.5.1/24 dev red
>    ip link set red up
>    ip netns exec web ip addr add 10.0.5.2/24 dev blue
>    ip netns exec web ip link set blue up
>    ping -c 1 10.0.5.2
>    ```
>
> 3. Make one more cable, and leave both ends on box. What stands after the @ now?
>
>    ```sh
>    ip link add green type veth peer name yellow
>    ip link
>    ```

For the reviewer: blue has the number 11. In 2 web replies. In 3 the lines are *yellow@green* and *green@yellow*, with `M-DOWN` between `<` and `>`. The page explains it in one line under step 3: "`M-DOWN` says that the other end is off."

### Fix the network and check it (scenario `ns-wrong-end`, fault `end-in-guests`)

```text
                     box
┌────────────┐  ┌────────────┐  ┌────────┐
│    shop    │  │   store    │  │ guests │
│ 10.7.2.10  │  │ 10.7.2.20  │  │        │
└─────┬──────┘  └─────┬──────┘  └────────┘
   to-store ─────── to-shop
```

The picture shows the plan: where the ends belong.

> There are three namespaces on box: shop, store and guests. A cable should join shop and store, as in the picture. Its end in shop is right. The other end, *to-shop*, was put into the wrong namespace.
>
> **Should work:** in shop, 10.7.2.20 replies to ping. No cable goes to guests.
>
> 1. Look for the end *to-shop* in the namespaces:
>
>    ```text
>    ip netns exec NAME ip link
>    ```
>
> 2. Move it to store. Run this in the namespace where the end is now:
>
>    ```text
>    ip netns exec NAME ip link set INTERFACE netns store
>    ```
>
> 3. Give it the address in the picture, with `/24`, and turn it on. Both commands run in store.
>
> Then choose **Check**.

There is one tab, box. In shop, ping prints `Destination Host Unreachable`.

| Check | Must |
|---|---|
| `shop-reaches-store`, `store-has-its-address`, `guests-has-no-cable` | pass |
| `hosts-are-there`, `shop-has-its-address` | pass (they were right) |
| `end-is-in-store`, `store-address-has-no-24`, `store-end-is-off` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `hosts-are-there` fails | One of the three namespaces is gone. Choose **Reset network**, and move only the end of the cable. |
| `guests-has-no-cable` fails, first or second wrong check | An end of a cable is in a namespace where it does not belong. Run `ip link` in shop, in store and in guests. Which one has an interface that the picture does not show there? |
| `guests-has-no-cable` fails, later wrong checks | guests has an end of a cable, and it belongs in store. The command in step 2 moves it. The first name in it is guests, because the end is there now. |
| `shop-has-its-address` fails | The end in shop was right, and now it is off, or gone, or has lost its address. Choose **Reset network**, and move only the other end. |
| `end-is-in-store` fails | The end is not in guests any more, but it has not come to store. Choose **Reset network**, and move it once more. The last word of the command is store. |
| `store-has-its-address` fails, `store-address-has-no-24` passes | store has the address, but without `/24`: `ip addr` shows `/32` there. Give the address once more, with `/24` straight after it. |
| `store-has-its-address` fails | The end is in store now. When it moved, it lost what it had. Give it the address 10.7.2.20/24, in store. |
| `store-end-is-off` passes | store has its address now, but the interface is off: an end that moves is off afterwards. Turn it on, in store. |
| Any other result | Both ends have their address and are on, and still no reply comes. They may be ends of two different cables. Choose **Reset network**, and move only the end *to-shop*. |

Done: "Lesson 22.2 done. The cable joins shop and store now."

Answer (shown after three wrong checks):

> The end *to-shop* is in guests. Move it to store, give it its address, and turn it on:
>
> ```sh
> ip netns exec guests ip link set to-shop netns store
> ip netns exec store ip addr add 10.7.2.20/24 dev to-shop
> ip netns exec store ip link set to-shop up
> ```
>
> If a command says that something is not there, choose **Reset network** first.

Why this fix step is not the example: there, box moves an end that is on box. Here the end is in a namespace, and the command has to run in it. The ends have other names.

### Decisions for 22.2

1. **The title.** "A veth pair" is the new word of the lesson, and the plan's title explains it before the lesson does.
2. **The question is where the ends are.** That a cable carries packets surprises nobody. That an interface disappears from the list of the host that made it does, and it is what people meet when they set up containers by hand.
3. **The ends have fixed numbers, 10 and 11.** The scenario gives them with `index`, and the text leaves this word out. The numbers of `eth0` come from the lab's machine and change from run to run. If they met those of the learner's cable, the text about the number after the @ would be hard to follow.
4. **box keeps `eth0`,** so that one list has both words: `link-netns web`, and `link-netnsid 0`, which 1.1 left for this chapter.

---

## 22.3 A switch of your own

### The example network (scenario `ns-switch`, no fault)

```text
box
┌───────────┐                 ┌───────────┐
│    web    │─ v-web  sw  v-mail ─│    mail   │
│ 10.0.3.10 │                 │ 10.0.3.20 │
└───────────┘                 └───────────┘
```

Picture: yes. It shows the switch sw in the middle, with one cable to web and one to mail, all inside box.

Text before the choices:

> A cable joins two namespaces. For more of them you need a switch, and Linux calls it a **bridge** (4.1). On box, somebody has made one with the name sw, and has turned it on:
>
> ```sh
> ip link add sw type bridge
> ip link set sw up
> ```
>
> There are two namespaces, web and mail. Each has a cable, with `eth0` as the end inside. The ends on box, v-web and v-mail, are ports of the switch and are on, as for web here:
>
> ```sh
> ip link set v-web master sw
> ip link set v-web up
> ```
>
> web and mail reach each other. box has no `eth0` here, and nobody has given sw an address: a switch needs none (4.1). Now box pings web.

The command, on box:

```sh
ping -c 1 10.0.3.10
```

### Prediction

**What does ping print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `64 bytes from 10.0.3.10: … ttl=64` | "The switch is in box, so box is on its network." |
| B | `Destination Host Unreachable` | "box asks on the network, and the switch does not pass it on." |
| C (answer) | `ping: connect: Network is unreachable` | — |

Feedback after the run:

- **A:** Not right. The switch is on box, but box is not one of the hosts on it. It has no address in this network and no route to it, so ping cannot even begin.
- **B:** Not right. This message comes from a host that asks for the other one and hears nothing. box does not get that far: it has no address in this network and no route to it.
- **C:** Right. The switch is on box, but box is not one of the hosts on it. It has no address in this network and no route to it.
- **No guess:** Answer: C. The switch is on box, but box is not one of the hosts on it. It has no address in this network and no route to it.

### What happened

Output (verified):

```text
ping: connect: Network is unreachable
```

> A switch passes frames between its ports. box only holds it, as a cupboard holds a switch in an office. The cupboard has no address.
>
> **But box can join.** A bridge is also an interface of the host that it is on. With an address on it, box is one more host on this network:
>
> ```sh
> ip addr add 10.0.3.1/24 dev sw
> ```
>
> Now box has a route to 10.0.3.0/24, through sw, and web replies. The switch still needs no address. This one is for box.
>
> Containers work like this. Docker makes a bridge, *docker0*, and gives it an address. Each container has a cable to it, and uses this address as its router. The host then passes the packets on (chapter 5), and translates the addresses (chapter 9).
>
> **To plug a namespace in,** make a cable, put one end into the namespace, and make the other one a port. This command from 4.1 does the last step:
>
> ```text
> ip link set INTERFACE master SWITCH
> ```
>
> Then turn on everything: the port, the switch, and the end inside. `bridge link` shows a port that is not ready:
>
> ```text
> 4: v-web@if2: <BROADCAST,MULTICAST> mtu 1500 master sw state disabled priority 32 cost 2
> ```
>
> The words `state disabled` mean that the port passes nothing: it is off, or the switch is, or the other end of its cable is. In the last case `NO-CARRIER` stands there too.
>
> Watch for:
>
> - The list of `bridge link` has only ports. An end that is in no switch is missing there, and nothing warns you. With `ip link` you see it, without the word *master*.
> - box has no default gateway. Most computers have one. There the ping would go to the router, and web would still not reply.
>
> Remember: a bridge is a switch. The host that it is on joins the network only when the bridge has an address.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Let box join, and ping again:
>
>    ```sh
>    ip addr add 10.0.3.1/24 dev sw
>    ping -c 1 10.0.3.10
>    ```
>
> 2. Turn the switch off, and look at its ports. Does web still reply to mail?
>
>    ```sh
>    ip link set sw down
>    bridge link
>    ip netns exec mail ping -c 1 10.0.3.10
>    ```
>
> 3. Turn it on again:
>
>    ```sh
>    ip link set sw up
>    ```

For the reviewer: in 1 web replies. In 2 both ports say `state disabled`, and mail gets no reply.

### Fix the network and check it (scenario `ns-not-plugged-in`, fault `camera-not-plugged-in`)

```text
box
laptop  10.7.3.10 ── v-laptop  ┐
printer 10.7.3.20 ── v-printer ┤ home
camera  10.7.3.30 ── v-camera  ┘
```

The picture shows the plan, with the switch home and a cable from each of the three.

> The switch home should join three namespaces: laptop, printer and camera. Each one has its cable, with `eth0` inside and the other end on box. The addresses are right. But somebody has not finished the work, and the camera does not reply.
>
> **Should work:** in laptop, the printer and the camera reply to ping.
>
> 1. Look at the ports of the switch. Which end from the picture is missing?
>
>    ```sh
>    bridge link
>    ```
>
> 2. Look at this end:
>
>    ```text
>    ip link show dev INTERFACE
>    ```
>
> 3. Finish the work. There are two things to do on box.
>
> Then choose **Check**.

There is one tab, box. In laptop, ping to the camera prints `Destination Host Unreachable`.

| Check | Must |
|---|---|
| `laptop-reaches-camera` | pass |
| `laptop-reaches-printer`, `hosts-are-as-before`, `switch-is-on`, `other-ports-on-home` | pass (they were right) |
| `camera-port-on-home`, `camera-port-is-on` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `hosts-are-as-before` fails | Something in a namespace changed, or a cable is gone. They were right. Choose **Reset network**, and change only something on box. |
| `switch-is-on` fails | The switch home is off now, or gone. At first it was on. Choose **Reset network**. |
| `other-ports-on-home` fails | The port of the laptop or of the printer is not in home any more, or is off. Both were right. Choose **Reset network**, and work only on the camera's end. |
| `camera-port-on-home` fails, first or second wrong check | The switch home needs three ports. Run `bridge link` and look for `master home`. Which end from the picture has no such line? |
| `camera-port-on-home` fails, later wrong checks | v-camera is not a port of home. The command is in the lesson, under *To plug a namespace in*. The switch has the name home. |
| `camera-port-is-on` fails | v-camera is a port of home now. But it is off: `bridge link` says `state disabled`. Turn it on, as you did with an interface in 1.4. |
| Any other result | v-camera is a port of home, and is on, but the camera or the printer does not reply. Something else changed. Choose **Reset network**, and work only on the camera's end. |

Done: "Lesson 22.3 done. All three are on the switch."

Answer (shown after three wrong checks):

> The end v-camera is in no switch, and it is off. On box:
>
> ```sh
> ip link set v-camera master home
> ip link set v-camera up
> ```

Why this fix step is not the example: the example gives the switch an address, which plugs nothing in. Here box needs none. The switch and the ends have other names.

### Decisions for 22.3

1. **The question is not whether a switch joins hosts.** Chapter 4 showed this. New is that the switch is on a host, and people expect that this host is on the network then. It is also what they need for containers.
2. **The title.** "A switch is a bridge" was said in 4.1. The new title does not say where box stands.
3. **Two things to do in the fix step.** A port that only has to change its switch was the fault of 4.1. Here the end is as `ip link add` leaves it: in no switch, and off.
4. **box has no `eth0` here,** in 22.4 and in the task. The end in each namespace has the number 2. If box had a number 2 as well, `bridge link` would print its name after the @, which would be wrong. `switch-task` in chapter 4 has a note about the same thing.

---

## 22.4 How this course builds its labs

### The example network (scenario `ns-script`, no fault)

```text
box
(what the file builds: see below)
```

Picture: no. The file is the picture, and to draw what it makes would answer the question.

Text before the choices:

> Each network in this course is built by a file of commands. These are the lines that make the hosts pc-a and pc-b of lesson 1.2, and the network between them:
>
> ```text
> # The network net1 is a switch
> ip link add br-net1 type bridge
> ip link set br-net1 up
> # The host pc-a
> ip netns add pc-a
> ip -n pc-a link set lo up
> ip link add v-pc-a-0 type veth peer name eth0 netns pc-a
> ip link set v-pc-a-0 master br-net1 up
> ip -n pc-a addr add 10.0.1.10/24 dev eth0
> ip -n pc-a link set eth0 up
> # The host pc-b
> ip netns add pc-b
> ip -n pc-b link set lo up
> ip link add v-pc-b-0 type veth peer name eth0 netns pc-b
> ip link set v-pc-b-0 master br-net1 up
> ip -n pc-b addr add 10.0.1.20/24 dev eth0
> ip -n pc-b link set eth0 up
> ```
>
> A line that begins with # is a note for people. Some lines are shorter forms of what you know. For example, `ip -n pc-a` does the same as `ip netns exec pc-a ip`.
>
> On box, somebody has run the file. Before that, box had only `lo`. Now it lists its interfaces.

The command, on box:

```sh
ip link
```

### Prediction

**Which interfaces are in the list?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | `lo`, `br-net1`, `v-pc-a-0`, `v-pc-b-0` and `eth0` | "The file makes `eth0` too, and it runs on box." |
| B (answer) | `lo`, `br-net1`, `v-pc-a-0` and `v-pc-b-0` | — |
| C | `lo` and `br-net1` | "The cables belong to the hosts, so they are in there." |

Feedback after the run:

- **A:** Not right. The words *netns pc-a* at the end of the line put `eth0` straight into pc-a. So box has only the other ends, and the switch.
- **B:** Right. The words *netns pc-a* at the end of the line put `eth0` straight into pc-a. So box has the other ends, and the switch.
- **C:** Not right. Only one end of each cable is in a host. The other end, such as `v-pc-a-0`, stays on box, where the switch is.
- **No guess:** Answer: B. The words *netns pc-a* at the end of the line put `eth0` straight into pc-a. So box has the other ends, and the switch.

### What happened

Output (verified):

```text
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000
    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00
3: br-net1: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP mode DEFAULT group default qlen 1000
    link/ether 3a:5c:0e:71:b2:94 brd ff:ff:ff:ff:ff:ff
4: v-pc-a-0@if2: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue master br-net1 state UP mode DEFAULT group default qlen 1000
    link/ether 5e:27:9b:c0:14:6f brd ff:ff:ff:ff:ff:ff link-netns pc-a
5: v-pc-b-0@if2: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue master br-net1 state UP mode DEFAULT group default qlen 1000
    link/ether 3a:5c:0e:71:b2:94 brd ff:ff:ff:ff:ff:ff link-netns pc-b
```

> **Read the part for pc-a again.** Every line does something that chapter 1 or this chapter has shown:
>
> | Line | What it does |
> |---|---|
> | `ip netns add` | Makes the host (22.1). |
> | `… link set lo up` | Turns its loopback on. Nobody else would (22.1). |
> | `ip link add … type veth …` | Makes a cable, and puts one end into the host at once. It is called `eth0` there (22.2). |
> | `… master br-net1 up` | Plugs the other end into the switch and turns it on, in one command (22.3). |
> | `… addr add …` | Gives the host its address (1.1). |
> | `… link set eth0 up` | Turns `eth0` on (1.4). |
>
> **These lines are the real ones.** The course's file for lesson 1.2 has them in this order. The file has more: it starts the programs on the hosts, and waits until everything is ready.
>
> **What the page does:**
>
> - When you choose the tab pc-a, your command runs in the namespace pc-a.
> - The `@if` after `eth0` in 1.1 was the number of `v-pc-a-0`, on the machine behind the tabs. No tab shows that machine. box plays its part here.
> - **Reset network** runs two files. The first one, *down.sh*, takes the cables, the hosts and the switch away. Then *up.sh* builds them again.
>
> Without the first file, the second would fail: `ip` does not make a thing whose name is taken. It says *File exists*.
>
> Watch for: most commands here print nothing, whether the network is right or not. A wrong name in a line is not an error when a host with that name exists.
>
> Remember: a lab is a short file of commands, and you know all of them now.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Look at the file itself. The option `-n` puts a number in front of each line:
>
>    ```sh
>    cat -n /lab/up.sh
>    ```
>
> 2. Look at pc-a from the inside. Which number stands after `eth0`, and where did you see it?
>
>    ```sh
>    ip -n pc-a link
>    ```
>
> 3. Take the network away, look, and build it again. `sh` runs the commands in a file, one after the other:
>
>    ```sh
>    sh /lab/down.sh
>    ip link
>    sh /lab/up.sh
>    ```

For the reviewer: in 2 the number is the one in front of `v-pc-a-0` on box. In 3 box has only `lo` between the two files.

### Fix the network and check it (scenario `ns-wrong-line`, fault `one-wrong-line`)

```text
box
server 10.7.4.10 ──┐
till-1 10.7.4.20 ──┤ br-shop
till-2 10.7.4.30 ──┘
```

> A shop has a server and two tills, and box builds this network from the file `/lab/up.sh`. The second till is new. For it, somebody copied the lines of the first till and changed them. Now till-2 gets no reply and gives none.
>
> **Should work:** in server, both tills reply to ping, also after the network was built again from the file.
>
> 1. Read the file. Which line leaves till-2 off the network?
>
>    ```sh
>    cat -n /lab/up.sh
>    ```
>
> 2. Mend this line. You know `sed` from 8.2. With a number in front of the *s*, it changes only this line. For line 5 it looks like this:
>
>    ```text
>    sed -i 5s/OLD/NEW/ /lab/up.sh
>    ```
>
> 3. Take the network away, and build it again:
>
>    ```sh
>    sh /lab/down.sh
>    sh /lab/up.sh
>    ```
>
> Then choose **Check**.

There is one tab, box. In server, ping to till-2 prints `Destination Host Unreachable`. The wrong line is the last one, 24: `ip -n till-1 link set eth0 up`.

| Check | Must |
|---|---|
| `all-hosts-reply`, `file-is-right` | pass. The second one builds the network of the file in a place of its own, and leaves the learner's alone |
| `file-has-its-mistake` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| `file-has-its-mistake` passes, `all-hosts-reply` passes | All hosts reply now. But the file still has its mistake, so the next time it leaves till-2 off again. Mend the line in the file too. |
| `file-has-its-mistake` passes, first or second wrong check | Compare the lines of till-1 with those of till-2, one by one. Each line under *The host till-2* should name till-2. |
| `file-has-its-mistake` passes, later wrong checks | Line 24 turns on `eth0` in till-1, for the second time. Nobody turns it on in till-2. Change till-1 to till-2 in this line, with the command in step 2. |
| `file-is-right` fails | The file has changed, but what it builds does not work yet. Another line may have changed too. Choose **Reset network**, which brings the file back, and change only the wrong line. |
| Any other result | The file is right now. But the network that is up was built before, or has changed since. Run the two commands in step 3. |

Done: "Lesson 22.4 done. The file is right, so till-2 is on the network each time it is built."

Answer (shown after three wrong checks):

> Line 24 names till-1 and should name till-2. So nobody turns on `eth0` in till-2:
>
> ```sh
> sed -i 24s/till-1/till-2/ /lab/up.sh
> sh /lab/down.sh
> sh /lab/up.sh
> ```

Why this fix step is not the example: the example's file is right. Taking the network away and building it again, as in Try it, brings the fault back.

### Decisions for 22.4

1. **The lines are the real ones.** `spike/v86/bench/namespaces-steps.mjs` compares the file in this lesson with the `up.sh` and the `down.sh` that the compiler makes for `first-ping`. Only the notes differ. The real file has 224 lines, most of them for the programs and for waiting, so the lesson shows those that matter.
2. **box stands for the machine.** No tab leads to the machine itself, and a learner who could change it would break the page.
3. **A mistake from copying.** The plan asks for a line that leaves a host off the network. This one is what really happens in such files, and no command complains.
4. **The file has to be mended, not only the network.** So one check builds the file's network once more, in namespaces of its own. It never touches what the learner has.
5. **`sed` with a line number** is new, and it is one sentence. Without the number, `sed` would change till-1 in all lines, and the first till would be gone.

---

## Chapter 22 task: Build a two-host network from nothing

### The network (scenario `ns-task`, fault `nothing-built`)

```text
box
studio ──── home ──── office
192.168.7.10      192.168.7.20
```

Picture: yes. It is the plan that the learner carries out.

> In the task of chapter 1, two hosts were there, and you set them up. Now box is empty, and you make the hosts too.

The terminal is on box. The task has two parts.

**Part 1: the network**

> Build this on box:
>
> - Two hosts, as namespaces with the names studio and office.
> - A switch with the name home, and a cable from each host to it.
> - The addresses in the picture, with `/24`.
> - Each host reaches the other one, and also itself at 127.0.0.1.
>
> You choose the names of the cables' ends, such as v-studio and v-office. Do not use a single letter as a name: `ip` takes some of them as short forms of its own words.
>
> **Done when:** in studio, 192.168.7.20 and 127.0.0.1 reply to ping, and in office, 192.168.7.10 and 127.0.0.1.
>
> It takes about 14 commands. Do one host first, and then the other. **Check** tells you what is missing next.
>
> Where to look: hosts are in 22.1, cables in 22.2, the switch in 22.3, and all of it together in 22.4. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `switch-is-there` | pass |
| `studio-is-there`, `studio-has-an-end`, `studio-is-plugged-in`, `studio-has-its-address`, `studio-reaches-itself`, `studio-reaches-office`, and the same six for office | pass |
| `switch-is-on`, `ports-are-on`, `studio-end-is-on`, `office-end-is-on`, `studio-address-has-no-24`, `office-address-has-no-24` | not needed to pass; they only choose a hint |

Hints. The rows with HOST go through studio first, all of them, and then through office:

| Result | Hint |
|---|---|
| `studio-is-there` and `office-is-there` fail, and `switch-is-there` too | Nothing of the picture is there yet. Begin with a host: make a namespace with the name studio. The command is in 22.1. |
| `switch-is-there` fails, and one of the hosts is there | There is no switch with the name home on box yet. The command that makes one is in 22.3, before the question. |
| `HOST-is-there` fails | There is no namespace with the name HOST yet. |
| `HOST-has-an-end` fails | No end of a cable is in HOST yet. If you have made the cable already, move one end into HOST. If not, make one. The commands are in 22.2, and 22.4 has a shorter form. |
| `HOST-is-plugged-in` fails | HOST has an end of a cable, but the other end is not a port of home. It should be on box. `bridge link` lists the ports. |
| `HOST-has-its-address` fails, `HOST-address-has-no-24` passes | HOST has its address, but without `/24`: `ip addr` shows `/32` there. Give it once more, with `/24` straight after the address. |
| `HOST-has-its-address` fails | HOST does not have the address in the picture yet. Give it to the end of the cable in HOST. |
| `HOST-end-is-on` fails | In HOST, the interface with the address is off. Turn it on. |
| `switch-is-on` fails | Both hosts are plugged in and have their addresses. But the switch home is off. A new one always is. |
| `ports-are-on` fails | The switch is on, but one of its ports is off: `bridge link` says `state disabled`. Turn on the ends on box. |
| `HOST-reaches-itself` fails | HOST does not reach itself at 127.0.0.1. What did 22.1 say about the loopback of a new namespace? |
| Any other result | All parts are there and on, but the hosts do not reach each other. Something is there twice, such as an address or a cable. Choose **Reset network**, and build it again, as in 22.4. |

Passed: "Right. Part 1 is done. You built two hosts and a switch, and joined them."

Answer (shown after three wrong checks):

> With the short forms of 22.4, on box:
>
> ```sh
> ip link add home type bridge
> ip link set home up
> ip netns add studio
> ip -n studio link set lo up
> ip link add v-studio type veth peer name eth0 netns studio
> ip link set v-studio master home up
> ip -n studio addr add 192.168.7.10/24 dev eth0
> ip -n studio link set eth0 up
> ```
>
> Then the last six lines again for office, with v-office and 192.168.7.20. If you have made some of this before, choose **Reset network** first.

**Part 2: find a word in the manual**

> A namespace goes away when nobody uses it any more. When you delete one while a program runs in it, only its name goes. The program, the namespace and the cable stay, and are hard to find. So look first which programs run in it.
>
> The command `ip netns` can list them. **Which word comes after `ip netns` for that?** Type it as the manual writes it.
>
> The answer is in the manual page for ip netns, under `DESCRIPTION`:
>
> ```sh
> man ip-netns
> ```

The learner types the word. The page takes `pids`, also in quotation marks, in capitals, with a name after it, and in a whole command.

| Typed | Reply |
|---|---|
| `pid`, `PID` | Almost. Look at the end of the word: there can be more than one program. |
| `identify` | Not this one. It goes the other way: from a program to its namespace. |
| `list`, `list-id`, `ls`, `show` | Not this one. It lists namespaces. Look for the one that finds *processes*, which are programs that run. |
| `pids` among other words | Almost. The right word is in there. Type it alone. |
| `exec` | Not this one. It runs a program in the namespace. Look for the one that finds those that run already. |
| `del`, `delete`, `attach`, `monitor`, `set`, `add` | Not this one. It is about the namespace, and not about the programs in it. |
| Anything else | Not this one. A program that runs is called a *process* in the manual. Look for the word that reports the processes in a namespace. |

Right: "**Right: `pids`.** A PID is the number of a program that runs, and *pids* means several. To see it, let a program run in studio. The `&` at the end lets it run in the background:", with `ip netns exec studio sleep 600 &` in a block. "*sleep 600* does nothing for ten minutes. Now look for it:", with `ip netns pids studio` in a block. "It prints the number of *sleep*. The files that take this course's labs away use the same command, to make sure that nothing goes on running."

Answer (shown after three wrong tries): "The word is `pids`."

Done: "Chapter 22 done. You can build a network of Linux hosts on one machine, from nothing."

### Decisions for the task

1. **With a switch, not with one cable.** Two hosts need only a cable, in eight commands. But then 22.3 would have no part in the task, and the picture would not be that of chapter 1.
2. **Check goes along with the learner.** Fourteen commands are many on a phone. So the hints are in the order of the work and name the next missing part. A Check on the way is no failure.
3. **The names of the ends are free,** also inside the hosts. The checks follow the cables by their numbers, and not by names.
4. **The question is about something that goes wrong.** A namespace that is deleted while a program runs in it stays, without a name. `pids` cannot be guessed easily, and the lab itself needs it.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `ip netns` | Lists the namespaces that were made on this host. | `man ip-netns` | [ip-netns(8)](https://manpages.debian.org/bookworm/iproute2/ip-netns.8.en.html) |
| `ip netns exec NAME COMMAND` | Runs a command in a namespace. | `man ip-netns` | the same page |
| `ip link set INTERFACE` | Changes an interface, or moves it with `netns NAME`. | `man ip-link` | [ip-link(8)](https://manpages.debian.org/bookworm/iproute2/ip-link.8.en.html) |
| `ip -n NAME` | Runs the ip command in a namespace. | `man ip` | [ip(8)](https://manpages.debian.org/bookworm/iproute2/ip.8.en.html) |
| `ip link add NAME type veth peer name NAME` | Makes a cable with two ends. | `man ip-link` | [ip-link(8)](https://manpages.debian.org/bookworm/iproute2/ip-link.8.en.html) |
| `ip link add NAME type bridge` | Makes a switch. | `man ip-link` | the same page |
| `bridge link` | Lists the ports of the switches on this host. | `man bridge` | [bridge(8)](https://manpages.debian.org/bookworm/iproute2/bridge.8.en.html) |

The course has these pages already. In 22.1 the panel does not say what a new namespace has, in 22.2 not where an end goes, in 22.3 not that a bridge can have an address, and in 22.4 not where `eth0` is. In the task it does not name the word.

---

## In the guest

**No new program and no new kernel module.** `veth` and `bridge` build every lab, and `ip netns` is part of iproute2.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), built with
`spike/v86/guest/build-min.sh` and with the scenarios compiled by `course-and-lab-shared/platform/scenario`. This runs every
command below and compares the result:

```sh
node bench/first-network.mjs --steps ./namespaces-steps.mjs
```

Each of its 395 steps says what it expects, and each gave it. Each section had a guest of its own. The outputs quoted in the lessons come from these runs or an earlier
one of the same commands in the same guest. Hardware addresses, times, and the number after the @ of `eth0` in 22.2 change from run to run.

**Namespaces on a host of a lab.** `ip netns add`, `ip netns exec`, a veth pair, a bridge and `ip netns del` all work on box, without a change of the guest or of the format. What the learner makes is gone with **Reset network** and with the next network: four times in a row, twelve namespaces, a
bridge, a cable and two programs in the background were made and box was taken down. After that the machine had only what belongs to the new network, and the kernel had no room taken for the old namespaces.

**The example is not the answer (issue #20).** For 22.1 to 22.4, the steps file runs the example's commands and the Try it commands on
the network to fix, and then the checks. The network was still broken each time.

- **22.1** web shows the two lines quoted, has no routes, and shares box's files and host name. Accepted: `ip link set lo up` in shop, also with `ip -n`. Refused: the same on box and in library; the address 127.0.0.1 on a loopback that is off; library's or box's loopback turned off; shop deleted, or made anew without its web server; the web servers stopped.
- **22.2** The list on box and the one in web are those quoted. With one end on, red says `NO-CARRIER`. An end that moves loses its address and is off, and deleting red takes blue away. Accepted: the three commands of the answer; a new cable in place of the old one, with other names. Refused: the end put to work in guests, where its address even replies to shop; the
  end in store without an address, without `/24`, or off; the address on the loopback of store; the end left on box; a namespace deleted; the end of shop moved.
- **22.3** The message quoted, and a reply when sw has an address. A port says `state disabled` when it is off, when sw is off, and when `eth0` in its namespace is off. With sw off, mail gets no reply. Accepted: the two commands in either order, and both in one. Refused: only one of them; an address on v-camera; the camera on a switch of its own; another port taken out; home off; `eth0` in the camera off; the cable deleted.
- **22.4** The list quoted. The lines of `/lab/up.sh` and `/lab/down.sh` are those of the files for `first-ping`, in their order. A second *up.sh* says *File exists*. Accepted: line 24 mended; the missing line added at the end. Refused: till-2 mended by hand and not in the file; the file mended and nothing built; another line changed too; till-1 changed in every line.
- **Task** Accepted: the commands of the answer; the same with `ip netns exec`; ends with other names, moved in afterwards, in another order. Refused: every state on the way through the answer, with a check after each command; an address on the loopback; one cable without a switch; the two addresses swapped; an address without `/24`. `ip netns pids` prints nothing at first, and then the number of *sleep*. When studio is deleted while *sleep* runs, its cable stays, and it goes when *sleep* is stopped.

**The manual page.** ip-netns(8) says of `ip netns pids NAME`: "Report processes in the named network namespace".

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- What Docker does, and what a ping does on a computer with a default gateway, are common knowledge, and were not run here.
- Nothing was run on a real phone. No learner has tried the text.
