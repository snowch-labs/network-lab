# The project of Part 1: Wire up a small office

An optional project at the end of Part 1, in five steps on one network. It is the course's first project, so the form of its
page is new here, and the projects of Parts 2 to 5 will follow it. The network is the scenario `scenarios/small-office`, in the
shared format. Every command and output below was run in a real guest: see "What I verified".

**Relies on:** chapters 1 to 4, and nothing else. The steps name no lesson. Their closed hints do.

## Summary

| Step | What the learner does | Ideas from | What is in the way |
|---|---|---|---|
| 1. Give every host its address | Works out the prefix from the size, and the four addresses from both ends of the network | 1.1, 2.1, 3.2, 3.3 | Nothing is set up |
| 2. Make every pair reach each other | Connects the four ports, and then finds why two kinds of pairs still fail | 1.2, 1.4, 2.3, 4.1 | No port is in the switch, the printer's `eth0` is off, and desk has an old ARP entry for the server |
| 3. One host is different | Finds the host with the wrong prefix from which pairs fail | 3.1 | The laptop has `/28` in place of `/27` |
| 4. A second switch, and a spare cable | Joins two switches with two cables, and keeps both | 4.1, 4.4 | Two cables make a loop |
| 5. A stranger on the network | Follows a hardware address through two switches to a port, turns it off, and leaves a note on it | 2.5, 4.2, and the manual | Somebody's computer has the server's address |

How to read this document: quoted text (`>`) is what the learner reads. In the tables and the "Done when" lines a command stands
inside the sentence to save space; on the page, a command with arguments gets a block of its own. Hints are tried from
the top, and the first one that fits is shown.

## How a project differs from a chapter task

- **Steps on one network.** The steps build on each other, and the network goes on from one to the next as the learner left
  it. When a step begins, the page changes what the step's text says, and nothing else.
- **The page says what is wanted, not how.** There is no example to run and no command to fill in. Each step has closed
  hints and an outline, which open when the learner asks for them. After a wrong Check, the page also says what it
  found. The answer comes after three wrong Checks of a step.
- **One step at a time.** The terminal and Check stand in the step that the learner is at. Every step can be read at any time. A
  later step says that its terminal opens when the step before it has passed.
- **A reload keeps the step, not the network.** The network lives in the tab. When the learner comes back, the page builds
  the office as it is at the start of the step. **Reset network** does the same.
- **It does not count.** The chapters and the part are done without it, and Start and Continue never offer it. Its row on the home
  page says "Optional", then how many steps are done, then "Done".

The introduction:

> In this project you set up the network of a small office. At first, four hosts know nothing about each other. At the end,
> two switches are joined by two cables, so that one of them can break.
>
> You need only what chapters 1 to 4 taught, and one word from the manual. This time you choose the commands yourself. There are five
> steps, all on the same network, and the page checks each one. The project is optional.
>
> The page remembers your step. The network itself lives in this tab only. When you come back later, the page builds the office again as it is
> at the start of your step.

---

## Step 1: Give every host its address

```text
              switch-1
desk ──────── eth0
laptop ────── eth1
printer ───── eth2
server ────── eth3
```

Picture: yes. The learner needs to see the four hosts and their switch. It shows no addresses, because the learner works them out.

> The network of the office begins at 192.168.30.64. Four hosts are there now, and it must have room for 25, because
> the office will grow. Choose the smallest network that has room for them. No other size is right here.
>
> | Host | Its address |
> |---|---|
> | desk | the first one that a host can have |
> | laptop | the second one |
> | printer | the last but one |
> | server | the last one |
>
> Put each address on `eth0`, with the prefix of the network.
>
> **Done when:** each of the four hosts has this one address with the right prefix, and no other.
>
> The hosts do not reach each other yet. That is step 2.

Tabs: desk, laptop, printer, server.

Closed hints:

> **Hint 1.** 25 hosts need 27 addresses, because two addresses in each network are not for hosts. The sizes are in lesson 3.2.
>
> **Hint 2.** The two that are not for hosts are the first and the last one of the network (lesson 3.3). When you know
> the size, you know where the network ends.
>
> **Outline**
>
> 1. Find the size with room for 27 addresses, and its prefix.
> 2. Work out the first and the last address of the network. They are not for hosts.
> 3. Write down the address of each host.
> 4. Add each address on its host, with the prefix, and look at the result.

| Check | Must |
|---|---|
| `HOST-has-address` for each host | pass: 192.168.30.65, .66, .93 and .94, each with `/27` |
| `HOST-has-one` for each host | pass |
| `HOST-has-any`, `HOST-has-prefix` for each host | not needed to pass; they only choose a hint |

Hints after a wrong Check. They are tried for desk, the laptop, the printer and the server in turn, and HOST stands for the first
host that is not ready:

| Result | Hint |
|---|---|
| `HOST-has-any` fails | HOST has no address on `eth0` yet. The list says which one it gets. |
| `HOST-has-address` passes, `HOST-has-one` fails | HOST has the right address, and another one as well. Take the other one away. |
| `HOST-has-prefix` fails | HOST does not have the right prefix yet. The network needs 27 addresses: 25 for hosts, and two that are not for hosts. Which is the smallest of 8, 16, 32, 64 and 128 that is enough? Lesson 3.2 has the prefix of each. |
| `HOST-has-prefix` passes, `HOST-has-address` fails | HOST has an address with the right prefix, but it is not the one in the list. The network begins at 192.168.30.64, and this first address is not for a host. Its last address is not for a host either. |

Passed: "**Step 1 is done.** The office is 192.168.30.64/27. It has 32 addresses, and room for 30 hosts."

Answer (shown after three wrong Checks):

> 27 addresses need a network of 32, so the prefix is `/27`. It goes from 192.168.30.64 to 192.168.30.95, and these two are
> not for hosts. On desk, the laptop, the printer and the server, in this order:
>
> ```sh
> ip addr add 192.168.30.65/27 dev eth0
> ip addr add 192.168.30.66/27 dev eth0
> ip addr add 192.168.30.93/27 dev eth0
> ip addr add 192.168.30.94/27 dev eth0
> ```
>
> If a host has another address too, take that one away with `del` in place of `add`.

Why this is not chapter 3's task again: there the learner gives the last address of three networks. Here one size decides four
addresses, at both ends.

---

## Step 2: Make every pair reach each other

When the step begins, the page turns the printer's `eth0` off, and gives desk an entry for 192.168.30.94 that no host answers
to. Nothing on the page says this. The text says that two things on the hosts are in the way.

```text
                           switch-1
desk     192.168.30.65 ─── eth0
laptop   192.168.30.66 ─── eth1
printer  192.168.30.93 ─── eth2
server   192.168.30.94 ─── eth3
```

Picture: yes. The learner needs the port and the address of each host.

> The four cables are in switch-1, but it passes nothing on yet. There is one switch in the box, called office, and no port
> belongs to it. Connect the four hosts. The ports `eth4` and `eth5` are for later: leave them as they are.
>
> Then ping from host to host, and see which pairs still get no reply. Two more things are in the way. Both are on the hosts, and
> not on the switch.
>
> **Done when:** every host gets a reply from each of the other three.

Tabs: switch-1, desk, laptop, printer, server.

Closed hints:

> **Hint 1.** A port works for a switch only when it belongs to it. Lesson 4.1 has the command that puts it there.
>
> **Hint 2.** Write down which pairs fail. Is there a host that is in most of them? Look at its interface first (lesson 1.4).
>
> **Hint 3.** When only one pair is left, ask how each of the two finds the other. A host keeps a list of the hardware addresses
> that it knows, and an entry in it can be wrong (lesson 2.3).
>
> **Outline**
>
> 1. Put the four ports into the switch office.
> 2. Ping between all pairs, and write down which ones fail.
> 3. One host reaches nobody. Find out what is wrong with its interface.
> 4. One pair is left. Compare what the two hosts know about each other with their real hardware addresses.

| Check | Must |
|---|---|
| `HOST-has-address`, `HOST-has-one`, `HOST-port-in-office`, `HOST-eth0-on` for each host | pass |
| `HOST-reaches-all` for each host | pass: it forgets what it knows, asks again, and gets three replies. An entry that somebody typed stays |
| `desk-has-old-entry` | not needed to pass; it only chooses a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `HOST-has-address` or `HOST-has-one` fails for a host | HOST no longer has just its address from step 1. That address was right. Put it back, or choose **Reset network**. |
| `HOST-port-in-office` fails for a host | The port of HOST does not work for office yet: it is not in this switch, or it is off. The picture shows the port of each host. |
| `HOST-eth0-on` fails for a host | The four ports are in office now. But HOST reaches nobody, and nobody reaches it. Look at its `eth0` with `ip link`. Which word is missing between `<` and `>`? |
| `desk-has-old-entry` passes, `desk-reaches-all` fails | All four ports work, and every `eth0` is on. Desk and the server still get no reply from each other. Look at the list of hardware addresses that desk knows, and compare the server's with the real one. |
| Any other result | The ports work, every `eth0` is on, and the addresses are right. But one host still gets no reply from another. Something else changed. Choose **Reset network**, and do this step again. |

Passed: "**Step 2 is done.** All six pairs reach each other."

Answer:

> On switch-1:
>
> ```sh
> ip link set eth0 master office
> ip link set eth1 master office
> ip link set eth2 master office
> ip link set eth3 master office
> ```
>
> The printer's `eth0` is off. On the printer:
>
> ```sh
> ip link set eth0 up
> ```
>
> Desk has an old entry for the server, with a hardware address that no host here has. On desk:
>
> ```sh
> ip neigh del 192.168.30.94 dev eth0
> ```

Why this is not chapter 4's task again: that task names its three lessons, and all its faults are on the switch. Here the learner reads
from the pairs that fail where to look.

---

## Step 3: One host is different

When the step begins, the page gives the laptop `/28` in place of `/27`.

Picture: that of step 2, again.

> Since this morning, some pairs of hosts get no reply from each other. Nobody touched the switch or a cable. On one host, one
> setting is not as you left it.
>
> Find this host, and put the setting back. The others are right: change nothing there.
>
> **Done when:** every pair reaches each other again, and each host has its address and prefix from step 1.

Tabs: as in step 2.

Closed hints:

> **Hint 1.** Ping between all pairs, and write down which ones fail. Which host is in every one of them?
>
> **Hint 2.** Read what ping says on that host. A host sends only to an address that it takes for local, or through a
> router, and there is no router here (lessons 3.1 and 3.4).
>
> **Outline**
>
> 1. Find the pairs that fail, and the host that is in all of them.
> 2. Compare its address and prefix with those of another host.
> 3. Take the wrong one away, and add the right one.

| Check | Must |
|---|---|
| Those of step 2 | pass |
| `laptop-has-28`, `laptop-has-any`, `laptop-has-prefix` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `HOST-has-address` or `HOST-has-one` fails for desk, the printer or the server | HOST no longer has just its address from step 1. It was right, and another host is the one to mend. Choose **Reset network**. |
| `HOST-port-in-office` or `HOST-eth0-on` fails for a host | The port of HOST on switch-1, or its own `eth0`, is off or not in the switch. It was right. Choose **Reset network**. |
| `laptop-has-address` passes, `laptop-has-one` fails | The laptop has the right address again, and the other one is still beside it. Take that one away. |
| `laptop-has-any` passes, `laptop-has-one` fails | The laptop has more than one address now, and none of them is the one from step 1 with its prefix. Take them away, and add that one. |
| `laptop-has-28` passes, first or second wrong Check | One host reaches only some of the others. What does ping say there for the rest? Then compare the prefix of the hosts with `ip addr`. |
| `laptop-has-28` passes, later wrong Checks | The laptop has `/28`, and the others have `/27`. So for the laptop, the network ends at 192.168.30.79, and the printer and the server are outside it. |
| `laptop-has-any` fails | The laptop has no address on `eth0` now. Give it the one from step 1, with its prefix. |
| `laptop-has-prefix` fails | The laptop does not have the prefix of the others. It has to be the one that you worked out in step 1. |
| `laptop-has-address` fails | The laptop has the right prefix, but not its address from step 1. It gets the second address that a host can have. |
| Any other result | The laptop is right again, but one host still gets no reply from another. Something else changed. Choose **Reset network**, and change only the laptop's address. |

Passed: "**Step 3 is done.** With `/28`, the laptop took the printer and the server for hosts of another network."

Answer:

> The laptop has `/28`. On the laptop:
>
> ```sh
> ip addr del 192.168.30.66/28 dev eth0
> ip addr add 192.168.30.66/27 dev eth0
> ```

For the reviewer: a bigger network, such as `/24`, would reach everybody too. The check refuses it, because the plan of step 1
says which prefix is right. In lesson 3.1 the wrong host reaches nobody. Here it reaches one host of three, so the pairs tell more
than a single ping.

---

## Step 4: A second switch, and a spare cable

When the step begins, both cables are in the switch of the meeting room, and are slow. On switch-1 their ports belong to no switch.

```text
switch-1 (office)           switch-2 (meeting)
          eth4 ──────────── eth0
          eth5 ──────────── eth1
                            eth2 ─── screen 192.168.30.90
```

Picture: yes. The learner has to see that both cables go to the same switch. The four hosts stand as one line of text beside switch-1.

> The office gets a meeting room, with a screen and a switch of its own. Two cables go there from switch-1. One of them would be enough. The
> other is a spare: when a cable breaks, the screen must still work.
>
> On switch-2 the cables and the screen are in a switch called meeting already. On switch-1 the cables are in the ports `eth4` and
> `eth5`, and these belong to no switch yet. Connect the meeting room with both cables. You can change both switches.
>
> **Done when:** the screen and the four hosts reach each other every time, and both cables are connected at both ends.
>
> The two cables are slow on purpose, so a ping to the screen takes about 0.2 seconds or more.

Tabs: switch-1, switch-2, desk, laptop, printer, server, screen.

Closed hints:

> **Hint 1.** Two cables between the same two switches make a circle. What happens to a broadcast there? (Lesson 4.4)
>
> **Hint 2.** Lesson 4.4 has two ways to end a loop. Only one of them lets the spare cable take over by itself.
>
> **Outline**
>
> 1. Turn on what keeps a circle from being a loop. Do this first, so that no broadcast goes round.
> 2. Put both ports into the switch office.
> 3. Wait ten seconds, and look at the ports of both switches. One of the four ports that the cables are in should be closed.
> 4. Ping the screen from each host.

| Check | Must |
|---|---|
| `HOST-has-address`, `HOST-has-one`, `HOST-port-in-office`, `HOST-eth0-on` for each host | pass |
| `cable-1-in-office`, `cable-2-in-office`, `cable-1-in-meeting`, `cable-2-in-meeting`, `screen-port-in-meeting` | pass: the port is on, and in the switch |
| `office-closes-a-cable`, `meeting-closes-a-cable` | one of the two has to pass: STP keeps one end of a cable closed. These two run first, and wait for STP. Until a port has closed, the flood can still lose the pings of the other checks |
| `HOST-reaches-all` for each host, `screen-reaches-all` | pass |
| `office-has-stp`, `meeting-has-stp` | not needed to pass; they only choose a hint |

STP on one of the two switches is enough here, because Linux passes the messages of STP on when its own STP is off. So the check takes
STP on either switch, or on both.

Hints after a wrong Check:

| Result | Hint |
|---|---|
| A check of the four hosts and their ports fails (as in step 3, for all four) | HOST no longer has just its address from step 1, or: The port of HOST on switch-1, or its own `eth0`, is off or not in the switch. It was right. Choose **Reset network**. |
| `screen-port-in-meeting` fails | The screen's port, `eth2` on switch-2, is off or not in the switch. It was right. Choose **Reset network**. |
| `cable-1-in-meeting` or `cable-2-in-meeting` fails | On switch-2, a port of the two cables is off, or not in meeting. The office needs both cables connected at both ends. Put it back. If you did this to end a loop, look for the way that keeps both cables. |
| `cable-1-in-office` and `cable-2-in-office` both fail | The meeting room is not connected yet. On switch-1, the ports `eth4` and `eth5` are off, or not in office. |
| One of the two fails | Only one cable is connected on switch-1. The port `eth4` (or: `eth5`) is off, or not in office. The office needs both: when one breaks, the other has to take over. |
| Neither switch closes a cable, STP is on for one | STP is on, but it has closed no port yet. Wait ten seconds, and choose **Check** again. |
| Neither switch closes a cable | Both cables are connected, and now they make a circle. A broadcast goes round in it for ever, and replies get lost. Lesson 4.4 has a way to end this that keeps both cables. |
| Any other result | One cable is closed and waits, as it should. But a host still gets no reply from another one. Wait ten seconds, and choose **Check** again. If that does not help, something else changed: choose **Reset network**, and do this step again. |

Passed:

> **Step 4 is done.** One cable works, and STP keeps the other one closed until it is needed.
>
> You can see it take over before you go on. On switch-1, find the cable that has `forwarding` at both ends, and turn its port off. Wait 15
> seconds, and ping the screen from desk. Then turn the port on again.

Answer:

> First STP, so that the circle never becomes a loop. On switch-2:
>
> ```sh
> ip link set meeting type bridge stp_state 1
> ```
>
> On switch-1:
>
> ```sh
> ip link set office type bridge stp_state 1
> ip link set eth4 master office
> ip link set eth5 master office
> ```

Why this is not lesson 4.4 again: there, turning a port off is right too. Here it is not, because the office wants the spare.

---

## Step 5: A stranger on the network

When the step begins, a computer with the address 192.168.30.94 is plugged into `eth3` of switch-2, and desk asks for this address every few
seconds. The page has no tab for the computer. The screen forgets the hardware addresses that it knows, so that it finds the stranger, who is
nearer. Desk loses its entry for the server too, also one that the learner typed in step 2, or it would never ask.

Picture: that of step 4, with a box "?" and the address 192.168.30.94 that no line joins to a switch. The caption says that nobody knows
where it is plugged in. In place of the four hosts it shows the server, with its port and address.

> Somebody has plugged a computer into one of the two switches, and it has the address of your server, 192.168.30.94. Desk still gets
> the real server. The screen in the meeting room gets the stranger.
>
> You cannot get to the stranger's terminal. So find its port, and turn that port off. Desk helps you: every few seconds it asks who has
> 192.168.30.94. When the port is off, the screen can still keep the stranger's hardware address for up to a minute.
>
> Then leave a note on the port, so that nobody turns it on again. Linux can keep a short text with an interface, beside its name.
> The note is this one word:
>
> ```text
> stranger
> ```
>
> The course has not shown how. The answer is in the manual, among the many things that `ip link set` can do:
>
> ```sh
> man ip-link
> ```
>
> **Done when:** the stranger is cut off, its port has the note, and everybody else still reaches each other.

Tabs: as in step 4.

Closed hints:

> **Hint 1.** Two hosts with one address both answer. Lesson 2.5 shows how to see the two answers. Each has a hardware
> address.
>
> **Hint 2.** One of the two hardware addresses is your server's: look there. The other one is the stranger's.
>
> **Hint 3.** The table of a switch says at which port a hardware address is (lesson 4.2). If the port leads to the other switch, go on there.
>
> **Hint 4.** The manual says of the setting for the note that it is *for easy reference*. Search the page for `reference`.
>
> **Outline**
>
> 1. On desk, look at the answers to the question for 192.168.30.94.
> 2. Find out which hardware address is the stranger's.
> 3. Look for it in the table of switch-1, and then in the table of switch-2.
> 4. Turn that port off.
> 5. Find the setting for the note in the manual, and use it on this port.

| Check | Must |
|---|---|
| Those of step 4, without STP | pass |
| `port-has-note` | pass: `eth3` of switch-2 has the word as its `alias`, or as an `altname`, which the manual has too |
| `office-closes-a-cable`, `meeting-closes-a-cable` | not needed to pass. They run first, as in step 4 |
| `stranger-is-cut-off` | pass: the stranger asks for desk, and no answer gets to it. It runs last, because desk can learn the stranger's address from this question |
| `port-has-new-name` | not needed to pass; it only chooses a hint. It passes only when `eth3` is gone and an interface is called stranger |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `port-has-new-name` passes | The port itself is called stranger now, and its own name, `eth3`, is gone. Give the port its name back, on switch-2: `ip link set stranger name eth3`. The manual has another setting that adds a text and leaves the name. |
| A check of the four hosts, of their ports or of the screen's port fails | As in step 4. |
| A check of the two cables fails | A port of the two cables between the switches is off, is not in its switch, or has another name. The office needs both cables. Put this port back as it was, or choose **Reset network**. |
| `stranger-is-cut-off` fails, `port-has-note` passes | The note is on the right port, but the port still passes frames. Turn it off. |
| `stranger-is-cut-off` fails, first or second wrong Check | The stranger still gets answers. On desk, watch the ARP answers for 192.168.30.94. Two hardware addresses answer. Follow the one that is not your server's: first in the table of switch-1, then in the table of switch-2. |
| `stranger-is-cut-off` fails, later wrong Checks | The stranger is at the port `eth3` of switch-2. Turn that port off. |
| `port-has-note` fails | The stranger is cut off. The note is not there yet: the stranger's port needs the word `stranger`, and nothing else, as its note. In the manual of `ip link`, search for `reference`. |
| Any other result | The stranger is cut off, and the port has its note. But a host still gets no reply from another one. Wait ten seconds, and choose **Check** again. If that does not help, something else changed: choose **Reset network**, and do this step again. |

Passed: "**Step 5 is done.** There is one server again, and the port says why it is off."

Answer:

> On desk, two hardware addresses answer:
>
> ```sh
> tcpdump -n -c 6 arp
> ```
>
> On the server, `ip link` shows which one is the server's. On switch-1, the other one is at `eth4` or `eth5`, a cable to switch-2. On switch-2 it
> is at `eth3`:
>
> ```sh
> bridge fdb show dynamic
> ```
>
> The word for the note is `alias`. On switch-2:
>
> ```sh
> ip link set eth3 down
> ip link set eth3 alias stranger
> ```

Done: "Project done. You wired up an office, found out why hosts did not reach each other, and tracked down a stranger."

---

## Owner decisions

1. **Five steps in place of the plan's three.** The owner approved this on 2026-12-28. Steps 1 to 3 are the plan's row. Chapters 1 to 4
   teach most of that one idea at a time, so steps 4 and 5 were added: a spare cable between two switches, and a stranger who has the server's
   address.
2. **One answer only in the manual.** The last step asks for `alias`, which no lesson names. The course plans the same
   for its later projects.
3. **Links only in the hints.** A chapter task says which lessons to look at. The project does not, because choosing the idea is what the
   learner practises here. The closed hints have the links.

## The parts of the scenario

`up.sh` builds everything once: the four hosts, the two switches, the screen and the stranger. Then nothing is set up. The faults come in
pairs. `begin-N` is what changes when step N begins, and `done-N` is what the learner does in it. A learner who goes on gets only `begin-N`, on
the network as it is. After a reload, `lab-up` builds the same start from all that comes before it:

```sh
lab-up small-office done-1 begin-2 done-2 begin-3
```

For this, `lab-up` takes several faults now, in turn. The shared format is unchanged.

## Manuals panel for this project

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `ip addr` | Adds and takes away addresses. | `man ip-address` | [ip-address(8)](https://manpages.debian.org/bookworm/iproute2/ip-address.8.en.html) |
| `ip link set` | Turns an interface on or off, puts it in a switch, and more. The word for the note of step 5 is here. | `man ip-link` | [ip-link(8)](https://manpages.debian.org/bookworm/iproute2/ip-link.8.en.html) |
| `ip neigh` | Shows which hardware address goes with an IP address. | `man ip-neighbour` | [ip-neighbour(8)](https://manpages.debian.org/bookworm/iproute2/ip-neighbour.8.en.html) |
| `bridge` | Shows the ports of a switch, and its table. | `man bridge` | [bridge(8)](https://manpages.debian.org/bookworm/iproute2/bridge.8.en.html) |
| `tcpdump` | Shows the frames that a host sends and gets. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |

The course has all these pages already.

---

## The page

`site/projects/small-office/` follows the text above. `site/project.mjs` runs it, beside `lesson-form.mjs`, and the projects of the other
parts can use it: a project gives its steps, and each step its hosts, checks, hints and answer. The browser keeps how many steps have passed,
and the wrong Checks of the step that the learner is at. `contents.py` makes a part's project a link when `site/projects/` has its page.
Projects are not in the course's data, so nothing counts them, and Continue never leads to one.

`tests/small-office-browser.cjs` does all five steps in Chromium with the real hosts, at 390 px light and 1200 px dark: wrong answers and
their hints, the fix of each step, a reload, Reset network, and the row on the home page.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), built with
`spike/v86/guest/build-min.sh`, with this scenario and the new `lab-up` added to the image. This runs every command below and compares the
result:

```sh
node bench/first-network.mjs --steps ./small-office-steps.mjs
```

It has 89 expectations, and each of them held.

- **Step 1** Nothing passes at the start. Refused: `/26` in place of `/27`; both together; the laptop's address one too high.
- **Step 2** The state that step 1 leaves fails here. With the four ports in office, the printer reaches nobody, and desk and the server do not reach
  each other. With the printer's `eth0` on, only desk and the server are left. The laptop reaches the server all the time.
- **Step 3** The state that step 2 leaves fails after `begin-3`. The laptop reaches desk, and says `Network is unreachable` for the printer and the
  server. Refused: `/27` beside `/28`; `/24` beside `/28`, which reaches everybody; `/24`; no address.
- **Step 4** With one cable the hosts reach the screen, and the check still fails. With both and no STP, one question came past the laptop at least
  ten times in two seconds. Refused: one end of a cable turned off. Accepted: STP on switch-1, on switch-2, or on both, also when Check comes right after it:
  with the pings first, a host missed a reply in three of six tries, and with the wait for STP first in none. With the cable in use turned off, the screen
  replied again within 15 seconds.
- **Step 5** The state that step 4 leaves fails after `begin-5`. Two hardware addresses answer on desk. The stranger's is at `eth4` or `eth5` in
  the table of switch-1, and at `eth3` in that of switch-2. The screen has the stranger's, also when the learner goes
  straight on after a Check of step 4. Desk asks also when the learner typed the server's right address in step 2, which that step accepts. Accepted: the port turned off, or taken out of the
  switch; the note as `alias` or as `altname`. Refused: the port renamed; the note on a port that is on; the server's own port off; both cables off.
- **The build** takes about 15 seconds with one guest on this computer, against 13 for the task of chapter 4. `lab-up` with the eight faults before step
  5 gives the same start of the step.

**The manual page.** Read in the course's own set, ip-link(8): "give the device a symbolic name for easy reference", under `alias NAME`.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- Nothing was run on a real phone. No learner has tried the text.
