// Lesson 7.1, When a packet does not arrive. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

mountLesson({
  id: 'icmp-mtu-1',
  name: 'Lesson 7.1',
  machine,
  right: 'C',
  example: {
    network: ['icmp-no-host', 'the network of the example'], hosts: ['pc', 'r1', 'r2', 'server'], host: 'pc',
    command: 'ping -c 1 10.0.3.99',
    ran: /\nFrom 10\.0\.12\.2 icmp_seq=1 Destination Host Unreachable\n/,
    chips: ['tcpdump -n -c 2 icmp', 'ping -c 1 10.0.3.99', 'ping -c 1 10.0.9.10'],
  },
  fix: {
    network: ['icmp-lost-reply', 'the network to fix', 'no-way-back'], hosts: ['pc', 'r1', 'r2', 'r3', 'server'],
    chips: ['ping -c 1 10.7.3.10', 'tcpdump -n -c 3 icmp', 'ip route'],
    checks: ['pc-reaches-server', 'r2-sends-net1-to-r1'],
    hintChecks: ['r2-sends-pc-to-r1', 'r2-knows-no-way', 'request-arrives', 'pc-gets-past-r1'],
    notYet: 'Not fixed yet: a reply from the server does not find its way back to the whole network of the pc.',
    hint(ok, wrong) {
      if (ok['r2-sends-net1-to-r1']) return '<p>r2 knows the way back to the pc now. Something else changed on the way: choose <strong>Reset network</strong>, and add only the one route.</p>';
      if (!ok['pc-gets-past-r1']) return '<p>The pc does not get as far as r1\'s other side now, and at first it did. Choose <strong>Reset network</strong>, and add only the one route.</p>';
      if (!ok['request-arrives']) return '<p>r1\'s own pings do not reach the server now, and at first they did. Choose <strong>Reset network</strong>, and add only the one route.</p>';
      if (ok['r2-sends-pc-to-r1']) return '<p>r2 sends packets for the pc to r1 now, but not for every address of its network, 10.7.1.0/24. Give the route the whole network.</p>';
      if (!ok['r2-knows-no-way']) return '<p>r2 has a route for the pc\'s address now, but it does not lead to r1. In the picture, the pc\'s network is behind r1. What is r1\'s address on net12?</p>';
      return wrong < 3
        ? `<p>On the server, run this:</p>${block('tcpdump -n -c 3 icmp')}<p>One line comes from neither the pc nor the server. Which router has the address that it begins with, and what does it say?</p>`
        : '<p>The message comes from 10.7.23.2, and that is r2. It says that r2 has no route for the pc\'s address, so r2 drops the server\'s reply. Give r2 a route for 10.7.1.0/24 through r1.</p>';
    },
    answer: `<p>The request arrives, and the server replies. r2 drops the reply, because it has no route to the pc's network, and tells the server. On r2:</p>${block('ip route add 10.7.1.0/24 via 10.7.12.1')}`,
    passed: 'r2 dropped the reply, and told the server about it. Now it knows the way back to the pc.',
  },
});
