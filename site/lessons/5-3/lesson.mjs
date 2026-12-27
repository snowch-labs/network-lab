// Lesson 5.3, traceroute shows each router on the way. The steps and the routers are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'routers-3',
  name: 'Lesson 5.3',
  machine,
  right: 'B',
  example: {
    network: ['r1-to-r4', 'the network of the example'], hosts: ['r1', 'r2', 'r3', 'r4'], host: 'r1',
    command: 'traceroute -n -q 1 -w 1 10.0.34.4', wide: true,
    ran: /\n\s*1\s+10\.0\.12\.2 [^]*\n\s*2\s+10\.0\.23\.3 [^]*\n\s*3\s+10\.0\.34\.4 /,
    // Linux limits how often a host answers a probe: a second run at once would print stars.
    also: {before: 'sleep 1'},
    chips: ['traceroute -n -q 1 -w 1 10.0.12.1', 'traceroute 10.0.34.4', 'ping -c 1 10.0.34.4', 'man traceroute'],
  },
  fix: {
    network: ['long-way-round', 'the network to fix', 'r2-goes-through-r4'], hosts: ['r1', 'r2', 'r3', 'r4', 'r5'],
    chips: ['traceroute -n -q 1 -w 1 10.0.35.5', 'ip route', 'ping -c 1 10.0.35.5'],
    checks: ['path-is-short', 'reaches-r5'],
    hintChecks: ['r2-has-route-to-r5', 'r2-sends-to-r3'],
    notYet: 'Not fixed yet: the trace from r1 to r5 is not r2, r3 and r5.',
    hint(ok) {
      if (!ok['r2-has-route-to-r5']) return '<p>r2 has no route to r5\'s network through another router now. Set one on r2, with <code>replace</code>. After <code>via</code> goes the address of the router that r2 should send to.</p>';
      if (ok['r2-sends-to-r3']) return '<p>r2 sends packets for r5 straight to r3 now. Something else changed: choose <strong>Reset network</strong>, and change only one route.</p>';
      if (!ok['reaches-r5']) return '<p>r1 could reach r5 before, and now it cannot. Choose <strong>Reset network</strong>, and change only the one wrong route.</p>';
      return `<p>On r1, run this. Find the first line with a router that should not be there. The router on the line above sent the packet to it.</p>${block('traceroute -n -q 1 -w 1 10.0.35.5')}`;
    },
    answer: `<p>The trace shows r2, then r4 (<code>10.0.24.4</code>). So r2 sends the packets to r4, and its route to r5's network is wrong. On r2:</p>${block('ip route replace 10.0.35.0/24 via 10.0.23.3')}`,
    passed: 'r2 sends packets for r5 straight to r3 again, one router fewer.',
  },
});
