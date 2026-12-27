// Lesson 5.5, When only one side has a route. The steps and the routers are in lesson-form.mjs.
// The run also starts tcpdump on pc-b, and step 3 shows the packets that it saw there.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'routers-5',
  name: 'Lesson 5.5',
  machine,
  right: 'A',
  example: {
    network: ['two-lans', 'the network of the example', 'pc-b-no-gateway'], hosts: ['pc-a', 'router', 'pc-b'], host: 'pc-a',
    command: 'ping -c 3 -W 1 10.0.2.10',
    ran: /3 packets transmitted, 0 received/,
    also: {
      // End a tcpdump of an earlier run, start one with files of its own, and wait until it listens.
      before: `on pc-b 'pkill -x tcpdump; rm -f /tmp/seen.txt /tmp/said.txt; timeout 60 tcpdump -n -l -i eth0 icmp > /tmp/seen.txt 2>/tmp/said.txt & for i in $(seq 100); do grep -q "listening on" /tmp/said.txt 2>/dev/null && break; sleep 0.1; done'`,
      after: `on pc-b 'sleep 0.5; pkill -x tcpdump; cat /tmp/seen.txt'`,
      into: '[data-seen]',
      label: '[data-seen-run]',
      // What the text under it says: three requests, and no reply.
      shows: text => (text.match(/ICMP echo request/g) ?? []).length === 3 && !/echo reply/.test(text),
    },
    chips: ['ping -c 1 10.0.1.10', 'ping -c 1 10.0.2.10', 'ip route add default via 10.0.2.1', 'ping -c 3 -W 1 10.0.2.10', 'ip route', 'man tcpdump'],
  },
  fix: {
    network: ['r1-to-r4', 'the network to fix', 'r3-no-route-back'], hosts: ['r1', 'r2', 'r3', 'r4'],
    chips: ['ping -c 1 -W 1 10.0.34.4', 'traceroute -n -q 1 -w 1 -m 4 10.0.34.4', 'ping -c 1 10.0.12.1', 'ip route', 'sysctl net.ipv4.ip_forward'],
    checks: ['reaches-r4', 'r1-route-unchanged', 'r2-forwards', 'r3-forwards'],
    hintChecks: ['r3-has-route-to-r1', 'r3-sends-back-to-r2'],
    notYet: 'Not fixed yet: r1 still gets no reply from r4.',
    hint(ok) {
      if (!ok['r1-route-unchanged']) return '<p>r1\'s route changed, and it was right. Choose <strong>Reset network</strong>, and look at the way back from r4 to r1.</p>';
      if (!ok['r2-forwards'] || !ok['r3-forwards']) return '<p>Both r2 and r3 were forwarding, and one of them has stopped. Choose <strong>Reset network</strong>. Only a route is missing.</p>';
      if (ok['r3-sends-back-to-r2'] && !ok['reaches-r4']) return '<p>r3 has its route back now. Something else changed: choose <strong>Reset network</strong>, and add only one route.</p>';
      if (ok['r3-has-route-to-r1'] && !ok['r3-sends-back-to-r2']) return '<p>r3 has a route to r1 now, but it does not go through r2. Which of r2\'s addresses is on a network that r3 joins? To change the route, use <code>replace</code> in place of <code>add</code>.</p>';
      return `<p>The requests reach r4, so look at the way back. On r4, run this. The line that begins with <em>From</em> has the address of the router that cannot send the packet on.</p>${block('ping -c 1 10.0.12.1')}`;
    },
    answer: `<p>r3 knows net23 and net34, because it has an address on each. It has no route to r1's network, so it drops r4's replies. On r3:</p>${block('ip route add 10.0.12.0/24 via 10.0.23.2')}<p>If r3 already has another route to that network, use <code>replace</code> in place of <code>add</code>.</p>`,
    passed: 'r3 has a route to r1\'s network again, so r4\'s replies get back to r1.',
  },
});
