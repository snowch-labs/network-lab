// Lesson 25.1, A ping beside a large file. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'traffic-control-1',
  name: 'Lesson 25.1',
  machine,
  right: 'B',
  example: {
    network: ['tc-shared-line', 'the network of the example'], hosts: ['pc', 'laptop', 'router', 'server'], host: 'pc',
    command: 'ping -c 5 10.0.2.10', wide: true,
    // The last replies are late. With the short queue of Try it, none takes 0.3 seconds.
    ran: /time=(?:[3-9]\d\d|\d{4,}) ms[^]*time=(?:[3-9]\d\d|\d{4,}) ms/,
    chips: ['tc -s qdisc show dev eth1', 'tc qdisc replace dev eth1 root netem rate 1mbit limit 10', 'ping -c 10 10.0.2.10'],
  },
  fix: {
    network: ['tc-full-queue', 'the network to fix', 'long-queues'], hosts: ['desk', 'tablet', 'r1', 'r2', 'server'],
    chips: ['ping -c 5 10.7.3.10', 'tc -s qdisc show dev eth0', 'tc -s qdisc show dev eth1'],
    checks: ['desk-waits-little', 'full-queue-is-short', 'line-down-is-as-fast', 'line-up-is-as-fast'],
    hintChecks: ['empty-queue-is-short', 'full-queue-is-too-short', 'full-queue-was-changed'],
    notYet: 'Not fixed yet: the desk still waits, or the line has changed.',
    hint(ok, wrong) {
      const line = (host, name) => `<p>On ${host}, <code>${name}</code> does not say <em>rate 2Mbit</em> any more. The line itself carries 2 Mbit per second, so this has to stay. Set it again, together with the limit, or ${RESET}.</p>`;
      if (!ok['line-down-is-as-fast']) return line('r2', 'eth0');
      if (!ok['line-up-is-as-fast']) return line('r1', 'eth1');
      if (ok['full-queue-is-too-short']) return '<p>On r2, there is almost no room left at <code>eth0</code>: a packet that has to wait is dropped. Let 10 packets wait.</p>';
      if (ok['full-queue-was-changed']) return '<p>This is the right queue, and it is shorter now. But more than 10 packets can still wait at <code>eth0</code> of r2. Set the limit to 10.</p>';
      if (!ok['full-queue-is-short'] && ok['empty-queue-is-short'] && wrong < 3) return '<p>You have changed the queue on r1. Was anything waiting in it? The file comes from the server. Which router sends it over the line?</p>';
      if (!ok['full-queue-is-short'] && wrong < 3) return '<p>Compare <em>backlog</em> at the two ends of the line: <code>eth1</code> on r1, and <code>eth0</code> on r2. At one of them, hardly anything waits.</p>';
      if (!ok['full-queue-is-short']) return '<p>The file goes from the server over r2 to the shop. So its packets wait on r2, at <code>eth0</code>. Set the limit there to 10.</p>';
      return `<p>The queue is short now, but the pings are still late or get lost. Wait a few seconds and choose <strong>Check</strong> again. If that does not help, ${RESET}.</p>`;
    },
    answer: `<p>The file comes from the server, so its packets wait on r2, in front of the line. On r2:</p>${block('tc qdisc replace dev eth0 root netem rate 2mbit limit 10')}`,
    passed: 'The file still loads at the speed of the line, and the desk hardly waits.',
  },
});
