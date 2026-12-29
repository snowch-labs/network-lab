// Lesson 24.3, One network in two buildings. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tunnels-3',
  name: 'Lesson 24.3',
  machine,
  right: 'A',
  example: {
    network: ['tun-one-network', 'the network of the example'], hosts: ['pc', 'r1', 'sw1', 'sw2', 'printer'], host: 'pc',
    command: 'traceroute -n 10.0.5.20',
    ran: /\n 1  10\.0\.5\.20 /,
    chips: ['tcpdump -n -c 1 udp', 'ip neigh', 'ip link', 'bridge link', 'traceroute -n 10.0.5.20'],
  },
  fix: {
    network: ['tun-long-page', 'the network to fix', 'too-big-for-the-tunnel'], hosts: ['pc', 'sw1', 'web', 'r1', 'sw2'],
    chips: ['ping -c 1 -M do -s 1472 10.7.5.80', 'ip link', 'wget -qO - 10.7.5.80/shelves.txt', 'ping -c 1 -s 3000 10.7.5.80'],
    checks: ['pc-gets-the-long-list', 'large-ping-both-ways', 'pc-fits', 'web-fits', 'pc-reaches-web', 'way-is-as-it-was', 'switches-as-they-were', 'sw2-as-it-was'],
    hintChecks: [],
    notYet: 'Not fixed yet: a host can still send packets that are too big, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['way-is-as-it-was'] || !ok['switches-as-they-were'] || !ok['sw2-as-it-was']) return '<p>An interface of r1 or of a switch has changed. They only pass on what others send. Choose <strong>Reset network</strong>, and look for the hosts that send.</p>';
      if (!ok['pc-reaches-web']) return '<p>Even a small ping gets no reply now, and at first it did. Choose <strong>Reset network</strong>, and change only an MTU.</p>';
      if (ok['pc-fits'] && !ok['web-fits']) return '<p>The pc sends packets that fit now. But <code>eth0</code> on web still has an MTU above 1450.</p>';
      if (!ok['pc-fits'] && ok['web-fits']) return '<p>web sends packets that fit now. But <code>eth0</code> on the pc still has an MTU above 1450. The pc can remember a smaller size for ten minutes (7.3), so a ping can work for now.</p>';
      if (!ok['pc-fits'] && wrong < 3) return '<p>A switch drops in silence what does not fit into the tunnel. On sw1, <em>ip link</em> shows the MTU of <code>vxlan20</code>. Which two hosts can send packets that are larger?</p>';
      if (!ok['pc-fits']) return '<p>The tunnel takes 1450 bytes. The interface <code>eth0</code> on the pc and on web still has a larger MTU. Give both of them 1450.</p>';
      return '<p>Both hosts send packets that fit, but the list or a large ping does not get through. Choose <strong>Reset network</strong>, and change only the MTU of <code>eth0</code> on the pc and on web, to 1450.</p>';
    },
    answer: '<p>The tunnel takes packets of 1450 bytes, and the two hosts sent up to 1500. On the pc, and then on web:</p><pre class="code-block code-form">ip link set eth0 mtu 1450</pre>',
    passed: 'Both hosts send packets that fit into the tunnel.',
  },
});
