// Lesson 6.4, How far does a route reach? The steps and the routers are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'routing-tables-4',
  name: 'Lesson 6.4',
  machine,
  right: 'A',
  noun: 'routers',
  example: {
    network: ['routes-four-lans', 'the network of the example'], hosts: ['r1', 'r2', 'r3'], host: 'r1',
    command: 'ip route get 10.0.7.10', wide: true,
    ran: /^10\.0\.7\.10 via 10\.0\.2\.2 dev eth0 /,
    chips: ['ip route get 10.0.8.10', 'ping -c 1 10.0.7.1', 'ip route add 10.0.6.0/22 via 10.0.2.2', 'ip route'],
  },
  fix: {
    network: ['routes-wide-summary', 'the network to fix', 'summary-22'], hosts: ['pc', 'r1', 'r2', 'r3'],
    chips: ['ping -c 1 10.6.6.1', 'ip route', 'ip route get 10.6.6.1'],
    checks: ['pc-reaches-lan4', 'pc-reaches-lan5', 'pc-reaches-lan6', 'lan4-goes-to-r2', 'lan5-goes-to-r2', 'lan6-goes-to-r3', 'r1-default-to-r3'],
    hintChecks: ['lan6-router-goes-to-r3', 'old-summary-is-there'],
    notYet: 'Not fixed yet: not every packet for the three networks gets to its router and back.',
    hint(ok, wrong) {
      if (!ok['r1-default-to-r3']) return '<p>r1\'s default route went to r3, and that was right. Choose <strong>Reset network</strong>, and mend only the routes for the networks in the picture.</p>';
      for (const lan of [4, 5]) if (!ok[`lan${lan}-goes-to-r2`]) return `<p>r1 does not send all packets for 10.6.${lan}.0/24 to r2 now. Both 10.6.4.0/24 and 10.6.5.0/24 are behind r2. Which prefix covers two networks, and begins at 4?</p>`;
      if (ok['lan6-goes-to-r3']) return '<p>r1\'s routes are right now. Something else changed on the way: choose <strong>Reset network</strong>, and change only routes on r1.</p>';
      if (ok['lan6-router-goes-to-r3']) return '<p>Packets for 10.6.6.1 go to r3 now, but not packets for every address of 10.6.6.0/24. Give the route the whole network, with <code>/24</code> at the end.</p>';
      if (wrong < 3 || !ok['old-summary-is-there']) return `<p>r1 does not send packets for 10.6.6.1 to r3 yet. On r1, find the route that it uses for this address. Which networks does that route cover, from the first to the last?</p>${block('ip route get 10.6.6.1\nip route')}`;
      return '<p>r1\'s route 10.6.4.0/22 covers 10.6.4.0 to 10.6.7.0, so 10.6.6.0/24 is in it. There are two ways out: a summary that covers only two networks, or one more route with a longer prefix for 10.6.6.0/24, through r3.</p>';
    },
    answer: `<p>The summary 10.6.4.0/22 covers four networks, and only two of them are behind r2. On r1, put a smaller one in its place:</p>${block('ip route del 10.6.4.0/22\nip route add 10.6.4.0/23 via 10.6.2.2')}<p>Or keep it, and add a route with a longer prefix:</p>${block('ip route add 10.6.6.0/24 via 10.6.3.3')}`,
    passed: 'r1 sends each network to the router that has it.',
  },
});
