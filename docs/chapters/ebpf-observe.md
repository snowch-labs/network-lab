# Chapter 30: Watching the network with eBPF

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 26](sockets-c.md). The networks are scenarios in the shared format, in `scenarios/bpf-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** ping and its times (1.2), reading a manual page (2.1), tcpdump with `-n` and `-c` (2.2, 2.4), a router (5.1), ICMP (7.1), `cat FILE` and `sed -i s/OLD/NEW/ FILE` (8.2), a name server, `/etc/resolv.conf` and `echo LINE > FILE` (8.3),
UDP and ports (12.1), a program that listens (12.2), *port unreachable* (12.3), tcpdump's filter words (12.4), and connections that are refused (13.1). It relies on nothing of chapters 15 to 29. Two sentences point to things of chapter 22 (one kernel for all hosts), and explain them again.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 30.1 A counter at the door | Yes, 3 choices | A program counts only while somebody runs it, or it sees both directions | The program is attached for the packets that go out |
| 30.2 Two orders from one pc | Yes, 3 choices | A connection that failed was never there, or a program has to report it | The program is loaded, and not attached |
| 30.3 A ping of 100 milliseconds | Yes, 3 choices | A time is the same wherever it is measured | The first of two name servers gets questions and answers none |
| Chapter 30 task | No (checked task) | — | One of three programs connects to an old address, and says nothing |

Commands this chapter teaches, in order: `bpftool map dump name MAP`, `tc filter show dev INTERFACE ingress` (and `egress`), `tc filter add dev INTERFACE ingress bpf da obj FILE`, `tc filter del dev INTERFACE egress` (30.1), `bpftool prog load FILE NAME`, `bpftool cgroup attach GROUP sock_ops pinned NAME`,
`bpftool cgroup show GROUP`, `bpftool prog show name PROGRAM` (30.2), and `man bpftool-prog` (task). 30.3 has no new command.
New words: **eBPF program**, **hook**, **map**, *key* and *value*, *ingress* and *egress*, **verifier** (30.1), **cgroup**, *load* and *attach*, *pinned* (30.2), *microsecond* (30.3). The option of the task's manual question is `--debug`.
New messages: *Cannot initialize ELF context!* and *Unable to load program* (a wrong file name with `tc`), *bpf obj get … No such file or directory* (a wrong name with `bpftool cgroup attach`), *failed to pin program* (the name is taken), and *failed to find valid kernel BTF* (nothing is wrong). The first two are not on a page.

The programs, in `spike/v86/guest/bpf/`, with the source beside each of them on every host:

| Program | File | Map | Where it is attached |
|---|---|---|---|
| `count` | `/srv/count.o` | *packets*: protocol, and number of packets | an interface, one direction |
| `see_connects` | `/srv/connects.o` | *connects*: address and port, *tried* and *opened* | the cgroup at the top |
| `see_waits` | `/srv/waits.o` | *waits*: address and port, *asked*, *answered* and *last_us* | an interface, both directions |

Each lesson's idea in one sentence:

- **30.1** The kernel runs an eBPF program each time something passes its hook, and a map keeps what the program found.
- **30.2** The kernel sees each connection that it begins, also one that fails and that nobody speaks of.
- **30.3** A clock at the server measures the server, and what ping says beyond that is the way.

How to read this draft: quoted text (`>`) is what the learner reads. Hints are tried from the top, and the first one that fits is shown. In the hint table a command stands inside the sentence to save space; on the page it gets a block of its own.

**The learner writes no program.** The guest has no compiler that makes BPF code. The three programs are compiled beforehand, and the learner loads them, attaches them, and reads their maps. The part of each that matters stands in a closed part of step 3.

**The machine is the same as for every other chapter.** Only this chapter's pages load bpftool and the three programs, as one file of 0.3 MB (`site/bpf-tools/`), and put them into the running machine, in the way of chapter 26. The plan said that this part needs a 64-bit guest with BTF. It does not: see "What I verified".

---

## 30.1 A counter at the door

### The example network (scenario `bpf-front-door`, no fault)

```text
pc ──── lan ──── cafe
10.0.1.10        10.0.1.80
                 count, at eth0
```

Picture: yes.

Text before the choices:

> tcpdump shows you each packet. Today you count them, with a small program inside the kernel. Such a program is called an **eBPF program**.
>
> The program `count` looks at one packet, and at the protocol that it carries. Then it adds 1 to the number of that protocol, and is done. Its numbers are in a table with the name *packets*.
>
> It is attached on the cafe, at eth0, for the packets that come in.
>
> The pc now sends three pings to the cafe, and gets three answers. After that, you ask the cafe for the table.

The command, on cafe:

```sh
bpftool map dump name packets
```

The page empties the table and sends the three pings from the pc, right before the command. So a second run prints the same.

### Prediction

**How many packets of ping does the table have?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | 0 | "No command ran on the cafe while the pings came, so nobody counted." |
| B (answer) | 3 | — |
| C | 6 | "Three questions and three answers passed eth0." |

Feedback after the run:

- **A:** Not right. The program is not a command that somebody has to keep running. The kernel runs it for each packet that comes in at eth0, whether anybody looks or not. It counted the three questions.
- **B:** Right. The kernel ran the program for each packet that came in at eth0: the three questions of the pc. The three answers went out, and the program is not attached there.
- **C:** Not right. The cafe did send three answers. But they went out, and the program is attached only for the packets that come in. It counted the three questions.
- **No guess:** Answer: B. The kernel ran the program for each packet that came in at eth0: the three questions of the pc. The three answers went out, and the program is not attached there.

### What happened

Output (verified):

```text
[{
        "key": 1,
        "value": 3
    }
]
```

> **The kernel runs it for each packet**
>
> The program is attached to a place in the kernel. Such a place is called a **hook**. Each time a packet passes the hook, the kernel runs the program once, from its first line to its last. No command has to run for that, and nobody has to start one.
>
> This hook is at eth0, and it has a direction: the packets that come in.
>
> **A map keeps the numbers**
>
> After each packet the program ends, and forgets everything. What is to stay, it writes into a **map**: a table in the kernel. The program writes the map, and `bpftool` reads it.
>
> | In the output | What it means |
> |---|---|
> | *key* | What the entry is about. Here it is the number of the protocol: 1 is ICMP, 6 is TCP, and 17 is UDP. |
> | *value* | What the program has noted. Here it is the number of packets. |
>
> The three pings are one entry: ICMP, 3 packets.
>
> **Attach it**
>
> This command put the program there:
>
> ```sh
> tc filter add dev eth0 ingress bpf da obj /srv/count.o
> ```
>
> | Word | Meaning |
> |---|---|
> | *dev eth0* | The interface. |
> | *ingress* | The packets that come in. For those that go out, it is *egress*. |
> | *obj* | The file with the program. It was written in C, and a compiler made this file. |
>
> **Why the kernel lets it in**
>
> A mistake inside the kernel can stop the whole machine. So the kernel checks a program before it takes it. The part that does this is the **verifier**. It makes sure that the program comes to its end, and reads only what it may read. A program that does not pass is not loaded.
>
> **Watch for**
>
> A program sees only what passes its own hook. When a number looks wrong, ask first where the program is attached, and for which direction.
>
> Remember: The kernel runs an eBPF program each time something passes its hook, and a map keeps what the program found.

> **Show the program** (closed on the page)
>
> This is the part that counts. The whole file is `/srv/count.c` on each host.
>
> ```c
> int count(struct __sk_buff *packet)
> {
>   __u32 protocol = 0;
>   __u64 one = 1, *n;
>
>   if (packet->protocol !=
>       bpf_htons(ETH_P_IP))
>     return TC_ACT_UNSPEC;
>   bpf_skb_load_bytes(packet, 23,
>                      &protocol, 1);
>
>   n = bpf_map_lookup_elem(&packets,
>                           &protocol);
>   if (n)
>     __sync_fetch_and_add(n, 1);
>   else
>     bpf_map_update_elem(&packets,
>       &protocol, &one, BPF_ANY);
>   return TC_ACT_UNSPEC;
> }
> ```
>
> | Word | Meaning |
> |---|---|
> | `packet` | The packet that passes the hook. When it is not IPv4, such as ARP, the program ends at once. |
> | `bpf_skb_load_bytes` | Copies a part of the packet: here one byte, number 23. There the IPv4 header has the protocol. |
> | `bpf_map_lookup_elem` | Looks for the entry of this protocol in the map. |
> | `__sync_fetch_and_add` | The entry is there: adds 1. |
> | `bpf_map_update_elem` | The entry is not there: makes it, with a 1. |
> | `TC_ACT_UNSPEC` | The program has no wish for this packet, so the packet goes on its way. |

> **What do all the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | the brackets and commas | bpftool prints a map as JSON, a form that other programs can read too. |
> | `tc` | The command for what an interface does with its packets. |
> | *filter*, *bpf* | A filter looks at each packet, and this one is a BPF program. |
> | *da*, *direct-action* | The program itself says what happens to the packet. This one lets every packet go on. The word *da* is the short form. |
> | *protocol all* | The program gets the packets of every protocol. |
> | *pref 49152* | The place in the row when an interface has several filters. `tc` chose the number. |
> | *chain 0*, *handle 0x1* | Filters can stand in groups, and 0 is the usual one. The handle is the number of the filter in it. |
> | *count.o:[classifier]* | The file, and the part of the file that the program was in. |
> | *not_in_hw* | The kernel runs the program, and not the network card. |
> | *id* and *name* | The number that the kernel gave to the program, and its name. |
> | *tag* | A fingerprint of the program. The same program has the same tag. |
> | *type hash*, *elements*, *flags 0* | With two maps of one name, bpftool prints this for each. A hash is a table that finds an entry by its key, the elements are the entries, and no flag is set. |
>
> The hosts of this lab share one kernel, so `bpftool` shows the same map on every host. On real machines, each has a kernel and maps of its own.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, send two more pings:
>
>    ```sh
>    ping -c 2 10.0.1.80
>    ```
> 2. On the cafe, look at the map again. The number has grown by 2:
>
>    ```sh
>    bpftool map dump name packets
>    ```
> 3. See where the program is attached:
>
>    ```sh
>    tc filter show dev eth0 ingress
>    ```
>
>    The closed list above has all the words.
> 4. Attach it a second time, for the packets that go out:
>
>    ```sh
>    tc filter add dev eth0 egress bpf da obj /srv/count.o
>    ```
> 5. On the pc, ping again. Then look on the cafe:
>
>    ```sh
>    ping -c 2 10.0.1.80
>    ```
>
>    ```sh
>    bpftool map dump name packets
>    ```
>
>    Now there are two maps. Each time the program is attached like this, it gets a map of its own.
> 6. Take the second one away again:
>
>    ```sh
>    tc filter del dev eth0 egress
>    ```

For the reviewer: After 2 the value is 5. After 5 the first map has 7 and the second has 2. A run of the example empties the map first, so it prints 3 again when the second program was taken away. When it is still there, the page says that the network has changed, and puts it back.

### Fix the network and check it (scenario `bpf-wrong-way`, fault `attached-for-egress`)

```text
customer ──── market ──── shop
10.7.1.10                 10.7.1.80
                          count, at eth0
```

> A market. The shop is closed today, and no program listens there. All the same, the customer sends an order every second, with UDP to port 6001. The owner wants to know how many orders come. The program `count` is there for this, but its map has no entry for UDP.
>
> **Should work:** the map of the shop counts the orders that come in, and nothing that goes out.
>
> 1. On the shop, look at the map. Which protocol does it count?
>
>    ```sh
>    bpftool map dump name packets
>    ```
> 2. See some of the packets that come and go:
>
>    ```sh
>    tcpdump -n -c 4 udp or icmp
>    ```
> 3. Find out where the program is attached:
>
>    ```sh
>    tc filter show dev eth0 ingress
>    ```
>
>    ```sh
>    tc filter show dev eth0 egress
>    ```
>
>    One of them prints nothing.
> 4. On the shop, take the program away there, and attach it at the right place. The file is `/srv/count.o`.
>
> Then choose **Check**. It watches the network for some seconds.

The terminal starts on shop. Its other tab is customer.

| Check | Must |
|---|---|
| `counts-the-orders`, `nothing-for-egress` | pass |
| `count-for-ingress`, `other-for-ingress`, `count-for-egress`, `orders-come` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `orders-come` fails | No orders come to the shop any more, and at first they did. Choose **Reset network**, and change only where the program is attached. |
| `count-for-ingress` and `nothing-for-egress` pass | The program is at the right place now, but the check saw no new order in the map. Wait a few seconds, and choose **Check** again. |
| `count-for-ingress` passes | The program counts what comes in now. But a program is still attached for the packets that go out too. Take it away there: `tc filter del dev eth0 egress` |
| `other-for-ingress` passes | A program is attached for the packets that come in, but it is not this one. Take it away, and attach `/srv/count.o`: `tc filter del dev eth0 ingress` |
| `nothing-for-egress` passes | The program is not attached at all now. Attach it again, with the word for the packets that come in. Step 3 of this lesson has the command. |
| `count-for-egress` fails | For the packets that go out, a program is attached that is not `count`. Take it away, and attach `/srv/count.o` for the packets that come in: `tc filter del dev eth0 egress` |
| Any other result, first or second wrong check | The map has protocol 1, and that is ICMP. Look at tcpdump: who sends ICMP here, the customer or the shop? Then compare the two directions of eth0. |
| Any other result, later wrong checks | The program is attached for *egress*, so it counts the answers of the shop. Take it away there, and attach it for *ingress*. |

Done: "Fixed. Lesson 30.1 is done. The kernel of the shop counts each order that comes in."

Answer (shown after three wrong checks):

> The program is attached for the packets that go out, and there it counts the ICMP answers of the shop. On the shop, take it away:
>
> ```sh
> tc filter del dev eth0 egress
> ```
>
> Then attach it for the packets that come in:
>
> ```sh
> tc filter add dev eth0 ingress bpf da obj /srv/count.o
> ```

Why this fix step is not the example: In the example, the program is at the right place, and the question is what it sees there. Here the learner has to find out from the numbers that it is at the wrong place, and move it.

### Decisions for 30.1

1. **Each program is attached with one command.** On another machine, `tc qdisc add dev eth0 clsact` comes first, once for each interface. The lab has done that, and the lesson does not speak of it: chapter 25 is about `tc qdisc`.
2. **The shop is closed,** so what comes in (UDP) and what goes out (ICMP) have different protocols. With an open shop, the map would have UDP in both directions, and the numbers would not show the fault.
3. **The text before the guess says that the program is attached for the packets that come in,** because the answer rests on it. It does not say that an answer goes out.

---

## 30.2 Two orders from one pc

### The example network (scenario `bpf-two-orders`, no fault)

```text
pc ──── lan ──── cafe
10.0.1.10        10.0.1.80
see_connects     takes orders at TCP port 5001
```

Picture: yes.

Text before the choices:

> A program can hang at other places than an interface. This one is called `see_connects`. It is on the pc, and notes the TCP connections of the pc by address and port. Its map has the name *connects*.
>
> The cafe takes orders at port 5001. At port 5002 nobody listens. The pc has a small program, `/srv/order`, that sends an order to a port of the cafe. When it fails, it says nothing.
>
> The pc now orders once at port 5001 and once at port 5002. After that, you look at the map.

The command, on pc:

```sh
bpftool map dump name connects
```

The page empties the map and sends the two orders, right before the command. So a second run prints the same.

### Prediction

**Which ports does the map have?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | Only 5001 | "Where nobody listens there is no connection, so there is nothing to see." |
| B (answer) | 5001 and 5002 | — |
| C | None | "The program says nothing about its orders, so nobody can know of them." |

Feedback after the run:

- **A:** Not right. A connection that fails begins like any other: a program asks the kernel for it. At that moment the kernel ran `see_connects`. So port 5002 is there too, with *tried* 1 and *opened* 0.
- **B:** Right. A program has to ask the kernel for each connection, and at that moment the kernel ran `see_connects`. For port 5002 the map has *tried* 1 and *opened* 0, because the cafe refused.
- **C:** Not right. The program did not say anything, and it did not have to. It asked the kernel for two connections, and each time the kernel ran `see_connects`. Port 5002 has *tried* 1 and *opened* 0.
- **No guess:** Answer: B. A program has to ask the kernel for each connection, and at that moment the kernel ran `see_connects`. For port 5002 the map has *tried* 1 and *opened* 0, because the cafe refused.

### What happened

Output (verified):

```text
[{
        "key": {
            "address": [10,0,1,80
            ],
            "port": 5001
        },
        "value": {
            "tried": 1,
            "opened": 1
        }
    },{
        "key": {
            "address": [10,0,1,80
            ],
            "port": 5002
        },
        "value": {
            "tried": 1,
            "opened": 0
        }
    }
]
```

> **Every program has to ask the kernel**
>
> A program cannot open a connection itself. It asks the kernel, and there `see_connects` looks on. The kernel runs it when it begins to open a connection, and again if the connection opens. You do not have to change the program for this, or stop it, and it does not notice.
>
> **Read the map**
>
> Here a key has two parts, the address and the port of the other end. The value has two numbers:
>
> | In the output | What it means |
> |---|---|
> | *tried* | How often the kernel began to open a connection. |
> | *opened* | How often the connection opened. |
>
> So the two orders look like this:
>
> | Entry | *tried* | *opened* | What happened |
> |---|---|---|---|
> | 10.0.1.80, port 5001 | 1 | 1 | The cafe took the order. |
> | 10.0.1.80, port 5002 | 1 | 0 | The cafe refused, because nobody listens there. |
>
> An entry where *tried* grows and *opened* does not is a program that fails again and again. You find it here even when it tells nobody.
>
> **Load it, then attach it**
>
> This hook is not at an interface. Linux keeps its programs in groups, called control groups, or **cgroups**. The group at the top is `/sys/fs/cgroup`, and every program of the machine is in it. A program for the kernel that is attached to this group sees the connections of them all.
>
> It takes two steps. The first one loads the program: the verifier checks it, and it gets a name under `/sys/fs/bpf`:
>
> ```sh
> bpftool prog load /srv/connects.o /sys/fs/bpf/connects
> ```
>
> The second one attaches it:
>
> ```sh
> bpftool cgroup attach /sys/fs/cgroup sock_ops pinned /sys/fs/bpf/connects
> ```
>
> | Word | Meaning |
> |---|---|
> | *sock_ops* | The kind of hook: what happens to a connection. |
> | *pinned* | The program that was loaded under this name. |
>
> In 30.1, one command of `tc` did both.
>
> **Watch for**
>
> The map says that a connection did not open. It does not say why. For that you still need tcpdump, or a look at the other host.
>
> The program sees a connection when the kernel begins it. Without a route to the address, the kernel does not even begin, and there is no entry. This program also leaves out IPv6.
>
> Remember: The kernel sees each connection that it begins, also one that fails and that nobody speaks of.

> **Show the program** (closed on the page)
>
> This is the part that counts. The whole file is `/srv/connects.c` on each host.
>
> ```c
> /* ... */
> if (event->op !=
>       BPF_SOCK_OPS_TCP_CONNECT_CB &&
>     event->op !=
> BPF_SOCK_OPS_ACTIVE_ESTABLISHED_CB)
>   return 1;
>
> __builtin_memcpy(to.address,
>                  &address, 4);
> to.port =
>   bpf_ntohl(event->remote_port);
> bpf_map_update_elem(&connects,
>   &to, &none, BPF_NOEXIST);
> seen = bpf_map_lookup_elem(
>          &connects, &to);
> if (!seen)
>   return 1;
> if (event->op ==
>       BPF_SOCK_OPS_TCP_CONNECT_CB)
>   __sync_fetch_and_add(
>     &seen->tried, 1);
> else
>   __sync_fetch_and_add(
>     &seen->opened, 1);
> return 1;
> ```
>
> | Word | Meaning |
> |---|---|
> | *op* | Why the kernel runs the program now. The hook has many reasons, and this program wants two: a program asks for a connection, and a connection has opened. For all others it ends at once. |
> | `to` | The key: the address and the port of the other end. |
> | `BPF_NOEXIST` | Makes a new entry with two zeros, but only when there is none yet. |
> | `return` | Gives the kernel a number back. 1 means that all is well. |

> **What do all the other words mean?** (closed on the page)
>
> For the group, bpftool prints one line for each program that is attached:
>
> | Word | Meaning |
> |---|---|
> | *ID* | The number of the program. |
> | *AttachType* | The kind of hook, here *cgroup_sock_ops*. |
> | *AttachFlags* | Rules for groups inside this group. There are none. |
> | *Name* | The name of the program. |
> | *failed to find valid kernel BTF* | A note of `libbpf`, the library inside bpftool. This kernel has no list of its own types. Some programs need one, and those of this chapter do not. Nothing is wrong. |
>
> For the program, it prints this:
>
> | Word | Meaning |
> |---|---|
> | *6: sock_ops* | The number of the program, and its kind. |
> | *tag* | A fingerprint of the program. |
> | *gpl* | The program may be used under the GPL, a free licence. The kernel gives some of its functions only to such programs. |
> | *loaded_at*, *uid 0* | When it was loaded, and by whom. 0 is the user root. |
> | *xlated 416B* | The length of the program inside the kernel, in bytes. |
> | *not jited* | The kernel reads its instructions one by one. Most machines turn them into machine code first, which is faster. |
> | *memlock 4096B* | The memory that the program takes. |
> | *map_ids* | The numbers of its maps. |
> | *btf_id* | The number of its own list of types. From there bpftool knows the names *tried* and *opened*. |
>
> When something does not work, or when the program is loaded twice:
>
> | Word | Meaning |
> |---|---|
> | *failed to pin program* | The name under `/sys/fs/bpf` is taken: a program was loaded there before. A warning about *strict mode* and *--legacy* follows, and does not matter here. |
> | *bpf obj get*, *No such file or directory* | No program was loaded under this name on this host. |
> | *id*, *type hash*, *flags 0*, *elements* | A program that is loaded twice has two maps, and bpftool prints this for each: its number, its kind (a table that finds an entry by its key), no flags, and its entries. |
>
> The hosts of this lab share one kernel, and one group at the top. So the map also gets the connections that other hosts of the lab ask for. On real machines, each kernel sees only its own.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, order once more at port 5001:
>
>    ```sh
>    /srv/order 5001
>    ```
> 2. Look at the map again. Both numbers of port 5001 have grown:
>
>    ```sh
>    bpftool map dump name connects
>    ```
> 3. See what is attached to the group at the top:
>
>    ```sh
>    bpftool cgroup show /sys/fs/cgroup
>    ```
> 4. Look at the program itself. It has the same number:
>
>    ```sh
>    bpftool prog show name see_connects
>    ```
>
>    The closed list above has all the words of both.

For the reviewer: After 2, port 5001 has *tried* 2 and *opened* 2. The example empties the map first, so it prints the same when it runs again.

### Fix the network and check it (scenario `bpf-no-numbers`, fault `loaded-only`)

```text
till ──── shop ──── stock
10.7.1.10           10.7.1.80
                    listens at TCP port 6001
```

> A shop. Every two seconds the till opens a connection to the stock, and that works. Somebody wanted to count these connections with `see_connects`. But the map *connects* on the till stays empty: bpftool prints only *[]*.
>
> **Should work:** the map counts the connections of the till.
>
> 1. On the till, look at the map:
>
>    ```sh
>    bpftool map dump name connects
>    ```
> 2. Does the kernel have the program?
>
>    ```sh
>    bpftool prog show name see_connects
>    ```
> 3. Is the program attached?
>
>    ```sh
>    bpftool cgroup show /sys/fs/cgroup
>    ```
> 4. Do what is missing. Step 3 of this lesson has the commands, and here the names are the same.
>
>    When bpftool says *failed to pin program*, the name is taken: the program is loaded already. The warning after it does not matter here.
>
> Then choose **Check**. It watches the network for some seconds.

The terminal starts on till. Its other tab is stock.

| Check | Must |
|---|---|
| `notes-the-connections` | pass |
| `program-is-loaded`, `program-has-its-name`, `program-is-attached`, `till-asks` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `till-asks` fails | The till does not ask the stock any more, and at first it did. Choose **Reset network**, and work only with bpftool. |
| `program-is-attached` passes | The program is attached now, but the check saw no new connection in the map. Wait a few seconds, and choose **Check** again. |
| `program-is-loaded` fails | The kernel does not have the program any more. A program that is attached nowhere goes when its last name goes. Load it again, and then attach it: `bpftool prog load /srv/connects.o /sys/fs/bpf/connects` |
| `program-has-its-name` fails | The kernel has the program, but on the till it does not have the name `/sys/fs/bpf/connects`. Each host has its own names. Load it on the till, and then attach it there: `bpftool prog load /srv/connects.o /sys/fs/bpf/connects` |
| Any other result, first or second wrong check | The kernel has the program, because bpftool finds it. But for the group it prints nothing, and a program that is attached has a line there. |
| Any other result, later wrong checks | The program is loaded, but it is attached nowhere, so the kernel never runs it. The second of the two commands in step 3 is missing. |

Done: "Fixed. Lesson 30.2 is done. The kernel runs the program for each connection that the till asks for."

Answer (shown after three wrong checks):

> The program is loaded, and not attached. So the kernel has it, and never runs it. On the till, attach it to the group at the top:
>
> ```sh
> bpftool cgroup attach /sys/fs/cgroup sock_ops pinned /sys/fs/bpf/connects
> ```

Why this fix step is not the example: In the example, the program is loaded and attached. Here only the first of the two steps was done, and the learner has to find out which one is missing.

### Decisions for 30.2

1. **No connection is followed packet by packet.** The plan says *Trace TCP connections*. A trace as text, from `bpf_printk`, prints a line with eight more columns that would all need an explanation. A map with two numbers for each port shows the same thing.
2. **A cgroup and no kprobe.** Programs at a kprobe or a tracepoint load and run in this guest too. But bpftool 7.1 cannot attach them, and bpftrace has no package for 32-bit Debian. `sock_ops` needs bpftool only.
3. **The note about BTF stays** in the output of `bpftool cgroup show`, and the closed list explains it.
4. **A program at a cgroup stays when a network goes away.** So the service `bpf-ready` of each scenario first takes off what an earlier network left.

---

## 30.3 A ping of 100 milliseconds

### The example network (scenario `bpf-far-cafe`, no fault)

```text
pc ──── street ──── r1 ──── line ──── cafe
10.0.1.10     10.0.1.1  10.0.2.1     10.0.2.80
                                     see_waits, at eth0
```

Picture: yes.

Text before the choices:

> The pc pings the cafe, and each ping takes about 100 ms. Is the cafe slow, or is it the way there? The pc cannot tell. It sees only the whole time.
>
> The cafe has a program in its kernel, `see_waits`. It is attached at eth0, for both directions. When a question comes in, it notes the time. When the answer goes out, it looks at the clock again, and writes the time between the two into the map *waits*, as *last_us*.
>
> It counts in microseconds. 1000 of them are 1 ms, so 100 ms are 100000.
>
> The pc now sends three pings. After that, you look at the map on the cafe.

The command, on cafe:

```sh
bpftool map dump name waits
```

The page empties the map and sends the three pings from the pc, right before the command. So a second run prints the same.

### Prediction

**What does the map have as the time of the last ping?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | About 100000, so 100 ms | "It is the same ping, so it takes the same time." |
| B | About 50000, so 50 ms | "The cafe sees half of the way." |
| C (answer) | Less than 10000, so less than 10 ms | — |

Feedback after the run:

- **A:** Not right. It is the same ping, but another clock. The program on the cafe starts it when the question arrives, and stops it when the answer leaves. The way of the packets is not in it.
- **B:** Not right. The program does not see any of the way. It starts its clock when the question has arrived, and stops it when the answer leaves.
- **C:** Right. The program starts its clock when the question arrives, and stops it when the answer leaves. The way of the packets is not in it, and that is where the time goes.
- **No guess:** Answer: C. The program starts its clock when the question arrives, and stops it when the answer leaves. The way of the packets is not in it, and that is where the time goes.

### What happened

Output (verified):

```text
[{
        "key": {
            "address": [10,0,2,80
            ],
            "port": 0
        },
        "value": {
            "asked": 3,
            "answered": 3,
            "last_us": 400
        }
    }
]
```

> **One ping, two clocks**
>
> | Who measures | From | Until | Time |
> |---|---|---|---|
> | `ping` on the pc | the question goes out | the answer comes in | about 100 ms |
> | `see_waits` on the cafe | the question comes in | the answer goes out | 0.4 ms in this run |
>
> The cafe needs very little of the 100 ms. All the rest is the way. In this lab, r1 holds each packet back for 50 ms, in both directions.
>
> So two measurements tell you where to look. When the time at the server is long, look at the server. When it is short, look at the way.
>
> **Read the map**
>
> | In the output | What it means |
> |---|---|
> | *address*, *port* | Who was asked. A ping has no port, so there is 0. |
> | *asked* | How many questions passed eth0. |
> | *answered* | How many of them got an answer. |
> | *last_us* | The time between the last answer and its question, in microseconds. |
>
> **When this host asks**
>
> The program does not care who asks. When the cafe sends a question itself, the question goes out at eth0 and the answer comes in there. Then the time has the whole way in it. The entry gets the address of the host that was asked.
>
> **Two directions, one map**
>
> The program is attached twice, once for each direction. Attached twice, the program `count` of 30.1 gets two maps. Here the file asks for one map with a fixed name, so both share it. Otherwise the program could not find the time of the question when it sees the answer.
>
> **Watch for**
>
> When nobody has answered yet, *last_us* is 0. That is not a fast answer. Look at *answered* first.
>
> Remember: A clock at the server measures the server. What ping says beyond that is the way.

> **Show the program** (closed on the page)
>
> These are the lines that measure. The whole file is `/srv/waits.c` on each host.
>
> ```c
> __u64 now = bpf_ktime_get_ns();
> __u64 *then;
> /* ... */
> if (!answer) {
>   bpf_map_update_elem(
>     &open_questions, &question,
>     &now, BPF_ANY);
>   /* ... */
> }
> /* ... */
> then = bpf_map_lookup_elem(
>     &open_questions, &question);
> if (!then)
>   return TC_ACT_UNSPEC;
> wait->last_us =
>   (now - *then) / 1000;
> ```
>
> | Word | Meaning |
> |---|---|
> | `bpf_ktime_get_ns` | The clock of the kernel, in billionths of a second. |
> | `open_questions` | A second map, for the questions that wait for an answer. It has the time of each. |
> | `question` | Who asked whom, and the number of the question, so that each answer finds its own question. |

> **What else does the program measure?** (closed on the page)
>
> A question is a ping, or a UDP packet to a port below 32768. Its answer is the packet that comes back from there. So a question to a name server is measured too, with port 53. TCP is left out.
>
> In a browser, the clock moves in steps of about 100 microseconds. So the last digits say little.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, see the whole time once more:
>
>    ```sh
>    ping -c 3 10.0.2.80
>    ```
> 2. Now let the cafe ask:
>
>    ```sh
>    ping -c 3 10.0.1.10
>    ```
>
>    Run this one on the cafe.
> 3. On the cafe, look at the map again:
>
>    ```sh
>    bpftool map dump name waits
>    ```
>
>    There is a second entry, for the pc. Its time is about 100000, because this time the way is in it.

For the reviewer: After 3 there are two entries. The second has the address 10.0.1.10, and a *last_us* a little above 100000. The example empties the map first, so it prints the same when it runs again.

### Fix the network and check it (scenario `bpf-slow-names`, fault `old-server-first`)

```text
                   ┌── ns-1    10.7.1.53
shop ──── office ──┼── ns-2    10.7.1.54
10.7.1.80          └── stock   10.7.1.90, stock.shop.test
see_waits, at eth0
```

> An office. Again and again, the shop looks up the name `stock.shop.test`, and each time that takes about five seconds. There are two name servers, ns-1 and ns-2. The program `see_waits` is attached on the shop, for both directions.
>
> **Should work:** the shop finds the name at once.
>
> 1. On the shop, see how long it takes until the first line comes:
>
>    ```sh
>    ping -c 1 stock.shop.test
>    ```
> 2. Look at the map. Port 53 is for questions about names. Compare the two name servers:
>
>    ```sh
>    bpftool map dump name waits
>    ```
> 3. See which name server the shop asks first:
>
>    ```sh
>    cat /etc/resolv.conf
>    ```
> 4. Mend this file: write it anew, as in 8.3. A change with `sed` does not work here, because the lab holds on to this file.
>
>    ```sh
>    echo nameserver ADDRESS > /etc/resolv.conf
>    ```
>
> Then choose **Check**. It watches the network for some seconds.

The terminal starts on shop. It has no other tab.

| Check | Must |
|---|---|
| `name-comes-at-once`, `asks-ns-2-first` | pass |
| `asks-ns-1-first`, `name-is-in-hosts`, `ns-2-answers` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `ns-2-answers` fails | The name server ns-2 gives no answer any more, and at first it did. Choose **Reset network**, and mend only `/etc/resolv.conf` on the shop. |
| `name-is-in-hosts` passes | The shop has the name in a list of its own now, the file `/etc/hosts`, and does not ask a name server for it. Choose **Reset network**, and mend only `/etc/resolv.conf`. |
| `asks-ns-2-first` passes | The file is right now, but this look-up still took long. Wait a few seconds, and choose **Check** again. |
| `asks-ns-1-first` fails | The first name server in the file is neither ns-1 nor ns-2, or its line is not right. It needs the word *nameserver*, a space, and one address. The picture has the addresses. |
| Any other result, first or second wrong check | Look at *answered* for port 53, and not only at *last_us*. One of the two name servers has 0 there. In which line of the file does it stand? |
| Any other result, later wrong checks | The shop asks the name servers in the order of the file. ns-1 stands first and answers nothing, so the shop waits each time. Let ns-2 stand first, or alone. |

Done: "Fixed. Lesson 30.3 is done. The shop asks the name server that answers, and does not wait any more."

Answer (shown after three wrong checks):

> ns-1 gets questions and answers none, and the shop asks it first. On the shop, let the file have ns-2 only:
>
> ```sh
> echo nameserver 10.7.1.54 > /etc/resolv.conf
> ```

Why this fix step is not the example: In the example, the program is at the server and the time is short, so the way is slow. Here it is at the host that asks, and the number that matters is the one of the answers that never came.

### Decisions for 30.3

1. **ping and no server program.** The kernel of the cafe answers a ping itself, so its own part is as short as it can be, and the way stands out.
2. **Less than 10000, and not 1000.** In the guest the time was between 200 and 500 microseconds, and once 2500. A slow phone can take longer.
3. **A question that nobody answers is an entry too,** with *answered* 0. That is what the fix step needs.
4. **The line in `/etc/resolv.conf` can stand first or alone.** The check takes both.

---

## Chapter 30 task: Three programs and no complaint

### The network (scenario `bpf-quiet-shop`, fault `old-address`)

```text
                   ┌── server    10.7.1.80, stock at TCP port 6001, cards at 6002
shop ──── office ──┤
10.7.1.10          └── archive   10.7.1.82, copies at TCP port 6003
```

Picture: yes.

> The shop runs three programs. Every few seconds, each of them opens a connection: for the *stock*, for the *cards* and for the *copies*. One of them fails every time. None of them says anything about it. Let the kernel tell you which one it is.

The task has two parts, and the terminal starts on the shop.

**Part 1: find it and mend it**

> - The kernel of the shop has no program of this chapter yet. Load `see_connects`, and attach it to the group at the top. The file is `/srv/connects.o`.
> - Wait some seconds. Then find the connection that never opens.
> - Mend it. This file on the shop says where each program connects to, and the programs read it again each time:
>
>   ```sh
>   cat /etc/shop/shop.conf
>   ```
> - The picture has the addresses as they are today.
>
> **Done when:** every connection of the shop opens, and `see_connects` is attached, so that the next failure shows too.
>
> Where to look: loading, attaching and reading the map (30.2 Two orders from one pc).

| Check | Must |
|---|---|
| `program-is-attached`, `copies-arrive`, `others-as-before` | pass |
| `program-is-loaded`, `program-has-its-name`, `copies-to-the-old-address`, `copies-to-the-archive`, `servers-listen` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `servers-listen` fails | The archive takes no copies any more, and at first it did. Choose **Reset network**, and work only on the shop. |
| `others-as-before` fails | The line of the stock or of the cards has changed, and these two were right. Choose **Reset network**, and change only the line that is wrong. |
| `program-is-loaded` fails | The kernel of the shop does not have the program `see_connects` yet. Load it first. 30.2 has the command, and here the names are the same. |
| `program-is-attached` and `program-has-its-name` fail | The kernel has the program, but on the shop it does not have the name `/sys/fs/bpf/connects`. Each host has its own names. Load it on the shop, as in 30.2. |
| `program-is-attached` fails | The program is loaded, but it is not attached, so the kernel does not run it. 30.2 has the command for the second step. |
| `copies-to-the-old-address` passes | The program is attached. Look at the map: which entry has *tried* above 0, and *opened* 0? Look for its address in the file, and then in the picture. `bpftool map dump name connects` |
| `copies-to-the-archive` passes | The address is that of the archive now, but no new copy arrives. Look at the port in the same line, and compare it with the picture. When both are right, wait a few seconds and choose **Check** again. |
| Any other result | The line of the copies has another address now, but not that of the archive. The picture has it. |

Done: "Right. Part 1 is done. All three programs of the shop get their connections, and the kernel watches them."

Answer (shown after three wrong checks):

> On the shop, load the program and attach it:
>
> ```sh
> bpftool prog load /srv/connects.o /sys/fs/bpf/connects
> ```
>
> ```sh
> bpftool cgroup attach /sys/fs/cgroup sock_ops pinned /sys/fs/bpf/connects
> ```
>
> After some seconds, the map has an entry for 10.7.1.81, port 6003, with *opened* 0. The archive has 10.7.1.82. Change that in the file:
>
> ```sh
> sed -i s/10.7.1.81/10.7.1.82/ /etc/shop/shop.conf
> ```

**Part 2: find an option in the manual**

> When a program loads without a mistake, bpftool prints nothing. But bpftool can print every message there is, with those of the verifier.
>
> **Which option does that?** Type its long name.
>
> The answer is in the manual page for programs. Look in the part *Options*, or search the page for *verifier*:
>
> ```sh
> man bpftool-prog
> ```

Accepted: `--debug` or `-d`, alone or in a whole command, with or without quotation marks and capitals, and with the long dash that a phone makes of two short ones.

| Typed | Reply |
|---|---|
| `--pretty`, `--json` | **Not this one.** It changes the form of the output, and adds no messages. |
| `--legacy`, `--bpffs`, `--mapcompat`, `--nomount`, `--use-loader` | **Not this one.** It changes how bpftool works, and not what it prints about loading. |
| `--verbose`, `--version`, `--log`, *verifier* | **Not this one.** Other programs have an option like that. Search the page for *verifier*. |
| Anything else | **Not this one.** In the manual page, search for *verifier*. The option stands in the line above that text. |

After the right word:

> **Right: `--debug`.** Its short name is `-d`. Try it on the shop. This loads the program a second time, and then takes the second one away again:
>
> ```sh
> bpftool --debug prog load /srv/connects.o /sys/fs/bpf/again; rm /sys/fs/bpf/again
> ```
>
> Most of what it prints is for people who write such programs. In between stands what the verifier says. Some lines sound like errors, but the program is loaded all the same.

Answer (after three wrong tries): The option is `--debug`, or `-d` for short.

### Decisions for the task

1. **The archive has moved,** and no program listens at the old address, so nothing answers at all. In 30.2 the cafe refused. The map shows both in the same way, and that is what a learner should see.
2. **Both parts of part 1 are checked:** the address, and the program at its hook. Somebody who finds the wrong address by reading the file still has to attach the program.
3. **The old entry stays in the map** after the fix, with *opened* 0. The task does not speak of it. `bpftool map delete` would take it out, and the manual page has it.

---

## Decisions for the chapter

1. **Three lessons and a task, as in the plan.** Counting, connections and time are its three titles.
2. **bpftool and no bpftrace.** Debian 12 has no bpftrace for 32-bit machines, and it needs a compiler of some 100 MB. bpftool reads any map, and attaches programs to a cgroup.
3. **Maps and no text output.** `bpftool map dump` prints few words, and each of them is explained.
4. **The names of the maps are found without a number.** `bpftool map dump name packets` works while only one network is up. The number of a program or a map changes from run to run, so no text quotes one as fixed.
5. **Licence.** The programs are this course's own, under MIT or GPL version 2. The kernel gives some of its functions only to programs that say GPL in their file, so both stand there. bpftool is Debian's, under GPL version 2 or BSD 2-Clause.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1.0-59-686, 32-bit, 128 MB, under v86 in headless Chromium), with bpftool 7.1.0 from Debian 12. This runs every command below and compares the result:

```sh
node bench/first-network.mjs --steps ./ebpf-observe-steps.mjs
```

On 2026-12-29 all 156 compared steps in 11 sections came out as expected, on the machine of `claude/chapters-batch-1` (chapters 11 to 24), which has the same kernel. An earlier version of the steps ran on the machine of chapters 1 to 10. The numbers of programs and maps, the times, and the order of the entries in a map change from run to run.

**eBPF in the 32-bit guest.** The kernel has `bpf()`, the classifier at an interface (`cls_bpf`, `sch_ingress`), XDP on a veth interface, kprobes, tracepoints and `sock_ops`. The steps file covers the classifier and `sock_ops`. The others were tried by hand on 2026-12-29, with programs that are not in the repository: one of each kind loaded and ran, and an XDP program dropped the packets of one address. It has no BTF of its own (`CONFIG_DEBUG_INFO_BTF` is off), and neither has Debian's other 32-bit kernel, 686-pae. So a program cannot ask for the kernel's own types. The types of the program itself are in its file, and bpftool takes the names of a map's fields from there. The programs are interpreted, and not turned into machine code.

**The example is not the answer (issue #20).** For 30.1 to 30.3, the steps file runs the example's commands and the Try it commands on
the hosts of the network to fix, and then the checks. The network was still broken each time. The command of 30.1's Try it that takes a program away is left out there: it is the first half of the fix. A second program attached for `egress` does not mend the network.

- **30.1** Accepted: the program attached for `ingress`, once or twice. Refused, each with its own hint: attached for both directions; attached nowhere; `waits.o` in its place, for either direction.
- **30.2** Accepted: attached under its name, or loaded again under another name and then attached. Refused: loaded only; the program gone; loaded on the other host. An address without a route makes no entry.
- **30.3** The time on the cafe was between 200 and 500 microseconds in most runs, and once 2500, while ping on the pc said about 105 ms. Accepted: ns-2 alone, and ns-2 before ns-1. Refused: ns-1 alone; an address that nobody has; a line with two addresses, or with a name; the name in `/etc/hosts`. `sed -i` cannot replace the file, and the page says so.
- **Task** Accepted: the program attached, and the archive's address in the file. Refused: the file mended and no program; the program loaded only, or on another host; the server's address; another port; the lines of the stock and the cards changed.
