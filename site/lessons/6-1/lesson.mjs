// Lesson 6.1, When several routes fit. The steps and the routers are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'routing-tables-1',
  name: 'Lesson 6.1',
  machine,
  right: 'C',
  noun: 'routers',
  example: {
    network: ['routes-three-ways', 'the network of the example'], hosts: ['r1', 'r2', 'r3', 'r4'], host: 'r1',
    command: 'ip route get 10.7.3.5', wide: true,
    ran: /^10\.7\.3\.5 via 10\.0\.1\.4 dev eth0 /,
    chips: ['ip route get 10.7.9.1', 'ip route get 10.8.1.1', 'ip route del 10.7.3.0/24', 'ip route get 10.7.3.5', 'ip route', 'man ip-route'],
  },
  fix: {
    network: ['routes-old-way', 'the network to fix', 'old-route'], hosts: ['pc', 'r1', 'r2', 'r3', 'server'],
    chips: ['ping -c 1 10.6.7.10', 'ip route', 'ip route get 10.6.7.10'],
    checks: ['pc-reaches-server', 'r1-sends-net7-to-r2', 'r1-default-to-r2'],
    hintChecks: ['r1-sends-server-to-r2'],
    notYet: 'Not fixed yet: not every packet for the server\'s network gets to r2 and back.',
    hint(ok) {
      if (!ok['r1-default-to-r2']) return '<p>r1\'s default route went to r2, and that was right. Choose <strong>Reset network</strong>, and mend only the route that sends the server\'s packets the wrong way.</p>';
      if (ok['r1-sends-net7-to-r2']) return '<p>r1 sends packets for the server\'s network to r2 now. Something else changed on the way: choose <strong>Reset network</strong>, and change only one route on r1.</p>';
      if (ok['r1-sends-server-to-r2']) return `<p>r1 sends packets for the server to r2 now, but not for every address of 10.6.7.0/24. On r1, look at the routes. The old route for the network is still there. Take it away, or change it.</p>${block('ip route')}`;
      return `<p>r1 does not send packets for the server to r2 yet. Its default route would, but another route also fits 10.6.7.10. On r1, run both, and look for the line of the list with the same address after <code>via</code>.</p>${block('ip route get 10.6.7.10\nip route')}`;
    },
    answer: `<p>r1 has a route for 10.6.7.0/24 through r3, and its prefix is longer than the default route's. Take it away, on r1:</p>${block('ip route del 10.6.7.0/24')}<p>Then the default route leads to r2. Or change the route:</p>${block('ip route replace 10.6.7.0/24 via 10.6.12.2')}`,
    passed: 'No longer prefix leads to r3 any more, so the server\'s packets go to r2.',
  },
});
