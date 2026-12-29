// Lesson 6.3, A packet that nobody can deliver. The steps and the routers are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'routing-tables-3',
  name: 'Lesson 6.3',
  machine,
  right: 'C',
  noun: 'routers',
  example: {
    network: ['routes-circle', 'the network of the example'], hosts: ['pc', 'r1', 'r2'], host: 'pc',
    command: 'traceroute -n -q 1 -w 1 -m 6 10.0.9.10', wide: true,
    ran: /\n\s*1\s+10\.0\.1\.1 [^\n]*\n\s*2\s+10\.0\.12\.2 [^\n]*\n\s*3\s+10\.0\.1\.1 [^\n]*\n\s*4\s+10\.0\.12\.2 /,
    // Linux limits how often a host answers a probe: a second run at once would print stars.
    also: {before: 'sleep 3'},
    chips: ['ping -c 1 10.0.9.10', 'ip route get 10.0.9.10', 'ip route', 'ip route del default'],
  },
  fix: {
    network: ['routes-loop', 'the network to fix', 'r3-sends-back'], hosts: ['r1', 'r2', 'r3', 'r4', 'server'],
    chips: ['traceroute -n -q 1 -w 1 -m 6 10.6.45.5', 'ip route', 'ping -c 1 10.6.45.5'],
    checks: ['r1-reaches-server', 'r3-sends-net45-to-r4', 'r2-sends-to-r3'],
    hintChecks: ['r3-sends-server-to-r4', 'r3-sends-back-to-r2'],
    notYet: 'Not fixed yet: not every packet for the server\'s network takes the straight way there and back.',
    hint(ok, wrong) {
      if (!ok['r2-sends-to-r3']) return '<p>r2 sent packets for the server\'s network to r3, and that was right. It does not any more. Choose <strong>Reset network</strong>, and look at the other router in the loop.</p>';
      if (ok['r3-sends-net45-to-r4']) return '<p>r3 sends packets for the server\'s network to r4 now. Something else changed on the way: choose <strong>Reset network</strong>, and change only one route.</p>';
      if (ok['r3-sends-server-to-r4']) return `<p>The server's packets go to r4 now, but not packets for every address of its network, 10.6.45.0/24. On r3, look at the routes. One route for the whole network has to lead to 10.6.34.4.</p>${block('ip route')}`;
      if (!ok['r3-sends-back-to-r2']) return '<p>r3 does not send the server\'s packets back to r2 any more, but it does not send them to r4 either. On r3, set a route for 10.6.45.0/24, with r4\'s address on net34 after <code>via</code>. If Linux refuses it, choose <strong>Reset network</strong>.</p>';
      return wrong < 3
        ? `<p>The loop is still there. Trace the way from r1: two routers take turns. In the picture, which of them is nearer to the server? Where should that one send the packet, and what does its route say?</p>${block('traceroute -n -q 1 -w 1 -m 6 10.6.45.5')}`
        : '<p>The loop is between r2 and r3. r2 is right: the server is behind r3. But r3\'s route for the server goes back to r2.</p>';
    },
    answer: `<p>In the trace, r2 (10.6.12.2) and r3 (10.6.23.3) take turns. The server is behind r3, so r2 is right. On r3:</p>${block('ip route replace 10.6.45.0/24 via 10.6.34.4')}`,
    passed: 'r3 sends the packets on to r4, so they leave the loop and get to the server.',
  },
});
