// Lesson 5.2, The default gateway. The steps and the routers are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'routers-2',
  name: 'Lesson 5.2',
  machine,
  right: 'C',
  example: {
    network: ['two-lans', 'the network of the example', 'pc-a-no-gateway'], hosts: ['pc-a', 'router', 'pc-b'], host: 'pc-a',
    command: 'ip route add default via 10.0.2.1',
    ran: /Nexthop has invalid gateway/,
    chips: ['ip route', 'ip route add default via 10.0.1.1', 'ping -c 1 10.0.2.10', 'ip route replace default via 10.0.1.99', 'man ip-route'],
  },
  fix: {
    network: ['three-lans', 'the network to fix', 'pc-2-no-gateway'], hosts: ['pc-2', 'router', 'pc-1', 'pc-3'],
    chips: ['ping -c 1 10.1.1.10', 'ping -c 1 10.1.3.10', 'ip route'],
    checks: ['pc-2-reaches-pc-1', 'pc-2-reaches-pc-3'],
    hintChecks: ['pc-2-has-default-route', 'pc-2-sends-to-router'],
    notYet: 'Not fixed yet: pc-2 does not reach both other networks.',
    hint(ok) {
      if (ok['pc-2-sends-to-router']) return '<p>pc-2\'s gateway is right now. Something else changed on the way: choose <strong>Reset network</strong>, and give only pc-2 a gateway.</p>';
      if (ok['pc-2-has-default-route']) return `<p>pc-2 has a gateway now, but it is not the router. On pc-2, run this and compare the address after <code>via</code> with the picture:</p>${block('ip route')}<p>To change it, use <code>replace</code> in place of <code>add</code>.</p>`;
      if (ok['pc-2-reaches-pc-1'] !== ok['pc-2-reaches-pc-3']) return '<p>pc-2 has a way to one network now, but not to the other. A route for <code>default</code> covers both.</p>';
      return `<p>On pc-2, run this. No line sends <code>default</code> through the router yet.</p>${block('ip route')}<p>The router has three addresses. Which one is on pc-2's own network? If a line begins with <code>default</code> already, use <code>replace</code> in place of <code>add</code>.</p>`;
    },
    answer: `<p>pc-2 is on net2, where the router has the address <code>10.1.2.1</code>. On pc-2:</p>${block('ip route add default via 10.1.2.1')}<p>If pc-2 already has another gateway, use <code>replace</code> in place of <code>add</code>.</p>`,
    passed: 'pc-2 sends everything for other networks to <code>10.1.2.1</code>, the router\'s address on its own network.',
  },
});
