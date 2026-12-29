// Lesson 6.2, Several routes to one place. The steps and the routers are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'routing-tables-2',
  name: 'Lesson 6.2',
  machine,
  right: 'B',
  noun: 'routers',
  example: {
    network: ['routes-two-links', 'the network of the example', 'two-routes'], hosts: ['r1', 'r2', 'r3', 'server'], host: 'r1',
    command: 'traceroute -n -w 1 10.0.2.10', wide: true,
    ran: /\n\s*1\s+10\.0\.12\.2(?:\s+[\d.]+ ms){3}\s*\n\s*2\s+10\.0\.2\.10 /,
    // Linux limits how often a host answers a probe: a second run at once would print stars.
    also: {before: 'sleep 1'},
    chips: ['ip link set eth0 down', 'ip route', 'traceroute -n -w 1 10.0.2.10', 'ip link set eth0 up', 'ip route add 10.0.2.0/24 via 10.0.12.2 metric 100'],
  },
  fix: {
    network: ['routes-backup', 'the network to fix', 'backup-first'], hosts: ['office', 'fibre', 'mobile', 'server'],
    chips: ['traceroute -n -q 1 -w 1 10.6.9.10', 'ip route', 'ping -c 1 10.6.9.10'],
    checks: ['office-uses-fibre', 'backup-is-there', 'office-reaches-server'],
    hintChecks: ['server-through-fibre', 'fibre-is-there', 'links-are-on'],
    notYet: 'Not fixed yet: fibre does not carry everything, or there is no backup.',
    hint(ok) {
      if (!ok['links-are-on']) return '<p>One of the office\'s two links is off, and both were on. Choose <strong>Reset network</strong>, and change only a route.</p>';
      if (!ok['fibre-is-there']) return '<p>The office has no default route through fibre now. Add one through 10.6.21.2. Its metric has to be lower than that of the backup through mobile.</p>';
      if (!ok['backup-is-there']) return '<p>The office has no default route through mobile now, so it has no backup. Add one through 10.6.22.3, with a higher metric than the one through fibre.</p>';
      if (ok['office-uses-fibre']) return '<p>The routes of the office are right now. Something else changed: choose <strong>Reset network</strong>, and change only one route on the office\'s router.</p>';
      if (ok['server-through-fibre']) return '<p>Packets for the server go through fibre now, but packets for other addresses do not. The default routes decide about those. Compare all their metrics. If you have added one, is the old one still there?</p>';
      return `<p>The office does not send packets for the server to fibre yet. On the office's router, look at the routes, and compare the metrics of all the default routes. Which one does Linux use? If you have added one, is the old one still there?</p>${block('ip route')}`;
    },
    answer: `<p>The route through mobile has metric 50, and the one through fibre 100. The lower one wins, so give mobile a higher one. On the office's router:</p>${block('ip route del default via 10.6.22.3\nip route add default via 10.6.22.3 metric 200')}`,
    passed: 'The fast link carries the packets, and the backup waits until it is needed.',
  },
});
