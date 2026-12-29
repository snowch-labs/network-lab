# The practice page of Part 5: Find the fault, inside Linux

An optional page at the end of Part 5. It has one network, which the learner sees with its whole plan, and breaks it with one of 12 faults. It says only
what does not work. How such a page works, and why, is in [find-the-fault.md](find-the-fault.md). This document has what is this page's own.

| | |
|---|---|
| Page | `site/practice/find-the-fault-inside-linux/`, id `practice-5` |
| Network | `scenarios/practice-inside-linux` |
| Steps | `spike/v86/bench/find-the-fault-inside-linux-steps.mjs` |
| Browser test | `tests/find-the-fault-inside-linux-browser.cjs`, port 8212 |

**Relies on:** chapters 22 to 25 for the faults, and chapters 1 to 12 for addresses, routes, ping, `wget` and `ss`. Nothing of chapter 26 is needed.

The texts of the page are in its `index.html`, and those of its faults in its `practice-faults.mjs`. The steps file and the browser test read that file too.

## The network

A firm repairs pianos. In its house there is a machine with two containers, a switch and a router. The workshop is in another street.

```text
box                                   switch                      r1                          r2
  orders 10.30.10.50 - v-orders [10]    eth0 = trunk = box          eth0 = trunk                eth0 10.30.40.1 --- workshop
  web    10.30.20.80 - v-web    [20]    eth1 [10] desk  10.30.10.10   eth0.10 10.30.10.1                            10.30.40.10
  both in the switch sw,                eth2 [20] guest 10.30.20.10   eth0.20 10.30.20.1
  with eth0 = trunk                     eth3 = trunk = r1           eth1 203.0.113.1 = line = eth1 203.0.113.2
                                                                              tunnel wg0 (WireGuard)
```

The numbers in square brackets are VLANs. orders and web are network namespaces on box, as in chapter 22. Both routers limit what they send over the line with the same tbf.
There are seven tabs, and the plan on the page names every address, VLAN, key, route and setting.

The order of checking has six layers: Namespace, Switch, VLAN, Address and route, Tunnel, Queue. Each has two faults.

## The hints of the layers

| Layer | When it is good | When it is not |
|---|---|---|
| Namespace | Each container has its own end of a cable, its web server, and a loopback that is on. | In one namespace, something is missing that the plan has there. |
| Switch | Every interface with a cable is on, and the two switches have the ends that the plan gives them. | One interface is off, or is not in the switch where it belongs. |
| VLAN | Every port has the VLANs of the plan, and r1 has an interface for each of the two. | On one host, a VLAN is not as the plan says. |
| Address and route | Every host and container has its address, and sends its packets the way that the plan says. | One host or container has another address or another route than the plan says. |
| Tunnel | Both ends of the tunnel have the keys and the lists of the plan. | One end of the tunnel is not as the plan says. |
| Queue | The only settings of tc are the two limits of the plan. | One host has another setting of tc than the plan says. |

## The faults

| Fault | Layer | Lesson | What somebody says |
|---|---|---|---|
| `end-in-web` The cable of orders ended in the namespace web | Namespace | 22.2 | In the workshop, the list of orders does not open. Our web page opens there. |
| `page-on-box` The web server of web ran on box, and not in the namespace | Namespace | 22.1 | A customer in the waiting room says that our web page does not open. At the desk, the list of orders opens. |
| `web-unplugged` The cable of web was not plugged into the switch on box | Switch | 22.3 | A customer in the waiting room says that our web page does not open. At the desk, the list of orders opens. |
| `router-port-off` The port of the switch for r1 was off | Switch | 22.3 | In the workshop, neither the list of orders nor our web page opens. At the desk, the list of orders opens. |
| `orders-in-20` The port of orders was in VLAN 20 | VLAN | 23.1 | In the workshop, the list of orders does not open. Our web page opens there. |
| `trunk-short` The trunk to box did not carry VLAN 20 | VLAN | 23.2 | A customer in the waiting room says that our web page does not open. At the desk, the list of orders opens. |
| `address-on-card` r1 had its address for VLAN 20 on eth0 | Address and route | 23.3 | In the workshop, our web page does not open. The list of orders opens there. |
| `no-way-out` The namespace orders had no default route | Address and route | 22.1 | In the workshop, the list of orders does not open. Our web page opens there. |
| `short-list` The list of r2 did not have the network of VLAN 20 | Tunnel | 24.2 | In the workshop, our web page does not open. The list of orders opens there. |
| `last-years-key` r2 used an old private key | Tunnel | 24.2 | In the workshop, neither the list of orders nor our web page opens. At the desk, the list of orders opens. |
| `small-bucket` The limit of r1 had a bucket that was too small | Queue | 25.2 | In the workshop, our web page opens. But the long price list never comes. |
| `orders-late` The namespace orders held back everything that it sent | Queue | 25.3 | At the desk, the list of orders opens, but each time we have to wait for it. Our web page comes much sooner. |

### The cable of orders ended in the namespace web

`end-in-web`, layer Namespace, lesson 22.2. Fails with it: `desk-opens-orders`, `workshop-opens-orders`, `orders-answers-soon`, `box-namespace`, `box-address`. All other checks pass.

> In the workshop, the list of orders does not open. Our web page opens there.

- **The last hint:** The end `orders-in` is in the namespace web. Move it to orders. An end that moves is off and has lost its address, so give orders its address and its default route again.
- **A short way to find it:**
  1. The desk does not get the list of orders either. The two are in one VLAN, so r1 and the tunnel are not the reason.
  2. *ip netns exec orders ip addr* on box shows only the loopback.
  3. In web there are two ends: `web-in` and `orders-in`.
- **Its mend:** box: `ip netns exec web ip link set orders-in netns orders`; box: `ip netns exec orders ip addr add 10.30.10.50/24 dev orders-in`; box: `ip netns exec orders ip link set orders-in up`; box: `ip netns exec orders ip route add default via 10.30.10.1`
- **Another one that passes:** box: `ip netns exec web ip link del orders-in`; box: `ip link add o-port type veth peer name o-end`; box: `ip link set o-end netns orders`; box: `ip link set o-port master sw up`; box: `bridge vlan add dev o-port vid 10 pvid untagged`; box: `ip -n orders addr add 10.30.10.50/24 dev o-end`; box: `ip -n orders link set o-end up`; box: `ip -n orders route add default via 10.30.10.1`
- **Refused:** box: `ip netns exec web ip link set orders-in netns orders`. Hint: orders has an end of a cable now. But an end that moves is off afterwards, and has lost its address and its routes. Compare the address and the default route of orders with the plan.
- **Refused:** box: `ip netns exec web ip link set orders-in netns orders`; box: `ip netns exec orders ip addr add 10.30.10.50/24 dev orders-in`; box: `ip netns exec orders ip link set orders-in up`. Hint: orders has an end of a cable now. But an end that moves is off afterwards, and has lost its address and its routes. Compare the address and the default route of orders with the plan.
- **Refused:** box: `ip netns exec web ip link set orders-in netns orders`; box: `ip netns exec orders ip addr add 10.30.10.50/24 dev orders-in`; box: `ip netns exec orders ip link set orders-in up`; box: `ip netns exec orders ip route add default via 10.30.10.1`; box: `ip link set v-orders down`. Hint: orders has an end of a cable now. But an end that moves is off afterwards. On box and in its containers, is every end of a cable on, and in the switch?
- **Refused:** box: `ip netns exec web ip addr add 10.30.10.50/24 dev orders-in`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The web server of web ran on box, and not in the namespace

`page-on-box`, layer Namespace, lesson 22.1. Fails with it: `desk-opens-web`, `guest-opens-web`, `workshop-opens-web`, `workshop-gets-the-prices`, `box-namespace`. All other checks pass.

> A customer in the waiting room says that our web page does not open. At the desk, the list of orders opens.

- **The last hint:** In web, no program listens at port 80. Somebody has started its web server on box itself. Each namespace has ports of its own, so start it in web.
- **A short way to find it:**
  1. The guest gets a reply to a ping to 10.30.20.80. So the way is good, up to the namespace.
  2. On the guest, wget says *Connection refused*: nobody listens there.
  3. *ip netns exec web ss -ltn* on box has no line for port 80. The same command without the namespace has one.
- **Its mend:** box: `ip netns exec web httpd -h /srv/web`
- **Another one that passes:** box: `pkill httpd`; box: `ip netns exec orders httpd -h /srv/orders`; box: `ip netns exec web httpd -h /srv/web`
- **Refused:** box: `ip netns exec web httpd -h /srv/orders`. Hint: In web, a program listens at port 80 now, but it does not give the web page. The page is in the folder `/srv/web`. *pkill httpd* stops all web servers on box. Then start both again, each with its own folder.
- **Refused:** box: `ip netns exec web httpd -h /srv/web`; box: `ip link set v-web down`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** box: `ip addr add 10.30.20.80/24 dev sw`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The cable of web was not plugged into the switch on box

`web-unplugged`, layer Switch, lesson 22.3. Fails with it: `desk-opens-web`, `guest-opens-web`, `workshop-opens-web`, `workshop-gets-the-prices`, `box-port`, `box-vlan`. All other checks pass.

> A customer in the waiting room says that our web page does not open. At the desk, the list of orders opens.

- **The last hint:** On box, `v-web` is in no switch. Plug it into sw. A port that leaves its switch also loses its VLAN, so give it VLAN 20 again.
- **A short way to find it:**
  1. The guest gets *Destination Host Unreachable* for 10.30.20.80: nobody answers there.
  2. In web, the address is right, and the interface is on.
  3. *bridge link* on box has no line for `v-web`.
- **Its mend:** box: `ip link set v-web master sw`; box: `bridge vlan add dev v-web vid 20 pvid untagged`
- **Another one that passes:** box: `ip link set v-web master sw up`; box: `bridge vlan add vid 20 dev v-web pvid untagged`
- **Refused:** box: `ip link set v-web master sw`. Hint: The end of web is in the switch again. But a port that leaves its switch also loses its VLANs, and those on box are not yet as in the plan. For `v-web`, *bridge vlan* has to show 20 with *PVID Egress Untagged*, and no other number.
- **Refused:** box: `ip link set v-web master sw`; box: `bridge vlan add dev v-web vid 20`. Hint: The end of web is in the switch again. But a port that leaves its switch also loses its VLANs, and those on box are not yet as in the plan. For `v-web`, *bridge vlan* has to show 20 with *PVID Egress Untagged*, and no other number.

### The port of the switch for r1 was off

`router-port-off`, layer Switch, lesson 22.3. Fails with it: `desk-opens-web`, `workshop-opens-orders`, `workshop-opens-web`, `workshop-gets-the-prices`, `switch-port`. All other checks pass.

> In the workshop, neither the list of orders nor our web page opens. At the desk, the list of orders opens.

- **The last hint:** On the switch, `eth3` is off. That is the port for r1. Turn it on.
- **A short way to find it:**
  1. The workshop’s pc gets a reply from r1, at 10.30.10.1. So the tunnel is good.
  2. The desk does not get a reply from 10.30.10.1, and it gets the list of orders. So the way ends between the switch and r1.
  3. *bridge link* on the switch says *state disabled* for `eth3`.
- **Its mend:** switch: `ip link set eth3 up`
- **Another one that passes:** switch: `ip link set dev eth3 master br0 up`
- **Refused:** r1: `ip link set eth0 down`; r1: `ip link set eth0 up`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The port of orders was in VLAN 20

`orders-in-20`, layer VLAN, lesson 23.1. Fails with it: `desk-opens-orders`, `workshop-opens-orders`, `orders-answers-soon`, `box-vlan`. All other checks pass.

> In the workshop, the list of orders does not open. Our web page opens there.

- **The last hint:** On box, the port `v-orders` is in VLAN 20, and orders belongs in VLAN 10. Put the port in VLAN 10, with the words *pvid untagged*, and take it out of 20.
- **A short way to find it:**
  1. The desk does not get the list of orders either. By the plan the two are in one VLAN, so no router is on the way.
  2. In orders, the address is right, and the interface is on. *bridge link* on box has `v-orders` too.
  3. *bridge vlan* on box shows 20 for `v-orders`, and the plan says 10.
- **Its mend:** box: `bridge vlan add dev v-orders vid 10 pvid untagged`; box: `bridge vlan del dev v-orders vid 20`
- **Another one that passes:** box: `bridge vlan del dev v-orders vid 20`; box: `bridge vlan add dev v-orders vid 10 pvid untagged`
- **Refused:** box: `bridge vlan add dev v-orders vid 10 pvid untagged`. Hint: The list of orders opens again. But the VLANs of a port on box are still not those of the plan. A port can be in two: take it out of the one that is wrong.
- **Refused:** switch: `bridge vlan add dev eth1 vid 20 pvid untagged`; switch: `bridge vlan del dev eth1 vid 10`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The trunk to box did not carry VLAN 20

`trunk-short`, layer VLAN, lesson 23.2. Fails with it: `desk-opens-web`, `guest-opens-web`, `workshop-opens-web`, `workshop-gets-the-prices`, `switch-vlan`. All other checks pass.

> A customer in the waiting room says that our web page does not open. At the desk, the list of orders opens.

- **The last hint:** On the switch, `eth0` has only VLAN 10. It is the trunk to box, and the plan has VLAN 20 there too.
- **A short way to find it:**
  1. The guest gets *Destination Host Unreachable* for 10.30.20.80, and a reply from r1, 10.30.20.1.
  2. On box, web is as the plan says, and so is its port.
  3. So look at the way between the two switches. *bridge vlan* on box shows 10 and 20 for the trunk. On the switch, the trunk to box has only 10.
- **Its mend:** switch: `bridge vlan add dev eth0 vid 20`
- **Another one that passes:** switch: `bridge vlan add vid 20 dev eth0`
- **Refused:** switch: `bridge vlan add dev eth0 vid 20 pvid untagged`. Hint: The trunk to box, `eth0` of the switch, has VLAN 20 now. But the VLANs of the switch are still not those of the plan. On a trunk, the frames keep their tag: *bridge vlan* shows 10 and 20 for it, without the words *PVID* and *Egress Untagged*.
- **Refused:** switch: `bridge vlan add dev eth2 vid 10 pvid untagged`. No hint of its own: the page lists what does not work, and what the learner has changed.

### r1 had its address for VLAN 20 on eth0

`address-on-card`, layer Address and route, lesson 23.3. Fails with it: `desk-opens-web`, `workshop-opens-web`, `workshop-gets-the-prices`, `r1-address`. All other checks pass.

> In the workshop, our web page does not open. The list of orders opens there.

- **The last hint:** On r1, 10.30.20.1 is an address of `eth0`, and not of `eth0.20`. So r1 sends the packets for VLAN 20 without a tag, and the switch throws them away. Move the address to `eth0.20`.
- **A short way to find it:**
  1. The guest gets the web page. So web, its port and VLAN 20 are good.
  2. The guest does not get a reply from its router, 10.30.20.1.
  3. *ip addr* on r1 shows 10.30.20.1 under `eth0`, and the plan has it under `eth0.20`.
- **Its mend:** r1: `ip addr del 10.30.20.1/24 dev eth0`; r1: `ip addr add 10.30.20.1/24 dev eth0.20`
- **Another one that passes:** r1: `ip addr flush dev eth0`; r1: `ip link del eth0.20`; r1: `ip link add link eth0 name eth0.20 type vlan id 20`; r1: `ip addr add 10.30.20.1/24 dev eth0.20`; r1: `ip link set eth0.20 up`
- **Refused:** r1: `ip addr add 10.30.20.1/24 dev eth0.20`. Hint: On r1, `eth0.20` has its address now. But the addresses and routes of r1 are not yet those of the plan. Look at the whole list: is an address there twice?
- **Refused:** r1: `ip addr del 10.30.20.1/24 dev eth0`; r1: `ip addr add 10.30.20.1 dev eth0.20`. Hint: On r1, `eth0.20` has the address 10.30.20.1 now, but not with `/24`. Take it away, and give it again with `/24` straight after it.
- **Refused:** switch: `bridge vlan add dev eth3 vid 20 pvid untagged`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The namespace orders had no default route

`no-way-out`, layer Address and route, lesson 22.1. Fails with it: `workshop-opens-orders`, `box-address`. All other checks pass.

> In the workshop, the list of orders does not open. Our web page opens there.

- **The last hint:** The namespace orders has no default route. Each namespace has routes of its own, so add the route in orders. The plan has the address.
- **A short way to find it:**
  1. The desk gets the list of orders. So orders is there, and in its VLAN.
  2. The desk needs no router to get there, and the workshop does.
  3. *ip netns exec orders ip route* on box has no default route. web has one.
- **Its mend:** box: `ip netns exec orders ip route add default via 10.30.10.1`
- **Another one that passes:** box: `ip -n orders route replace default via 10.30.10.1 dev orders-in`
- **Refused:** box: `ip netns exec orders ip route add 10.30.40.0/24 via 10.30.10.1`. Hint: The workshop gets the list of orders again. But the addresses and routes on box are not yet those of the plan. Does orders have a *default* route, so that it can answer everybody? And does box have an address of its own?
- **Refused:** box: `ip netns exec orders ip route add default via 10.30.10.10`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The list of r2 did not have the network of VLAN 20

`short-list`, layer Tunnel, lesson 24.2. Fails with it: `workshop-opens-web`, `workshop-gets-the-prices`, `r2-tunnel`. All other checks pass.

> In the workshop, our web page does not open. The list of orders opens there.

- **The last hint:** On r2, the line *allowed ips* has only 10.30.10.0/24. Name both networks of the house, with a comma between them. The key is in a command below the terminal.
- **A short way to find it:**
  1. The desk gets the web page. So the house is good.
  2. A ping from the workshop to 10.30.20.80 gets *Destination Host Unreachable*, and the message comes from r2, 10.30.40.1.
  3. r2 has the route into the tunnel. But *wg show* there does not have 10.30.20.0/24 after *allowed ips*.
- **Its mend:** r2: `wg set wg0 peer 2V819/OxJgFKN6UkuVONvCUwvLnnFK2kWkN6MDI96gA= allowed-ips 10.30.10.0/24,10.30.20.0/24`
- **Another one that passes:** r2: `wg set wg0 peer 2V819/OxJgFKN6UkuVONvCUwvLnnFK2kWkN6MDI96gA= endpoint 203.0.113.1:51820 allowed-ips 10.30.20.0/24,10.30.10.0/24`
- **Refused:** r2: `wg set wg0 peer 2V819/OxJgFKN6UkuVONvCUwvLnnFK2kWkN6MDI96gA= allowed-ips 10.30.20.0/24`. Hint: The workshop gets the web page now, but not the list of orders any more. The new list takes the place of the old one. Name both networks, with a comma between them and no space.
- **Refused:** r2: `wg set wg0 peer 2V819/OxJgFKN6UkuVONvCUwvLnnFK2kWkN6MDI96gA= allowed-ips 0.0.0.0/0`. Hint: Both pages open in the workshop. But the tunnel of r2 is not yet as the plan says. Its list has the two networks of the house, each with `/24`, and nothing else.
- **Refused:** r2: `wg set wg0 peer 2V819/OxJgFKN6UkuVONvCUwvLnnFK2kWkN6MDI96gA= allowed-ips 10.30.10.0/24,10.30.20.80`. Hint: Both pages open in the workshop. But the tunnel of r2 is not yet as the plan says. Its list has the two networks of the house, each with `/24`, and nothing else.
- **Refused:** r2: `wg set wg0 peer 2V819/OxJgFKN6UkuVONvCUwvLnnFK2kWkN6MDI96gA= allowed-ips 10.30.10.0/24,10.30.20.0/24`; box: `ip link set v-orders down`. No hint of its own: the page lists what does not work, and what the learner has changed.

### r2 used an old private key

`last-years-key`, layer Tunnel, lesson 24.2. Fails with it: `workshop-opens-orders`, `workshop-opens-web`, `workshop-gets-the-prices`, `r2-tunnel`. All other checks pass.

> In the workshop, neither the list of orders nor our web page opens. At the desk, the list of orders opens.

- **The last hint:** The public key of r2 is not the one of the plan, so r1 does not know r2. The right private key is in the file `/etc/wireguard/private.key` on r2. Give it to `wg0`.
- **A short way to find it:**
  1. In the house, everything opens. The workshop’s pc gets a reply from r2, and none from r1 at 10.30.10.1.
  2. r1 and r2 reach each other over the line: r2 gets a reply from 203.0.113.1.
  3. *wg show* has no line *latest handshake*, on r1 or on r2. On r2, the public key is not the one of the plan.
- **Its mend:** r2: `wg set wg0 private-key /etc/wireguard/private.key`
- **Another one that passes:** r2: `wg set wg0 listen-port 51820 private-key /etc/wireguard/private.key`
- **Refused:** r1: `wg set wg0 peer v4PwKuT/6vWZQOmP5XOjI+gIFDU4VI/E49iVfcruCDU= endpoint 203.0.113.2:51820 allowed-ips 10.30.40.0/24`. Hint: The two routers know each other again. But r2 still has another key than the plan says. Give r2 the key of the plan, and r1 the public key that belongs to it.
- **Refused:** r2: `wg set wg0 private-key /etc/wireguard/private.key`; r2: `wg set wg0 peer 2V819/OxJgFKN6UkuVONvCUwvLnnFK2kWkN6MDI96gA= allowed-ips 10.30.20.0/24`. Hint: r2 has the key of the plan now. But something else of its tunnel is not as the plan says. Is `wg0` on? Compare its port and its list with the plan.
- **Refused:** r2: `wg genkey > /etc/wireguard/private.key`; r2: `wg set wg0 private-key /etc/wireguard/private.key`. Hint: On r2, the file `/etc/wireguard/private.key` has another key now than the plan says. Choose **Reset network**, which brings the right one back.
- **Refused:** r2: `ip link set wg0 down`; r2: `ip link set wg0 up`. No hint of its own: the page lists what does not work, and what the learner has changed.

### The limit of r1 had a bucket that was too small

`small-bucket`, layer Queue, lesson 25.2. Fails with it: `workshop-gets-the-prices`, `r1-queue`. All other checks pass.

> In the workshop, our web page opens. But the long price list never comes.

- **The last hint:** On r1, the limit at `eth1` has a burst of 1 KB. A packet that is larger than the bucket never leaves. The plan has 10 KB.
- **A short way to find it:**
  1. Short pages come, and long ones do not. So the size matters.
  2. From the workshop, a ping to 10.30.20.80 gets a reply, and the same ping with *-s 1200* gets none. On the desk both get one.
  3. So look at the two ends of the line. *tc qdisc show* says *burst 10Kb* on r2, and *burst 1Kb* on r1.
- **Its mend:** r1: `tc qdisc replace dev eth1 root tbf rate 2mbit burst 10kb latency 100ms`
- **Another one that passes:** r1: `tc qdisc del dev eth1 root`; r1: `tc qdisc add dev eth1 root netem rate 2mbit`
- **Refused:** r1: `tc qdisc del dev eth1 root`. Hint: The price list comes. But r1 has no limit at `eth1` any more, and the plan has one. Set it again as in the plan.
- **Refused:** r1: `ip link set wg0 mtu 900`. Hint: The price list comes. But the settings of tc on r1 are not those of the plan. Compare every line that does not say *noqueue*.
- **Refused:** r1: `tc qdisc replace dev eth1 root tbf rate 8mbit burst 10kb latency 100ms`. Hint: The price list comes. But the settings of tc on r1 are not those of the plan. Compare every line that does not say *noqueue*.
- **Passes too:** r1: `tc qdisc replace dev eth1 root tbf rate 2mbit burst 10000 latency 100ms`

### The namespace orders held back everything that it sent

`orders-late`, layer Queue, lesson 25.3. Fails with it: `orders-answers-soon`, `box-queue`. All other checks pass.

> At the desk, the list of orders opens, but each time we have to wait for it. Our web page comes much sooner.

- **The last hint:** In the namespace orders, `orders-in` has a setting of tc: netem with a delay. The plan has none there. Take it away.
- **A short way to find it:**
  1. On the desk, compare a ping to 10.30.10.50 with one to 10.30.20.80. The first one takes much longer, although no router is on its way.
  2. *tc qdisc show* on box shows no setting. But a namespace has interfaces of its own.
  3. *ip netns exec orders tc qdisc show* shows netem with a delay.
- **Its mend:** box: `ip netns exec orders tc qdisc del dev orders-in root`
- **Another one that passes:** box: `ip netns exec orders tc qdisc replace dev orders-in root noqueue`
- **Refused:** box: `ip netns exec orders tc qdisc replace dev orders-in root netem delay 10ms`. Hint: The desk does not wait as long as before. But tc still has a setting on box or in a container, and the plan has none there.
- **Refused:** box: `tc qdisc replace dev v-orders root netem delay 0ms`. No hint of its own: the page lists what does not work, and what the learner has changed.

## Decisions

1. **Containers on a host, and hosts behind tabs.** The namespaces of chapter 22 are made on one host. The switch, the routers and the other hosts have tabs, as in chapters 23 to 25. So one network needs all four chapters.
2. **The voice decides what the learner knows.** The workshop, the desk and the customer each say only what they see. So faults of three layers share one sentence, and each sentence is still true. The first step is to
   find out who else has the trouble.
3. **No fault is a number of speed.** `small-bucket` drops every large packet, on any device, and r2 has the same setting with the right number. `orders-late` holds back each packet for 600 ms. The learner compares two containers, and the check takes
   the fastest of six pings, which has to be below 400 ms.
4. **WireGuard, and not GRE or VXLAN.** It has two kinds of mistakes that stay as they are and that a command shows: the list and the key. A wrong endpoint or a wrong port is no fault here, because the
   other end corrects it as soon as it sends something.
5. **Nobody types a key.** The old private key is in a file beside the right one, in every network of this page. For the list, there is a command to tap for each of the two routers, so that they do not say where the fault is.
6. **An end is found by its cable, and not by its name.** The checks ask which end on box belongs to the cable of a namespace. So a new cable with other names is a right mend.
7. **A limit with netem counts too,** when it has the rate of the plan, as in lesson 25.2.
8. **`as-planned` makes each host from nothing,** and the build uses the same file, `/etc/lab/plan`. So there is one description of the plan, and namespaces, switches and tunnels that a learner has made go away. It takes 6 seconds against 18 for a build.
9. **The switches have no delay before a port passes frames** (`forward_delay 0`), so that no check comes too early after a port is turned on.
10. **Checks wait for the tunnel.** After a new key, WireGuard can take five seconds to try again. `settled` waits for a reply through the tunnel, for ten seconds at most, before all other checks. `settled-r1` lets r1 forget hardware addresses, because a new cable has a new one.
11. **r1's route into the tunnel names a source address.** Without it, the messages of r1 have the address of the line, and r2 drops them, so a trace from the workshop has stars.
12. **Left out:** the C programs of chapter 26, which would need the compiler on the page; a too large MTU (24.3), because r1 tells the sender about it here; and a VLAN interface with the wrong number (23.3), because no lesson
    has a command that shows the number.

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), on the site's own machine, with this scenario. In `spike/v86`:

```sh
node bench/first-network.mjs --steps ./find-the-fault-inside-linux-steps.mjs
```

It has 295 expectations, and each of them held in one run of the final files. For every fault they prove:

- the fault makes the listed checks fail, and all others pass;
- what the short way to find it says, as far as a command shows it;
- each refused mend above gives the listed result, and the page has the hint above for it. No such hint fits before the learner has changed anything;
- the page's mend and another one pass every check.

They also prove that every host is back to the plan after a learner has changed much, and that a build with a fault gives the same as the fault on a network that runs.

`tests/find-the-fault-inside-linux-browser.cjs` goes through every fault once on the page, half of them at 390 px light and half at 1200 px dark, with the page's own mend typed on its hosts. It also uses a Check before the mend,
three wrong mends, the hints of one fault at each width, the answer, Reset network, a reload, Another fault and the end. It takes 7 minutes here. With the browser's processor at a third of its speed, and the test of
[Find the fault](find-the-fault.md) beside it on the same four processors, both passed too.

What the guest and the review taught:

- `pkill -f "httpd -h /srv/web"` also ends the shell that runs it, because the words stand in its own command line. The pattern begins with `^`.
- With `address-on-card`, r1 still answers the ARP question of the guest for 10.30.20.1. So the ping is lost without a message, and does not say *Destination Host Unreachable*.
- A wrong endpoint of WireGuard went away with the first packet of the other end (decision 4).
- With the network up, 26 of 95 MB of memory are free.
- A hint that asks only whether a page opens can blame the wrong thing. So a hint about the web server asks the web server, and one about the key asks for the key.

**Not verified**

- Nothing was run on a real phone. No learner has tried the page.
- That WireGuard says nothing when it is given its own public key for the other end is known from its source, and was not run.
