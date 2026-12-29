// Lesson 11.4, To another network. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'ipv6-4',
  name: 'Lesson 11.4',
  machine,
  right: 'C',
  example: {
    network: ['ip6-two-tables', 'the network of the example'], hosts: ['pc', 'r1', 'web'], host: 'pc',
    command: 'ping -c 1 2001:db8:0:2::80',
    ran: /^ping: connect: Network is unreachable\n/,
    chips: ['ip route add default via 2001:db8:0:1::1', 'ping -c 1 2001:db8:0:2::80', 'ip route', 'ip -6 route', 'traceroute -n 2001:db8:0:2::80'],
  },
  fix: {
    network: ['ip6-one-way', 'the network to fix', 'r2-lost-a-route'], hosts: ['r1', 'r2', 'pc', 'web'],
    chips: ['ip route', 'ip -6 route', 'ping -c 1 2001:db8:7:3::80'],
    checks: ['pc-reaches-web', 'whole-network-has-a-way-back', 'ipv4-works', 'r1-reaches-web', 'r1-sends-to-r2', 'pc-uses-r1', 'web-uses-r2', 'r1-forwards', 'r2-forwards'],
    hintChecks: ['r2-has-a-route'],
    notYet: "Not fixed yet: the pc's network gets no reply from web with IPv6, or something changed that was right.",
    hint(ok, wrong) {
      if (!ok['ipv4-works'] || !ok['r1-reaches-web'] || !ok['r1-sends-to-r2'] || !ok['pc-uses-r1'] || !ok['web-uses-r2'] || !ok['r1-forwards'] || !ok['r2-forwards']) return `<p>Something changed that was right: a route, an address, or a router that passes packets on. So ${RESET}, and add only one route.</p>`;
      if (ok['pc-reaches-web']) return `<p>The pc gets its reply now, but another address on its network does not. The route has to be for the whole network, with <code>/64</code>.</p>`;
      if (ok['r2-has-a-route']) return `<p>r2 has a new route, but the pc still gets no reply. The route has to be for the pc's network, 2001:db8:7:1::/64, and lead to r1's address on net2, 2001:db8:7:2::1. Take a wrong route away first, as in 6.1.</p>`;
      return wrong < 3
        ? `<p>r1 gets a reply from web, so the way there is right as far as web. The pc's ping gets there too. Which router does not know the way back to the pc's network?</p>`
        : `<p>For IPv4, r2 has the route <em>10.7.1.0/24 via 10.7.2.1</em>. For IPv6 it has none like it. The network is 2001:db8:7:1::/64, and r1 is 2001:db8:7:2::1 there.</p>`;
    },
    answer: `<p>r2 has no IPv6 route to the pc's network, so web's reply is lost there. On r2:</p>
<pre class="code-block code-form">ip route add 2001:db8:7:1::/64 via 2001:db8:7:2::1</pre>`,
    passed: "IPv6 has its way back now, as IPv4 has.",
  },
});
