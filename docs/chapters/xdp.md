# Chapter 31: Dropping packets early with XDP

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 30](ebpf-observe.md). The networks are scenarios in the shared format, in `scenarios/xdp-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** chapter 30 (an eBPF program, its hook, the verifier, a map with *key* and *value*, `bpftool map dump name MAP`), and on ping and its output (1.2), `ip link` and its words (1.1, 1.3, 1.4), tcpdump with `-n` and `-c` (2.2, 2.4), ARP (2.3), `ping -W 1` (5.5), ICMP messages (7.1) and *Frag needed* (7.3, 7.4), a firewall with its table, chain and rule, and `nft list ruleset` (7.4, 10.1),
a router that puts its own address into packets (9.1), `tcpdump -i any` and `ip saddr` (9.2), *hook input* (10.1), and the list of conversations (10.3). It relies on nothing of chapters 11 to 29.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 31.1 A ping from the cafe | Yes, 3 choices | A program for the packets that come in does not touch what this host asks for itself | The program is at the wrong one of two interfaces |
| 31.2 One more address | Yes, 3 choices | A program reads its list once, when it is loaded | The address is in the map back to front |
| 31.3 Two visitors | Yes, 3 choices | tcpdump sees every packet that arrives, or none that is dropped | A customer whom the firewall accepts is in the map too |
| Chapter 31 task | No (checked task) | — | One of four hosts sends far too much, and nothing stops it |

Commands this chapter teaches, in order: `ip link set dev INTERFACE xdp obj FILE sec xdp`, `ip link set dev INTERFACE xdp off` (31.1), `bpftool map update name MAP key … value …`, `bpftool map delete name MAP key …` (31.2). 31.3 has no new command. The option of the task's manual question is `-force`.
New words: **XDP**, **verdict** (31.1). In a closed list: *driver*, *xdpgeneric* (31.1). In the lists of nft: `counter` with *packets* and *bytes* (31.3).
New messages: *XDP program already attached* and *Native and generic XDP can't be active at the same time* (31.1), *expected key or value*, *key expected 4 bytes*, *error parsing byte*, *delete failed: No such file or directory* and *several maps match this handle* (31.2).

The programs, in `spike/v86/guest/bpf/`, with the source beside each of them on every host:

| Program | File | Map | What it drops |
|---|---|---|---|
| `no_icmp` | `/srv/no-icmp.o` | none | every ICMP packet |
| `drop_blocked` | `/srv/blocked.o` | *blocked*: address, and number of packets *dropped* | every IPv4 packet whose sender is in the map |

Each lesson's idea in one sentence:

- **31.1** An XDP program gives a verdict on each packet that comes in at its interface, and looks at nothing but that packet.
- **31.2** The program asks its map again for each packet, so a change of the map works at once.
- **31.3** XDP comes before tcpdump and nft, so what it drops, neither of them sees.

How to read this draft: quoted text (`>`) is what the learner reads. Hints are tried from the top, and the first one that fits is shown. In the hint table a command stands inside the sentence to save space; on the page it gets a block of its own.

**The machine is the same as for every other chapter.** The pages load bpftool and the programs in the way of chapter 30 (`site/bpf-tools/`), which has two more programs now.

---

## 31.1 A ping from the cafe

### The example network (scenario `xdp-no-pings`, no fault)

```text
pc ──── lan ──── cafe
10.0.1.10        10.0.1.80
                 no_icmp, at eth0
```

Picture: yes.

Text before the choices:

> In chapter 30, programs in the kernel looked at packets and counted them. This one also decides what happens to them.
>
> The program is called `no_icmp`. It is attached on the cafe, at eth0, for the packets that come in. When a packet carries ICMP, the program drops it. All others go on.
>
> The pc has no such program, and answers pings as usual. Now the cafe pings the pc three times. The option `-W` makes ping wait one second at most for an answer.

The command, on cafe:

```sh
ping -c 3 -W 1 10.0.1.10
```

### Prediction

**What does ping on the cafe say at the end?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | 3 received | "The program is for packets that come in, and these pings go out." |
| B (answer) | 0 received | — |
| C | An error, *Operation not permitted* | "Where ICMP is dropped, the kernel does not let ping send at all." |

Feedback after the run:

- **A:** Not right. The three pings did go out, and the pc answered each of them. But an answer is a packet that comes in at eth0, and it carries ICMP too. The program dropped all three.
- **B:** Right. The three pings went out, and the pc answered. But the answers come in at eth0, and they carry ICMP too. The program dropped all three.
- **C:** Not right. The program is only for packets that come in, so it did not stop ping from sending. The pc answered. But the answers come in at eth0, they carry ICMP too, and the program dropped all three.
- **No guess:** Answer: B. The three pings went out, and the pc answered. But the answers come in at eth0, and they carry ICMP too. The program dropped all three.

### What happened

Output (verified):

```text
PING 10.0.1.10 (10.0.1.10) 56(84) bytes of data.

--- 10.0.1.10 ping statistics ---
3 packets transmitted, 0 received, 100% packet loss, time 2032ms
```

> **An answer comes in too**
>
> | Packet | At eth0 of the cafe | What the program does |
> |---|---|---|
> | The question | goes out | It does not run: it is only for packets that come in. |
> | The answer of the pc | comes in | It runs, finds ICMP, and drops the packet. |
>
> The program does not know that the cafe has asked for this answer. It looks at one packet, decides, and forgets it. A firewall can keep a list of conversations, as in 10.3. This program has nothing like that.
>
> **XDP: the hook at the interface**
>
> The hook of this program is called **XDP**, short for *eXpress Data Path*. It is for packets that come in, and it is the first place in the kernel where a program can look at them.
>
> For each packet, the program gives back its **verdict**:
>
> | Verdict | What happens |
> |---|---|
> | `XDP_PASS` | The packet goes on its way through the kernel. |
> | `XDP_DROP` | The packet ends here. Nobody is told, so the sender hears nothing. |
>
> There are a few others, which this chapter does not need.
>
> **Put it there, and take it away**
>
> This command loaded the program and attached it, in one step:
>
> ```sh
> ip link set dev eth0 xdp obj /srv/no-icmp.o sec xdp
> ```
>
> | Word | Meaning |
> |---|---|
> | *xdp* | The hook. |
> | *obj* | The file with the program. |
> | *sec xdp* | The part of the file that has the program. Programs for this hook usually stand in a part with this name. |
>
> This shows whether an interface has a program:
>
> ```sh
> ip link show dev eth0
> ```
>
> When it has one, the last line begins with *prog/xdp* and has the name of the program. And this takes the program away:
>
> ```sh
> ip link set dev eth0 xdp off
> ```
>
> **Watch for**
>
> ICMP is more than ping. A router also uses it to say that a packet is too big (7.4). A host with this program does not hear that either, so some connections would get stuck. Dropping only the questions of ping would be safer.
>
> Remember: An XDP program gives a verdict on each packet that comes in at its interface, and looks at nothing but that packet.

> **Show the program** (closed on the page)
>
> This is the part that decides. The whole file is `/srv/no-icmp.c` on each host.
>
> ```c
> SEC("xdp")
> int no_icmp(struct xdp_md *packet)
> {
>   void *start =
>     (void *)(long)packet->data;
>   void *end =
>     (void *)(long)packet->data_end;
>   struct ethhdr *eth = start;
>   struct iphdr *ip =
>     start + sizeof *eth;
>
>   if ((void *)(ip + 1) > end)
>     return XDP_PASS;
>   if (eth->h_proto !=
>       bpf_htons(ETH_P_IP))
>     return XDP_PASS;
>
>   if (ip->protocol == IPPROTO_ICMP)
>     return XDP_DROP;
>   return XDP_PASS;
> }
> ```
>
> | Word | Meaning |
> |---|---|
> | `SEC` | The part of the file that this program goes into. The command names it with *sec xdp*. |
> | `start`, `end` | Where the bytes of the packet begin and end. |
> | `eth`, `ip` | The Ethernet header, and the IPv4 header after it. |
> | *ip + 1* | The end of the IPv4 header. A packet that is too short for it goes on. Without this line, the verifier would not take the program: it could read bytes that are not there. |
> | `h_proto` | What the Ethernet frame carries. When it is not IPv4, such as ARP, the packet goes on. |

> **What do all the other words mean?** (closed on the page)
>
> For an interface with an XDP program, `ip` prints these words:
>
> | Word | Meaning |
> |---|---|
> | *xdp*, after *mtu 1500* | There is a program at this interface, and its driver runs it. The driver is the part of the kernel for one kind of network card. |
> | *xdpgeneric* | Stands there in place of *xdp* when the driver cannot do that. Then the kernel runs the program itself, a little later. You can also write this word in the command, in place of *xdp*. Then it needs the same word to take the program away: with *xdp off*, it stays, and `ip` does not say so. |
> | *prog/xdp id 30* | The number that the kernel gave to the program. |
> | *name no_icmp* | The name of the program. |
> | *tag* | A fingerprint of the program. The same program has the same tag. |
> | *eth0@if23*, *link-netnsid 0* | The cables of this lab are made of software. This is the other end of the cable. |
> | *mode DEFAULT* | A setting that this chapter does not need. |
> | the other words | *UP* and *LOWER_UP* are in 1.4, and *lo* is the host itself (1.3). The rest is in the closed list of 1.1. |
>
> When something does not work:
>
> | Word | Meaning |
> |---|---|
> | *XDP program already attached* | An interface has room for one XDP program. Take the old one away first. |
> | *Native and generic XDP can't be active at the same time* | The old program was loaded with the other one of the two words, *xdp* and *xdpgeneric*. Take it away with the word that it was loaded with. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the cafe, look at the interface. Its last line names the program:
>
>    ```sh
>    ip link show dev eth0
>    ```
>
>    The closed list above explains the words, or says where they are.
> 2. Take the program away:
>
>    ```sh
>    ip link set dev eth0 xdp off
>    ```
> 3. Ping the pc again. Now all three answers come:
>
>    ```sh
>    ping -c 3 -W 1 10.0.1.10
>    ```
> 4. Put the program back:
>
>    ```sh
>    ip link set dev eth0 xdp obj /srv/no-icmp.o sec xdp
>    ```
> 5. On the pc, ping the cafe. This time the question is the packet that is dropped:
>
>    ```sh
>    ping -c 3 -W 1 10.0.1.80
>    ```

For the reviewer: The page puts the program back before each run of the example, so a second run prints the same after step 2 too.

### Fix the network and check it (scenario `xdp-wrong-side`, fault `at-the-staff-side`)

```text
passer ──── street ──── library ──── staff ──── desk
10.7.1.66       10.7.1.1   10.7.2.1       10.7.2.20
                    eth0   eth1
```

> A library with a web page. Its eth0 is on the side of the street, and its eth1 on the side of the staff. People in the street send it far too many pings, so it got the program `no_icmp`. But now the pc at the desk gets no answers, and the passer in the street still gets them.
>
> **Should work:** the desk gets answers from the library, and pings from the street get none. The street still gets the page.
>
> 1. On the desk, ping the library:
>
>    ```sh
>    ping -c 2 -W 1 10.7.2.1
>    ```
> 2. On the passer, do the same from the street:
>
>    ```sh
>    ping -c 2 -W 1 10.7.1.1
>    ```
> 3. On the library, look at all its interfaces:
>
>    ```sh
>    ip link show
>    ```
> 4. On the library, mend it. Step 3 of this lesson has the two commands. The file is `/srv/no-icmp.o`.
>
> Then choose **Check**.

The terminal starts on library. Its other tabs are desk and passer.

| Check | Must |
|---|---|
| `staff-gets-answers`, `street-gets-none`, `street-gets-the-page`, `nothing-at-the-passer` | pass |
| `program-at-the-street`, `program-at-the-staff`, `other-at-the-street`, `other-at-the-staff` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `street-gets-the-page` fails | The street does not get the page of the library any more, and at first it did. Choose **Reset network**, and change only where the program is attached. |
| `nothing-at-the-passer` fails | There is a program at eth0 of the passer now, and it does not belong there. Work only on the library, and take this one away on the passer. If you loaded it with *xdpgeneric*, use that word here too: `ip link set dev eth0 xdp off` |
| `other-at-the-street` or `other-at-the-staff` passes | One of the interfaces has another program now, `drop_blocked`. Take it away there, and use the file `/srv/no-icmp.o`. This shows which interface it is: `ip link show` |
| `program-at-the-street` and `program-at-the-staff` pass | The program is on the side of the street now. But it is still on the side of the staff too. Take it away there. If you loaded it with *xdpgeneric*, use that word here too: `ip link set dev eth1 xdp off` |
| `program-at-the-street` passes | The program is only on the side of the street now, and that is right. But the pings do not go as they should. Did you load a program on the desk too? Look at its eth0, and take it away there. When there is none, choose **Reset network**. |
| `program-at-the-staff` fails | The program is at neither of the two interfaces now. Attach it on the side of the street. Step 3 of this lesson has the command. |
| Any other result, first or second wrong check | In the list of interfaces, one has a last line that begins with *prog/xdp*. Is that the side of the street, or the side of the staff? |
| Any other result, later wrong checks | The program is at eth1, the side of the staff. Take it away there, and attach it at eth0. |

Done: "Fixed. Lesson 31.1 is done. The library drops pings from the street, and answers its staff."

Answer (shown after three wrong checks):

> The program is at eth1, the side of the staff. On the library, take it away there:
>
> ```sh
> ip link set dev eth1 xdp off
> ```
>
> Then attach it on the side of the street:
>
> ```sh
> ip link set dev eth0 xdp obj /srv/no-icmp.o sec xdp
> ```

Why this fix step is not the example: In the example, the program is where it should be, and the question is which packets it sees there. Here a host has two interfaces, and the learner has to find out which of them has the program.

### Decisions for 31.1

1. **The word `xdp`, and not `xdpgeneric`.** Chapter 30 had tried only the second one. The driver of the lab's cables (*veth*) runs XDP programs itself, and drops with them: see "What I verified". The word `xdp` is also what somebody types on a real machine, where the kernel falls back to *generic* by itself.
2. **The program drops all of ICMP,** because the answer of a ping is then dropped as well, and that is the lesson. "Watch for" says why nobody should do this for real.

---

## 31.2 One more address

### The example network (scenario `xdp-one-address`, no fault)

```text
pc      10.0.1.10 ──┐
                    ├── lan ──── cafe   10.0.1.80
guest   10.0.1.66 ──┘                   drop_blocked, at eth0
```

Picture: yes.

Text before the choices:

> The cafe has another XDP program now, `drop_blocked`. It has a map with the name *blocked*. Each key is an address. When the sender of a packet is in the map, the program drops the packet and adds 1 to the number *dropped* of that address.
>
> The program was loaded with an empty map. Now somebody writes the address of the guest into it, with the number 0. Nobody loads the program again. After that, the guest sends three pings to the cafe, and you look at the map.

The command, on cafe:

```sh
bpftool map dump name blocked
```

The page writes the address anew, with the number 0, and sends the three pings from the guest, right before the command. When Try it has taken the program away, the page first puts it back. So a second run prints the same.

### Prediction

**What does the map have as *dropped* for the guest?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | 0 | "The program read its list when it was loaded, and then the list was empty." |
| B (answer) | 3 | — |
| C | 6 | "The three questions and the three answers were dropped." |

Feedback after the run:

- **A:** Not right. The program does not keep a list of its own. For each packet it asks the map again, so the new address counted from the next packet on. It dropped the three questions of the guest.
- **B:** Right. For each packet, the program asks the map again. So the new address counted from the next packet on, and the program dropped the three questions.
- **C:** Not right. The program did drop the three questions of the guest. But then the cafe never got them, so it sent no answers. There were only three packets to drop.
- **No guess:** Answer: B. For each packet, the program asks the map again. So the new address counted from the next packet on, and the program dropped the three questions.

### What happened

Output (verified):

```text
[{
        "key": {
            "address": [10,0,1,66
            ]
        },
        "value": {
            "dropped": 3
        }
    }
]
```

> **The program asks the map for each packet**
>
> The map is a table in the kernel, and the program and `bpftool` share it. In chapter 30 the program wrote, and you read. A map also works the other way: you write, and the program reads.
>
> So the program can stay in its place while the list changes. No packet gets past it in between.
>
> **Write an entry**
>
> This command put the guest on the list:
>
> ```sh
> bpftool map update name blocked key 10 0 1 66 value 0 0 0 0
> ```
>
> | Word | Meaning |
> |---|---|
> | *update* | Writes an entry. When there is one for this key already, it gets the new value. |
> | *key* | The four numbers of the address, with spaces and without dots. |
> | *value* | The number *dropped*. It takes four bytes, so there are four zeros. |
>
> And this takes the entry out again:
>
> ```sh
> bpftool map delete name blocked key 10 0 1 66
> ```
>
> **All packets, not only pings**
>
> This program looks at the sender and at nothing else. From an address in the map, it drops every IPv4 packet, including those of a web browser.
>
> **Watch for**
>
> An entry stops an address, and not a person. Behind a router with NAT (9.1), many people share one address, and one entry stops them all. And somebody who can change the address gets through again.
>
> Remember: The program asks its map again for each packet, so a change of the map works at once.

> **Show the program** (closed on the page)
>
> These are the lines that decide. The whole file is `/srv/blocked.c` on each host.
>
> ```c
> __builtin_memcpy(&sender,
>                  &ip->saddr, 4);
> entry = bpf_map_lookup_elem(
>           &blocked, &sender);
> if (!entry)
>   return XDP_PASS;
> __sync_fetch_and_add(
>   &entry->dropped, 1);
> return XDP_DROP;
> ```
>
> | Word | Meaning |
> |---|---|
> | `saddr` | The address of the sender, from the IPv4 header. The first line copies its four bytes. |
> | `bpf_map_lookup_elem` | Looks for this address in the map. When it is not there, the packet goes on. |
> | `__sync_fetch_and_add` | Adds 1 to the number of this entry. |

> **What do all the other words mean?** (closed on the page)
>
> When something does not work, bpftool prints one of these:
>
> | Word | Meaning |
> |---|---|
> | *expected key or value* | The word *key* or *value* is missing, or there is one number too many. |
> | *key expected 4 bytes*, *value expected 4 bytes* | There are fewer than four numbers. |
> | *error parsing byte* | One of the four numbers of the key is missing, or the address has dots. |
> | *delete failed: No such file or directory* | The map has no entry for this key. |
> | nothing at all, and nothing changes | Look at the name of the map. When no map has this name, bpftool does nothing, and does not say so. It also says nothing when a number is above 255, and then writes another one. |
> | *several maps match this handle* | Two programs are attached, and each has a map with this name. Take one of the programs away. Its map goes a moment later, so wait a second before you try again. |
>
> The program itself was loaded with the command of 31.1, from another file:
>
> ```sh
> ip link set dev eth0 xdp obj /srv/blocked.o sec xdp
> ```
>
> When the program is taken away, its map goes too. A program that is loaded again begins with an empty map.
>
> The hosts of this lab share one kernel, so `bpftool` shows the same map on every host. On real machines, each has a kernel and maps of its own.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the guest, send two more pings. No answer comes:
>
>    ```sh
>    ping -c 2 -W 1 10.0.1.80
>    ```
> 2. On the cafe, look at the map again. The number has grown by 2:
>
>    ```sh
>    bpftool map dump name blocked
>    ```
> 3. On the pc, ping the cafe. The pc is not in the map, so it gets its answers:
>
>    ```sh
>    ping -c 2 -W 1 10.0.1.80
>    ```
> 4. On the cafe, take the guest off the list:
>
>    ```sh
>    bpftool map delete name blocked key 10 0 1 66
>    ```
> 5. On the guest, ping once more. Now the answers come:
>
>    ```sh
>    ping -c 2 -W 1 10.0.1.80
>    ```

For the reviewer: After 2 the value is 5. The example writes the entry anew, so it prints 3 again, also after step 4.

### Fix the network and check it (scenario `xdp-back-to-front`, fault `back-to-front`)

```text
customer   10.7.1.20 ──┐
                       ├── market ──── shop   10.7.1.80
noisy      10.7.1.66 ──┘                      drop_blocked, at eth0
```

> A market. One host, *noisy*, sends five pings a second to the shop. The shop has the program `drop_blocked`, and somebody wrote an address into its map to stop them. But they still come through, and the shop answers each one.
>
> **Should work:** the shop drops what noisy sends. The customer still gets answers. The map has the address of noisy, and no other.
>
> 1. On the shop, see who sends the pings:
>
>    ```sh
>    tcpdump -n -c 6 icmp
>    ```
> 2. Look at the map:
>
>    ```sh
>    bpftool map dump name blocked
>    ```
> 3. Mend the map. Step 3 of this lesson has the commands to take an entry out and to write one. They need other numbers here.
>
> Then choose **Check**.

The terminal starts on shop. Its other tabs are noisy and customer.

| Check | Must |
|---|---|
| `noisy-gets-none`, `customer-gets-answers`, `only-noisy-in-the-map` | pass |
| `noisy-in-the-map`, `old-entry-in-the-map`, `program-at-eth0`, `other-at-eth0`, `noise-goes-on` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `noise-goes-on` fails | The pings of noisy have stopped at their source, and at first they came. Choose **Reset network**, and work only on the shop. |
| `other-at-eth0` passes | Another program is at eth0 now, `no_icmp`, and it drops the pings of everybody. Take it away, and then load `/srv/blocked.o`. Its map begins empty, so the address of noisy has to go in again. First take the other one away: `ip link set dev eth0 xdp off` |
| `program-at-eth0` fails | The program is not at eth0 any more, and its map went with it. Put it back. It begins with an empty map: `ip link set dev eth0 xdp obj /srv/blocked.o sec xdp` |
| `customer-gets-answers` fails | The customer gets no answers any more, and at first it did. Is its address, 10.7.1.20, in the map? Then take that entry out. When it is not there, choose **Reset network**. |
| `noisy-in-the-map` and `old-entry-in-the-map` pass | The address of noisy is in the map now, and that is right. But the wrong entry is still there. That address belongs to somebody else in the Internet. Take it out: `bpftool map delete name blocked key 66 1 7 10` |
| `only-noisy-in-the-map` passes | The map is right now, but noisy still got an answer. Choose **Check** again. |
| `noisy-in-the-map` passes | The address of noisy is in the map now, and that is right. But the map has another address too. Take out every address except 10.7.1.66. |
| `old-entry-in-the-map` fails | The map does not have the address of noisy, 10.7.1.66. Write it with four numbers and spaces, in this order. After *value* come four zeros. |
| Any other result, first or second wrong check | Compare the address in the map with those that tcpdump prints, number by number. Is the order the same? And has the program dropped anything with this entry? |
| Any other result, later wrong checks | The address is in the map back to front: 66.1.7.10, and not 10.7.1.66. Take this entry out, and write the right one. |

Done: "Fixed. Lesson 31.2 is done. The shop drops what noisy sends, and still answers its customer."

Answer (shown after three wrong checks):

> The address of noisy is in the map back to front. On the shop, take that entry out:
>
> ```sh
> bpftool map delete name blocked key 66 1 7 10
> ```
>
> Then write the right one:
>
> ```sh
> bpftool map update name blocked key 10 7 1 66 value 0 0 0 0
> ```

Why this fix step is not the example: In the example, the entry is right, and the question is when it begins to count. Here the program and the map work, and the entry names a host that is not there.

### Decisions for 31.2

1. **A number of four bytes.** The value is typed on a phone, so it has four zeros, and not eight.
2. **Back to front** is a mistake that people make: many tools print the four bytes of an address as one number, and then the last byte can come first.
3. **The wrong entry has to go.** It stops nobody in this network. On a real machine it would stop a stranger.

---

## 31.3 Two visitors

### The example network (scenario `xdp-two-visitors`, no fault)

```text
ann   10.0.1.11 ──┐
                  ├── lan ──── cafe   10.0.1.80
ben   10.0.1.12 ──┘                   drop_blocked, at eth0, and nft
```

Picture: yes.

Text before the choices:

> Two visitors, ann and ben, each send a ping to the cafe every second. The cafe drops the pings of both, but in two ways:
>
> - The address of ann, 10.0.1.11, is in the map of the XDP program `drop_blocked`.
> - The address of ben, 10.0.1.12, is in a rule of the firewall: nft drops its packets, in a list with *hook input*.
>
> Neither of them gets an answer. Now you start tcpdump on the cafe. With its option `-c`, it would end after four packets.

The command, on cafe:

```sh
tcpdump -n -c 4 icmp
```

### Prediction

**Whose pings does tcpdump show?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | Nobody's. It waits, and shows no packet | "Both are dropped, and what is dropped does not show." |
| B (answer) | Only those of ben, 10.0.1.12 | — |
| C | Those of both | "Both arrive at eth0, and tcpdump shows whatever arrives." |

Feedback after the run:

- **A:** Not right. tcpdump showed the pings of ben. nft drops them, but it comes after tcpdump. The pings of ann were dropped earlier, by XDP, and never got as far as tcpdump.
- **B:** Right. XDP comes before tcpdump, and nft comes after it. So tcpdump still sees what nft will drop, and does not see what XDP has dropped.
- **C:** Not right. The pings of both arrived at eth0. But those of ann were dropped by XDP, before tcpdump could see them. tcpdump showed only those of ben, because nft comes after it.
- **No guess:** Answer: B. XDP comes before tcpdump, and nft comes after it. So tcpdump still sees what nft will drop, and does not see what XDP has dropped.

### What happened

Output (verified):

```text
tcpdump: verbose output suppressed, use -v[v]... for full protocol decode
listening on eth0, link-type EN10MB (Ethernet), snapshot length 262144 bytes
09:33:00.192899 IP 10.0.1.12 > 10.0.1.80: ICMP echo request, id 16, seq 3, length 64
09:33:01.222100 IP 10.0.1.12 > 10.0.1.80: ICMP echo request, id 16, seq 4, length 64
09:33:02.245899 IP 10.0.1.12 > 10.0.1.80: ICMP echo request, id 16, seq 5, length 64
09:33:03.269899 IP 10.0.1.12 > 10.0.1.80: ICMP echo request, id 16, seq 6, length 64
4 packets captured
4 packets received by filter
0 packets dropped by kernel
```

> **The way of a packet into the cafe**
>
> [picture: way]
>
> Each packet passes these places in the same order, and where it is dropped, its way ends. So a packet that XDP drops shows in none of the later ones:
>
> | Where you look | ann, dropped by XDP | ben, dropped by nft |
> |---|---|---|
> | The map *blocked* | counts | nothing |
> | tcpdump | nothing | shows |
> | The counter of the rule in nft | nothing | counts |
>
> The last line of tcpdump says *0 packets dropped by kernel*. That is only about packets that tcpdump itself was too slow for. It does not count what XDP or nft drops.
>
> **What this is good for**
>
> When a host gets far too many packets, each one costs work, even one that will be dropped. XDP ends that work as early as possible. Before nft sees a packet, the kernel has already made a record of it and passed it through several places.
>
> How much that saves, this lab cannot show. Its network cards are made of software, and a browser plays the processor. When we dropped 20000 pings here, XDP was a little faster than one rule of nft, and a little slower than another. That says nothing about a real network card. The authors of XDP wrote in 2018 that their system handled up to 24 million packets in a second, with one core of a processor ([The eXpress Data Path](https://doi.org/10.1145/3281411.3281443)).
>
> **Which one to use**
>
> | | XDP | nft |
> |---|---|---|
> | Sees | one packet, as it comes in | packets that come in, go out or pass through, and their conversations |
> | You change it | with a program, or its map | with a rule |
> | Good for | a flood of packets that are easy to tell from others | everything else that a firewall does |
>
> Many machines use both.
>
> **Watch for**
>
> When tcpdump shows nothing, that does not prove that nothing came.
>
> This order is for packets that come in. For those that go out, nft comes first, and tcpdump does not show what nft drops there. XDP does not see them at all.
>
> Remember: XDP comes before tcpdump and nft, so what it drops, neither of them sees.

> **What do all the other words mean?** (closed on the page)
>
> The lines of tcpdump are those of 2.2. In the list of nft, only the counter is new. The other words are in 9.2 (*ip saddr*) and 10.1:
>
> | Word | Meaning |
> |---|---|
> | *counter* | This rule counts the packets that it fits. Without this word, a rule does not count. |
> | *packets*, *bytes* | How many packets that were, and how many bytes they had together. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the cafe, look at the map. It counts the pings of ann:
>
>    ```sh
>    bpftool map dump name blocked
>    ```
> 2. Look at the firewall. Its rule counts the pings of ben:
>
>    ```sh
>    nft list ruleset
>    ```
> 3. Take ann out of the map:
>
>    ```sh
>    bpftool map delete name blocked key 10 0 1 11
>    ```
> 4. Now tcpdump shows both, and also the answers that ann gets:
>
>    ```sh
>    tcpdump -n -c 6 icmp
>    ```
> 5. Put ann back:
>
>    ```sh
>    bpftool map update name blocked key 10 0 1 11 value 0 0 0 0
>    ```

For the reviewer: The page writes the entry of ann again before each run of the example, and puts the program back when it is gone. So the example prints the same after step 3 too.

### Fix the network and check it (scenario `xdp-silent-customer`, fault `customer-in-the-map`)

```text
customer   10.7.1.20 ──┐
                       ├── market ──── shop   10.7.1.80
noisy      10.7.1.66 ──┘                      has a firewall
```

> Another shop. Its customer sends a ping every second and gets no answer. The firewall of the shop has a rule that accepts the customer, and the cable is fine. A second host, *noisy*, should get no answers, and gets none.
>
> **Should work:** the customer gets answers from the shop, and noisy still gets none.
>
> 1. On the customer, see that its pings go out:
>
>    ```sh
>    tcpdump -n -c 2 icmp
>    ```
> 2. On the shop, run the same command. When nothing comes for some seconds, choose **Stop**.
> 3. Look at the firewall, and at the counter of its rule:
>
>    ```sh
>    nft list ruleset
>    ```
> 4. So the packets end before nft, and even before tcpdump. Find out what the shop has there, and mend it. Step 3 of 31.1 shows how to see and change a program, and step 3 of 31.2 how to change a map.
>
> Then choose **Check**.

The terminal starts on shop. Its other tabs are customer and noisy.

| Check | Must |
|---|---|
| `customer-gets-answers`, `noisy-gets-none`, `noisy-as-before` | pass |
| `customer-in-the-map`, `program-at-eth0`, `other-at-eth0` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `noisy-as-before` fails | Something has changed on noisy: its interface is off, or has a program. Choose **Reset network**, and work only on the shop. |
| `other-at-eth0` passes | Another program is at eth0 of the shop now, `no_icmp`, and it drops the pings of everybody. Choose **Reset network**, and change only the map. |
| `noisy-gets-none` and `program-at-eth0` fail | The program of the shop is not at eth0 any more, and its map went with it. It also kept noisy out. Choose **Reset network**, and change only its map. |
| `noisy-gets-none` fails | Now noisy gets answers, because its address is not in the map any more. Put it back: `bpftool map update name blocked key 10 7 1 66 value 0 0 0 0` |
| `customer-in-the-map` fails | XDP does not stop the customer any more, and that is right. But it still gets no answers. Did you change the firewall, or load a program on the customer? Take that back, or choose **Reset network**. |
| Any other result, first or second wrong check | An XDP program comes before tcpdump and nft. Is there one at eth0? Its map shows which addresses it drops. This shows the program: `ip link show dev eth0` |
| Any other result, later wrong checks | The program `drop_blocked` is at eth0, and the address of the customer, 10.7.1.20, is in its map. Take only this entry out. |

Done: "Fixed. Lesson 31.3 is done. The customer gets as far as the firewall, and the firewall lets it in."

Answer (shown after three wrong checks):

> The program `drop_blocked` is at eth0, and the customer is in its map. So its packets never come to the firewall. On the shop, take the entry out:
>
> ```sh
> bpftool map delete name blocked key 10 7 1 20
> ```

Why this fix step is not the example: In the example, the learner knows who drops whom, and guesses what tcpdump shows. Here tcpdump shows nothing and the firewall is right, and the learner works back to the program that nobody spoke of.

### Decisions for 31.3

1. **The order, and no speed.** The plan said "measure the difference". It was measured, and this lab does not have one that stands for a real machine: see "What I verified". So the lesson shows what does not depend on the machine, says what was measured, and names the figure of the authors with its source.
2. **The text before the fix does not name the program.** The picture says only that the shop has a firewall. That there is something in front of it is what the learner finds.
3. **noisy has to stay out, in one way or the other.** Taking the program away lets the customer in, and noisy too. Somebody who then drops noisy with a rule of nft has done what "Should work" asks for, and Check accepts it.

---

## Chapter 31 task: Too many pings

### The network (scenario `xdp-busy-shop`, fault `no-program`)

```text
                                            ┌── ann    10.7.2.31
desk ──── office ──── shop ──── street ─────┼── ben    10.7.2.32
10.7.1.20       10.7.1.80  10.7.2.80        └── cleo   10.7.2.33
                    eth0   eth1
```

Picture: yes.

> A shop has one interface in its office and one in the street. Four hosts ping it. Three of them send a ping every two seconds, and one sends ten in a second. That one has to stop costing the shop work.

The task has two parts, and the terminal starts on the shop.

**Part 1: find it and drop it**

> - On the shop, find out which host sends the most, and at which interface its packets come in:
>
>   ```sh
>   tcpdump -n -i any -c 30 icmp
>   ```
> - Attach the program `drop_blocked` at that interface. The file is `/srv/blocked.o`.
> - Write the address of that host into the map *blocked*.
>
> **Done when:** tcpdump on the shop sees no packet of that host any more, and the other three still get answers.
>
> Where to look: tcpdump on all interfaces (9.2 A server blocks one address), attaching a program (31.1 A ping from the cafe), writing into the map (31.2 One more address), and why tcpdump is the test (31.3 Two visitors).

| Check | Must |
|---|---|
| `tcpdump-sees-none`, `desk-gets-answers`, `ann-gets-answers`, `cleo-gets-answers`, `ben-in-the-map`, `flood-goes-on` | pass |
| `program-at-eth0`, `program-at-eth1`, `other-at-eth0`, `other-at-eth1`, `ben-gets-none` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `flood-goes-on` fails | The pings have stopped at their source, and at first they came. Choose **Reset network**, and work only on the shop. |
| `other-at-eth0` or `other-at-eth1` passes | One of the interfaces has the program `no_icmp`, and there it drops the pings of everybody. Take it away, and use the file `/srv/blocked.o`. This shows which interface it is: `ip link show` |
| `desk-gets-answers`, `ann-gets-answers` or `cleo-gets-answers` fails | One of the three other hosts gets no answers any more: desk, ann or cleo. Look at the map, and take out every address that does not belong there. When it has none of them, did you drop them in another way? Take that back, or choose **Reset network**. |
| `program-at-eth1` fails and `program-at-eth0` passes | The program is at eth0, and there it sees only the packets from the office. Look at tcpdump again: which interface do the many packets come in at? Take the program away at eth0 first. Otherwise there are two maps with one name. If you loaded it with *xdpgeneric*, use that word here too: `ip link set dev eth0 xdp off` |
| `tcpdump-sees-none` passes and `ben-in-the-map` fails | The packets of that host do not come to the shop any more, but not because of `drop_blocked`. Choose **Reset network**, and work only on the shop. |
| `program-at-eth1` and `ben-in-the-map` pass | The program is in its place, and the right address is in the map. Choose **Check** again. |
| `program-at-eth1` passes | The program is at the right interface. But its map does not have the address of the host that sends the most. tcpdump prints it. When bpftool speaks of *several maps*, the program is at eth0 too: take it away there. |
| `ben-gets-none` passes | The host that sends the most gets no answers any more. But its packets still come as far as tcpdump, so they are dropped too late. Drop them with XDP: 31.3 has the order. |
| Any other result | The interface where the many packets come in has no XDP program yet. Attach `drop_blocked` there. 31.1 has the command, and here the file is `/srv/blocked.o`. |

Done: "Right. Part 1 is done. The packets of ben end at the door of the shop, and the others get their answers."

Answer (shown after three wrong checks):

> Most packets come from ben, 10.7.2.32, at eth1. On the shop, attach the program there:
>
> ```sh
> ip link set dev eth1 xdp obj /srv/blocked.o sec xdp
> ```
>
> Then write the address into its map:
>
> ```sh
> bpftool map update name blocked key 10 7 2 32 value 0 0 0 0
> ```

**Part 2: find an option in the manual**

> An interface has room for one XDP program. To change it, you would take the old one away first, and until the new one is there, nothing is dropped. With one option, `ip` puts the new program in the place of the old one, in a single step.
>
> **Which option is that?**
>
> The answer is in the manual page for interfaces. Search the page for *overridden*:
>
> ```sh
> man ip-link
> ```

Accepted: `-force`, alone or in a whole command, with one dash, two or none, with or without quotation marks and capitals, and with the long dash that a phone makes of two short ones.

| Typed | Reply |
|---|---|
| `-f` | **Not this one.** For `ip`, this is the short form of `-family`. Type the option in full. |
| `off`, `xdp off` | **Not this one.** That takes the old program away, and leaves the place empty. |
| `xdpgeneric`, `xdpdrv`, `xdpoffload` | **Not this one.** It says who runs the program, and not what happens to the old one. |
| `replace`, `overridden`, `override`, `overwrite` | **Not this one.** That is what the option does. The page has its name near that word. |
| Anything else | **Not this one.** In the manual page, search for *overridden*. The option stands in the same sentence, or in the command above it. |

After the right word:

> **Right: `-force`.** It stands straight after `ip`:
>
> ```sh
> ip -force link set dev INTERFACE xdp obj FILE sec xdp
> ```
>
> One thing to know before you try it: the new program begins with a new map, and that one is empty. What the old program dropped gets through again, until its address is in the new map.

Answer (after three wrong tries): The option is `-force`, straight after `ip`.

After both parts, below the last button:

> **Chapter 31 done.** You found a flood of packets, and ended it at the first place where the kernel can.
>
> This is the last chapter of the course. In the first one, you sent a ping from one host to another. Now you have tools to look for a packet at each place on its way. They are the usual tools of Linux, and you can use them on a machine of your own. Some have to be installed first, and most need the rights of root. Begin with a machine that you can sit at: a wrong rule can lock you out of one that is far away.

### Decisions for the task

1. **A rule in nft is not enough.** The check asks tcpdump, so the packets have to end before it. That is the lesson of 31.3, used as a test. The check also looks for ben in the map, because the packets could stop at ben too.
2. **Any address that belongs to one of the three others is refused** by the ping of that host, and not by looking at the map.
3. **The old program can go first, or `-force` can be used,** when somebody attached the wrong file.

---

## Decisions for the chapter

1. **Three lessons and a task, as in the plan.** Loading, dropping by address, and the comparison with nftables are its three titles. The lessons have other titles, because the plan's would name the answer or the tool.
2. **Two programs, made beforehand.** As in chapter 30, the learner writes no C. The part that decides stands in a closed part of step 3.
3. **One way to load.** `ip link` loads and attaches in one step, and needs no name under `/sys/fs/bpf`.
4. **The map is found by its name.** All hosts share one kernel, and the map of an earlier network goes away a moment after it. So the networks wait until no map with the name *blocked* is left. The checks look only at the map of the program at the interface in question.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1.0-59-686, 32-bit, 128 MB, under v86 in headless Chromium), with bpftool 7.1.0 and iproute2 6.1.0 from Debian 12. This runs every command below and compares the result:

```sh
node bench/first-network.mjs --steps ./xdp-steps.mjs
```

On 2026-12-29 all 197 compared steps in 12 sections came out as expected, on the machine of `claude/chapters-batch-1` (chapters 11 to 24), which has the same kernel. The numbers of programs, the times, and the order of the entries in a map change from run to run.

**Native and generic XDP on veth.** Chapter 30 left open what happens without the word `generic`. With `xdp`, the kernel uses the driver of veth, `ip link show` prints *xdp*, and `bpftool net show` prints *driver*. The program drops: the pings of both directions were lost, `ethtool -S eth0` counted them as *rx_queue_0_xdp_drops*, and tcpdump on that host saw none of them. TCP was not disturbed: 3 MB went through with the program and without it, in the same time. With `xdpgeneric`, the program drops the same packets, also before tcpdump. An interface cannot have both at once, and `xdp off` does not take away a program that was loaded with `xdpgeneric`: it stays, without a message.

**No difference in speed that would be honest to show.** On the cafe of `bpf-front-door`, 20000 pings (`ping -f -l 20000 -c 20000`) were dropped in four ways, three runs each on 2026-12-29:

| Dropped by | Time of ping |
|---|---|
| nft, *hook input* | 4.0 to 5.2 s |
| nft, *hook prerouting*, priority -300 | 2.8 to 3.2 s |
| XDP in the driver | 3.3 to 4.1 s |
| XDP generic | 2.2 to 2.6 s |

The receiver's work is only part of this time: the sender runs on the same processor. That generic XDP came out fastest here is one more sign that these numbers stand for this lab only. The figure of 24 million packets comes from the abstract of T. Høiland-Jørgensen and others, *The eXpress Data Path: Fast Programmable Packet Processing in the Operating System Kernel*, CoNEXT 2018. The paper itself could not be opened from the session that wrote this chapter. The figure is from a search result that quotes the abstract (issue #95).

**The example is not the answer (issue #20).** For 31.1 to 31.3, the steps file runs the example's commands and the Try it commands on
the hosts of the network to fix, and then the checks. The network was still broken each time. In 31.1, Try it has the command that attaches the program at eth0, and that is half of the fix: the program is then at both interfaces, with a hint of its own. When it was loaded on the desk as well, the desk drops the answers of the library itself, and a hint speaks of that.

- **31.1** Accepted: the program at eth0 alone, loaded with `xdp` or with `xdpgeneric`. Refused, each with its own hint: at both interfaces; at neither; `blocked.o` in its place; a program on the desk or on the passer; eth0 turned off.
- **31.2** Accepted: the address of noisy alone in the map. Refused: the wrong entry still there; the customer in the map too; a third address; a rule of nft in place of the entry; the program taken away; `no-icmp.o` in its place. An address in the map also stops TCP. A number above 255 is written as another one: 300 became 44.
- **31.3** Accepted: the customer out of the map; the program loaded again with noisy alone; no program, and a rule of nft that drops noisy. Refused: noisy taken out of the map; the program taken away and nothing in its place; `no-icmp.o` in its place; the interface of noisy turned off.
- **Task** Accepted: the program at eth1 with ben in its map, also after a change with `-force`. Refused: the program at eth0; at both, where bpftool says *several maps match this handle*; ann in the map; a rule of nft that drops ben; `no-icmp.o` at either interface; the pings of ben stopped at their source, or its interface turned off.
