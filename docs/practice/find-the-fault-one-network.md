# The practice page of Part 1: Find the fault, in one network

An optional page at the end of Part 1, and the learner's first practice page. One network on a farm, with its whole plan in view, is broken by one of 12
faults. The page says only what does not work. How a practice page works stands in [find-the-fault.md](find-the-fault.md): Check, Hint, the answer, Another fault, and what the browser
keeps. This document has what is different here.

| What | Where |
|---|---|
| The page | `site/practice/find-the-fault-one-network/`, id `practice-1` |
| The network | `scenarios/practice-one-network` |
| The proof in the guest | `spike/v86/bench/find-the-fault-one-network-steps.mjs` |
| The browser test | `tests/find-the-fault-one-network-browser.cjs`, port 8210 |

**Relies on:** chapters 1 to 4, and nothing else. No routers, names, firewalls or programs. The texts of the faults are in `practice-faults.mjs` of the page, and all others in its `index.html`.

## The network

```text
 pc 10.6.8.10    disk 10.6.8.126    (guest room)
      |               |                  |
    eth0            eth1               eth4
 [ switch-1, in the house: farm, and guests for eth4 ]
    eth2            eth3
      |               :  the spare cable, off
    eth0            eth1
 [ switch-2, in the barn: farm                       ]
    eth2            eth3               eth4
      |               |                  |
 camera .30       scales .20          pump .40
```

The farm is 10.6.8.0/25. The network is small enough to see as a whole, and has four things that the points of checking need:

- **Two switches,** so that a fault can cut off a whole building, and the learner asks what its hosts share.
- **A second switch in one box,** guests, so that a port can be in the wrong one (4.1).
- **A spare cable** that the plan has off, so that a loop is a fault that the plan shows (4.4).
- **A prefix of `/25`,** so that an address can be outside the network, or the last one in it, while its first three numbers look right.

The story: a pc in the house shows the camera and the scales in the barn, and starts a pump. A small computer called disk keeps the pictures and the weights. The hosts only answer pings. The page says that
a ping is the test, and nothing pretends to be more.

## How the page teaches the way of working

This page comes before the one of Part 2, so it explains more. **How to look for a fault** has six steps: see it for yourself, find out who else has the trouble, read what ping says, compare with the
plan, change one thing, choose Check. Two closed parts belong to it: an example with a fault that is not on the page (a cable that is out), and the commands of chapters 1 to 4, sorted by looking and
changing. The order of checking has four points, each with its lessons:

| Point | When it is good | When it is not |
|---|---|---|
| Link | Every interface and every port that should be on is on. | One interface or port is off, and the plan says that it is on. |
| Address | Every host has its address with its prefix, and no other. | One host has another address or another prefix than the plan says, or one too many. |
| Hardware address | Nobody has typed a wrong hardware address on any host. | Somebody has typed a wrong hardware address on one host. |
| Switch | Every port is in its switch and passes on what it should, and there is no loop. | Something about the two switches is not as the plan says. |

## The faults

| Fault | Point | Lesson | What somebody says |
|---|---|---|---|
| `scales-off` The interface of the scales was off | link | 1.4 | I put a bag on the scales in the barn, and the pc shows no weight. The pump works. |
| `barn-cut` The port of switch-1 for the cable to the barn was off | link | 1.4 | Nothing from the barn gets to the house: no picture, no weight, and the pump does not start. |
| `pump-moved` The pump had another address | address | 1.2 | I choose Start on the pc, and the pump does not start. The camera and the scales work. |
| `camera-outside` The camera had an address outside the network | address | 3.2 | The camera in the barn gives no picture, neither on the pc nor on the disk. The scales and the pump work. |
| `disk-last` The disk had the last address of the network | address | 3.3 | The disk does not work. The pc cannot open the old pictures, and no new pictures or weights are kept. The pc still shows the camera. |
| `pc-prefix` The pc had the prefix /26 | address | 3.1 | On the pc, I cannot open the old pictures on the disk. But the camera still sends new ones to the disk, and the pc shows the camera, too. |
| `scales-twin` The scales had the camera’s address | address | 2.5 | I put a bag on the scales in the barn, and the pc shows no weight. The pump works. |
| `pc-old-entry` The pc had a wrong hardware address for the camera | hardware address | 2.3 | The pc does not show the camera. But the camera still sends its pictures to the disk, and I can open them there. |
| `pump-wrong-entry` The pump had a wrong hardware address for the pc | hardware address | 2.4 | I choose Start on the pc, and the pump does not start. The camera and the scales work. |
| `disk-on-guests` The disk’s port was in the wrong switch | switch | 4.1 | The disk does not work. The pc cannot open the old pictures, and no new pictures or weights are kept. The pc still shows the camera. |
| `pump-not-asked` The pump’s port got no broadcasts | switch | 4.3 | I choose Start on the pc, and the pump does not start. The camera and the scales work. |
| `spare-on` The spare cable was on, and made a loop | switch | 4.4 | Much of what the barn sends does not get to the house. The picture stops again and again, weights get lost, and the pump often does not start. |

### The interface of the scales was off

`scales-off`, link, lesson 1.4. Fails with it: `scales-reach-disk`, `disk-reaches-scales`, `pc-reaches-scales`, `scales-link`. All other checks pass.

> I put a bag on the scales in the barn, and the pc shows no weight. The pump works.

- **The last hint:** On the scales, `eth0` has no `UP` between `<` and `>`. Which command turns an interface on?
- **A short way to find it:**
  1. The pc reaches everybody but the scales. A ping to 10.6.8.20 says *Destination Host Unreachable*: nobody answers for this address.
  2. So look at the scales first. *ip link* there shows `eth0` without `UP`. Somebody turned it off.
- **Its mend:** scales: `ip link set eth0 up`
- **Another one that passes:** scales: `ip link set dev eth0 up`; pc: `ip neigh del 10.6.8.20 dev eth0`
- **Refused:** switch-2: `ip link set eth3 down`; switch-2: `ip link set eth3 up`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** switch-2: `ip link set eth3 down`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The port of switch-1 for the cable to the barn was off

`barn-cut`, link, lesson 1.4. Fails with it: `camera-reaches-disk`, `scales-reach-disk`, `pump-reaches-pc`, `disk-reaches-camera`, `disk-reaches-scales`, `pc-reaches-camera`, `pc-reaches-scales`, `pc-reaches-pump`, `switch-1-link`. All other checks pass.

> Nothing from the barn gets to the house: no picture, no weight, and the pump does not start.

- **The last hint:** On switch-1, `eth2` has no `UP` between `<` and `>`. It is the port of the cable to the barn. Turn it on.
- **A short way to find it:**
  1. The pc reaches the disk, and nobody in the barn. In the barn, the camera reaches the scales and the pump.
  2. So all hosts are well, and the fault is in what they share: the cable between the switches.
  3. *bridge link* on switch-1 shows `eth2` without `UP`. This port was turned off.
- **Its mend:** switch-1: `ip link set eth2 up`
- **Another one that passes:** switch-1: `ip link set eth3 down`; switch-1: `ip link set dev eth2 up`
- **Refused:** switch-1: `ip link set eth3 up`; switch-2: `ip link set eth1 up`. Hint: The barn works again, over the spare cable. But the first cable is still off, and the plan has it on. Turn off the spare cable again, and mend the first one.
- **Refused:** switch-1: `ip link set eth2 up`; switch-1: `ip link set eth4 down`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** switch-2: `ip link set eth0 down`; switch-2: `ip link set eth0 up`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The pump had another address

`pump-moved`, address, lesson 1.2. Fails with it: `pc-reaches-pump`, `pump-address`. All other checks pass.

> I choose Start on the pc, and the pump does not start. The camera and the scales work.

- **The last hint:** The pump has 10.6.8.4, and the plan says 10.6.8.40. Give it the right address, and take the other one away.
- **A short way to find it:**
  1. A ping from the pc to the pump says *Destination Host Unreachable*: nobody answers for 10.6.8.40.
  2. The pump’s `eth0` is on, so look at its address: *ip addr* shows 10.6.8.4. The last digit is missing.
- **Its mend:** pump: `ip addr add 10.6.8.40/25 dev eth0`; pump: `ip addr del 10.6.8.4/25 dev eth0`
- **Another one that passes:** pump: `ip addr del 10.6.8.4/25 dev eth0`; pump: `ip addr add 10.6.8.40/25 dev eth0`
- **Refused:** pump: `ip addr add 10.6.8.40/25 dev eth0`. Hint: The pump has 10.6.8.40/25 now. But it still has another address beside it. Take that one away.
- **Refused:** pump: `ip addr add 10.6.8.40 dev eth0`. Hint: The pump has 10.6.8.40, but not with `/25`, or not only. Without a number after the slash, Linux takes `/32`. Take the address with the other prefix away, and see that 10.6.8.40 is there with `/25`.
- **Refused:** pump: `ip addr del 10.6.8.4/25 dev eth0`. Hint: The address that came with the fault is gone. But the pump does not have 10.6.8.40/25 yet.

### The camera had an address outside the network

`camera-outside`, address, lesson 3.2. Fails with it: `camera-reaches-disk`, `disk-reaches-camera`, `pc-reaches-camera`, `camera-address`. All other checks pass.

> The camera in the barn gives no picture, neither on the pc nor on the disk. The scales and the pump work.

- **The last hint:** The camera has 10.6.8.130, and the network ends at 10.6.8.127. The plan says 10.6.8.30. Give the camera this address, and take the other one away.
- **A short way to find it:**
  1. A ping from the pc to the camera says *Destination Host Unreachable*. From the camera to the pc, it says *Network is unreachable*: for the camera, the pc is not local.
  2. *ip addr* on the camera shows 10.6.8.130/25. A `/25` has 128 addresses, so this network ends at 10.6.8.127, and the camera is in the next one.
- **Its mend:** camera: `ip addr add 10.6.8.30/25 dev eth0`; camera: `ip addr del 10.6.8.130/25 dev eth0`
- **Another one that passes:** camera: `ip addr flush dev eth0`; camera: `ip addr add 10.6.8.30/25 dev eth0`
- **Refused:** camera: `ip addr add 10.6.8.30/25 dev eth0`. Hint: The camera has 10.6.8.30/25 now. But it still has another address beside it. Take that one away.
- **Refused:** camera: `ip addr flush dev eth0`; camera: `ip addr add 10.6.8.130/24 dev eth0`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** camera: `ip addr add 10.6.8.30 dev eth0`. Hint: The camera has 10.6.8.30, but not with `/25`, or not only. Without a number after the slash, Linux takes `/32`. Take the address with the other prefix away, and see that 10.6.8.30 is there with `/25`.

### The disk had the last address of the network

`disk-last`, address, lesson 3.3. Fails with it: `camera-reaches-disk`, `scales-reach-disk`, `pc-reaches-disk`, `disk-address`. All other checks pass.

> The disk does not work. The pc cannot open the old pictures, and no new pictures or weights are kept. The pc still shows the camera.

- **The last hint:** The disk has 10.6.8.127. That is the last address of the network, and it is not for a host. The plan says 10.6.8.126. Give the disk this address, and take the other one away.
- **A short way to find it:**
  1. A ping from the pc to the disk says *Destination Host Unreachable*: nobody answers for 10.6.8.126.
  2. The disk’s `eth0` is on, and *ip addr* shows 10.6.8.127. It is the last one of the 128 addresses of the network, which means every host. So no host can have it for itself.
- **Its mend:** disk: `ip addr add 10.6.8.126/25 dev eth0`; disk: `ip addr del 10.6.8.127/25 dev eth0`
- **Another one that passes:** disk: `ip addr del 10.6.8.127/25 dev eth0`; disk: `ip addr add 10.6.8.126/25 dev eth0`
- **Refused:** disk: `ip addr add 10.6.8.126/25 dev eth0`. Hint: The disk has 10.6.8.126/25 now. But it still has another address beside it. Take that one away.
- **Refused:** disk: `ip addr del 10.6.8.127/25 dev eth0`; disk: `ip addr add 10.6.8.125/25 dev eth0`. Hint: The address that came with the fault is gone. But the disk does not have 10.6.8.126/25 yet.
- **Refused:** disk: `ip addr add 10.6.8.126 dev eth0`. Hint: The disk has 10.6.8.126, but not with `/25`, or not only. Without a number after the slash, Linux takes `/32`. Take the address with the other prefix away, and see that 10.6.8.126 is there with `/25`.

### The pc had the prefix /26

`pc-prefix`, address, lesson 3.1. Fails with it: `pc-reaches-disk`, `pc-address`. All other checks pass.

> On the pc, I cannot open the old pictures on the disk. But the camera still sends new ones to the disk, and the pc shows the camera, too.

- **The last hint:** The pc has `/26`. So its network ends at 10.6.8.63 for it, and the disk with 10.6.8.126 is not local. Give the pc its address with `/25`, and take the one with `/26` away.
- **A short way to find it:**
  1. A ping from the pc to the disk says *Network is unreachable*. So the pc sends nothing: for the pc, the disk is not local. The camera reaches the disk.
  2. *ip addr* on the pc shows `/26`. That makes a network of 64 addresses, which ends at 10.6.8.63. The camera, the scales and the pump are inside, and the disk is not.
- **Its mend:** pc: `ip addr add 10.6.8.10/25 dev eth0`; pc: `ip addr del 10.6.8.10/26 dev eth0`
- **Another one that passes:** pc: `ip addr del 10.6.8.10/26 dev eth0`; pc: `ip addr add 10.6.8.10/25 dev eth0`
- **Refused:** pc: `ip addr add 10.6.8.10/25 dev eth0`. Hint: The pc has 10.6.8.10/25 now. But it still has another address beside it, or the same one with another prefix. Take that one away.
- **Refused:** pc: `ip addr del 10.6.8.10/26 dev eth0`; pc: `ip addr add 10.6.8.10 dev eth0`. Hint: The address with `/26` is gone. But the pc does not have 10.6.8.10/25 yet. Without a number after the slash, Linux takes `/32`.
- **Refused:** disk: `ip addr add 10.6.8.60/25 dev eth0`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The scales had the camera’s address

`scales-twin`, address, lesson 2.5. Fails with it: `disk-reaches-scales`, `pc-reaches-scales`, `scales-address`. All other checks pass.

> I put a bag on the scales in the barn, and the pc shows no weight. The pump works.

- **The last hint:** The scales have 10.6.8.30. That is the camera’s address, so two hosts have it now, and nobody has 10.6.8.20. Give the scales their own address, and take the camera’s away.
- **A short way to find it:**
  1. A ping from the pc to the scales says *Destination Host Unreachable*: nobody answers for 10.6.8.20.
  2. The scales’ `eth0` is on, and *ip addr* shows 10.6.8.30. The plan gives this address to the camera. So two hosts answer for it, and a reply from 10.6.8.30 can come from the wrong one.
- **Its mend:** scales: `ip addr add 10.6.8.20/25 dev eth0`; scales: `ip addr del 10.6.8.30/25 dev eth0`
- **Another one that passes:** scales: `ip addr del 10.6.8.30/25 dev eth0`; scales: `ip addr add 10.6.8.20/25 dev eth0`
- **Refused:** scales: `ip addr add 10.6.8.20/25 dev eth0`. Hint: The scales have their own address now. But they still have the camera’s, too, so both answer for 10.6.8.30. Take it away from the scales.
- **Refused:** scales: `ip addr flush dev eth0`; scales: `ip addr add 10.6.8.21/25 dev eth0`; scales: `ip addr add 10.6.8.20/25 dev eth0`. Hint: The scales have 10.6.8.20/25 now. But they still have another address beside it. Take that one away.
- **Refused:** scales: `ip addr add 10.6.8.20 dev eth0`. Hint: The scales have 10.6.8.20, but not with `/25`, or not only. Without a number after the slash, Linux takes `/32`. Take the address with the other prefix away, and see that 10.6.8.20 is there with `/25`.
- **Refused:** scales: `ip addr del 10.6.8.30/25 dev eth0`. Hint: The camera’s address is gone from the scales. But the scales do not have 10.6.8.20/25 yet.
- **Refused:** camera: `ip addr del 10.6.8.30/25 dev eth0`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The pc had a wrong hardware address for the camera

`pc-old-entry`, hardware address, lesson 2.3. Fails with it: `pc-reaches-camera`, `pc-entries`. All other checks pass.

> The pc does not show the camera. But the camera still sends its pictures to the disk, and I can open them there.

- **The last hint:** On the pc, *ip neigh* shows an entry for 10.6.8.30 with the word `PERMANENT`. Somebody typed it, and it is not the hardware address of the camera. Take the entry away.
- **A short way to find it:**
  1. A ping from the pc to the camera gets no reply, and no message either. From the disk the same ping works, so the camera is well.
  2. *ip neigh* on the pc has an entry for 10.6.8.30 that ends in `PERMANENT`. The camera’s *ip link* shows another hardware address.
- **Its mend:** pc: `ip neigh del 10.6.8.30 dev eth0`
- **Another one that passes:** pc: `ip link set eth0 down`; pc: `ip link set eth0 up`
- **Refused:** camera: `ip addr add 10.6.8.31/25 dev eth0`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The pump had a wrong hardware address for the pc

`pump-wrong-entry`, hardware address, lesson 2.4. Fails with it: `pump-reaches-pc`, `pc-reaches-pump`, `pump-entries`. All other checks pass.

> I choose Start on the pc, and the pump does not start. The camera and the scales work.

- **The last hint:** On the pump, *ip neigh* shows an entry for the pc, 10.6.8.10, with the word `PERMANENT`. The hardware address in it is the camera’s, so the camera gets the replies. Take the entry away, on the pump.
- **A short way to find it:**
  1. A ping from the pc to the pump gets no reply, and no message either. The list of the pc has the right hardware address for the pump.
  2. So the question gets there, and the reply gets lost. Look at the other end: on the pump, *ip neigh* has an entry for 10.6.8.10 that ends in `PERMANENT`.
  3. The pc’s *ip link* shows another hardware address. The one in the entry is the camera’s.
- **Its mend:** pump: `ip neigh del 10.6.8.10 dev eth0`
- **Another one that passes:** pump: `ip link set eth0 down`; pump: `ip link set eth0 up`
- **Refused:** pc: `ip neigh del 10.6.8.40 dev eth0`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The disk’s port was in the wrong switch

`disk-on-guests`, switch, lesson 4.1. Fails with it: `camera-reaches-disk`, `scales-reach-disk`, `disk-reaches-camera`, `disk-reaches-scales`, `pc-reaches-disk`, `switch-1-ports`. All other checks pass.

> The disk does not work. The pc cannot open the old pictures, and no new pictures or weights are kept. The pc still shows the camera.

- **The last hint:** On switch-1, the disk’s port, `eth1`, is in the switch guests. It belongs in the switch farm.
- **A short way to find it:**
  1. The disk reaches nobody, and nobody reaches the disk. Its `eth0` is on, its address is right, and its list has no typed entry.
  2. So look at its port. *bridge link* on switch-1 shows the switch guests after `master` in the line of `eth1`, and the plan says farm.
- **Its mend:** switch-1: `ip link set eth1 master farm`
- **Another one that passes:** switch-1: `ip link set eth1 nomaster`; switch-1: `ip link set eth1 master farm`
- **Refused:** switch-1: `ip link set eth0 master guests`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** switch-1: `ip link set eth1 nomaster`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The pump’s port got no broadcasts

`pump-not-asked`, switch, lesson 4.3. Fails with it: `pc-reaches-pump`, `switch-2-settings`. All other checks pass.

> I choose Start on the pc, and the pump does not start. The camera and the scales work.

- **The last hint:** On switch-2, the pump’s port, `eth4`, has the setting `bcast_flood` off. So no question for the pump gets there. Turn this setting on.
- **A short way to find it:**
  1. A ping from the pc to the pump says *Destination Host Unreachable*. But a ping from the pump to the pc works.
  2. So frames get through in both directions, and only the pc’s question gets no answer. The question is a broadcast.
  3. *bridge -d link* on switch-2 shows `bcast_flood` as off for `eth4`, the pump’s port, and as on for the others.
- **Its mend:** switch-2: `bridge link set dev eth4 bcast_flood on`
- **Another one that passes:** switch-2: `ip link set eth4 nomaster`; switch-2: `ip link set eth4 master farm`
- **Refused:** pump: `ping -c 1 10.6.8.10`; pc: `ping -c 1 10.6.8.40`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** switch-1: `bridge link set dev eth0 bcast_flood off`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The spare cable was on, and made a loop

`spare-on`, switch, lesson 4.4. Fails with it: `camera-reaches-disk`, `scales-reach-disk`, `pump-reaches-pc`, `disk-reaches-camera`, `disk-reaches-scales`, `pc-reaches-camera`, `pc-reaches-scales`, `pc-reaches-pump`, `no-loop`. By chance: `pc-reaches-disk`. All other checks pass.

> Much of what the barn sends does not get to the house. The picture stops again and again, weights get lost, and the pump often does not start.

- **The last hint:** Both cables between the switches are on, so each question goes round in a circle. The plan has the spare cable off. Turn off one of its ports: `eth3` on switch-1, or `eth1` on switch-2.
- **A short way to find it:**
  1. Many pings from the pc to the barn get lost, whichever host they are for, and even a ping to the disk can get lost. So the fault is in what they all share: the switches and their cables.
  2. *tcpdump -n -c 20 arp* on the pc shows the same questions again and again, many times a second. A broadcast goes round in a loop.
  3. *bridge link* on switch-1 shows `eth3` with `UP`. That is the port of the spare cable, and the plan has it off.
- **Its mend:** switch-1: `ip link set eth3 down`
- **Another one that passes:** switch-2: `ip link set farm type bridge stp_state 1`
- **Refused:** switch-1: `ip link set eth2 down`. Hint: The loop is gone. But the first cable is off at switch-1, and the plan has it on. Turn off the spare cable first, if it is still on, and then turn the first one on again.
- **Refused:** switch-2: `ip link set eth0 down`. Hint: The loop is gone. But the first cable is off at switch-2, and the plan has it on. Turn off the spare cable first, if it is still on, and then turn the first one on again.
- **Refused:** switch-2: `bridge link set dev eth1 bcast_flood off`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** switch-1: `ip link set eth3 master guests`. No hint of its own: the page lists what does not work, and what the learner has changed.

## Decisions

1. **A farm.** The project of Part 1 is a small office, and the page of Part 2 a firm that sells bikes.
2. **The plan is the measure,** as on the page of Part 2. So an address that is too much is refused, although lessons 1.2 and 3.1 let one stay. The page says so in a hint of its own.
3. **The loop can be ended in more than one way.** One port of the spare cable off is the plan. STP on is right too, on either switch or on both, because 4.4 teaches both. When the first cable is turned off in place of the spare one, everybody is reached,
   but the plan has that cable on, so Check refuses it with a hint. A port of the spare cable may also be taken out of its switch, as in 4.4, but not put in guests.
4. **The loop is not left to chance.** While questions go round, the switches learn the wrong port for everybody, and many replies get lost, but not all: in the guest, 0 to 3 of 6 came. So people say that much gets lost, and a check sends five
   pings, of which none may be missing. Between the pc and the disk, which are on one switch, more get through, so that check is not among those that the fault has to break. The questions themselves have a queue of their own in the slow cables.
   In the first version they shared one with the replies that go round, and in one of six looks the replies had pushed all of them out: tcpdump on the pc then showed nothing.
5. **An interface here does not notice that the other end is off.** Each cable of the lab is a bridge outside the hosts, so `ip link` on a host says `LOWER_UP` while its port is off. Lesson 1.4 says of real cables that they show `NO-CARRIER`. The page
   says this under Link, and asks to look at both ends.
6. **Every reply in a Check is a new question.** Each host first forgets the hardware addresses that it has learned. Else the fault without broadcasts would be gone for a while after the pump has pinged the pc. For the same reason the checks run one after the
   other, and those of the pc come last. A check sends five pings, and each must be answered.
   Each host forgets again after it. Else the pump would still know the pc after a Check, and send its next ping without a question. The pc, which cannot ask for the pump, would then not learn where the reply goes, and the way to find this fault would not work.
7. **A typed entry that is right is accepted.** Only one with a wrong hardware address is a fault, as in 2.3. The hosts have fixed hardware addresses, so the check compares, and does not have to guess from a ping.
8. **Two hosts with one address (2.5) without chance.** The scales have the camera's address in place of their own. That nobody has 10.6.8.20 is the same each time. Who answers for 10.6.8.30 is not, so no text depends on it.
9. **The cables between the buildings are slow,** 100 ms at each end, as in chapter 4, so that a loop does not fill the processor of a phone. A ping to the other building takes at least 200 ms, and the plan says that this is no fault.
10. **Left out:** a cable that is out (`NO-CARRIER`), because nobody can put it in from a terminal. It is the page's example. A computer that should not be there (4.2), because that is the last step of the project. A server behind a router (3.4), because there is no router.
11. **`bridge fdb show dynamic` stands among the commands,** and no fault needs it. It shows where a host is, as in 4.2.

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), on the site's own machine, with this scenario. In `spike/v86`:

```sh
node bench/first-network.mjs --steps ./find-the-fault-one-network-steps.mjs
```

The file has 291 expectations. In the last full run, all held but one: it expected more of a camera with 10.6.8.30/32 beside the wrong address than that camera can reach. The expectation was corrected, and its section run again. The section of the
loop ran four times with the final network, and held each time. For every fault the file proves:

- the fault makes the listed checks fail, and all others pass;
- what the short way to find it says, as far as a command shows it;
- each refused mend above gives the listed result, and the page has the hint above for it. No such hint fits before the learner has changed anything;
- the page's mend and another one pass every check.

It also proves that every host is back to the plan after a learner has changed much, and that a build with a fault gives the same as the fault on a network that runs.

`tests/find-the-fault-one-network-browser.cjs` goes through every fault once on the page, half of them at 390 px light and half at 1200 px dark. It passed alone (9 minutes on four processors), and with the browser's processor at a third of its speed, beside
the browsers of the page of Part 2 and another guest (36 minutes).

What the guest taught:

- After a Check, the pump still knew the pc. Its next ping went out without a question, and got no reply. So the hosts forget again after each check.
- In the loop, replies could push the questions out of the slow queue. See decision 4.
- A camera with an address outside the network, and the right one with `/32` beside it, reaches nobody.

**Not verified**

- Nothing was run on a real phone. No learner has tried the page.
- Real switches and cables: there, an interface usually notices that the other end is off.
