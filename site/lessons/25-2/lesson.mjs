// Lesson 25.2, Limiting a rate. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'traffic-control-2',
  name: 'Lesson 25.2',
  machine,
  right: 'C',
  example: {
    network: ['tc-one-limit', 'the network of the example'], hosts: ['pc', 'server'], host: 'pc',
    command: 'iperf3 -c 10.0.3.20 -t 3 -R', wide: true,
    // More than 1 Mbit per second arrives. With a limit on the server, as in Try it, it is about half of that.
    ran: / (?:[2-9]|1\.[2-9]\d*|[1-9]\d+)(?:\.\d+)? (?:M|G)bits\/sec +receiver/,
    chips: ['iperf3 -c 10.0.3.20 -t 3', 'tc -s qdisc show dev eth0', 'tc qdisc replace dev eth0 root tbf rate 500kbit burst 10kb latency 100ms', 'iperf3 -c 10.0.3.20 -t 3 -R'],
  },
  fix: {
    network: ['tc-wrong-side', 'the network to fix', 'limit-on-eth1'], hosts: ['guest', 'r1', 'server'],
    chips: ['iperf3 -c 10.7.5.10 -t 3 -R', 'iperf3 -c 10.7.5.10 -t 3', 'tc qdisc show'],
    checks: ['downloads-are-limited', 'uploads-are-free', 'download-is-measured', 'guest-reaches-server', 'hosts-are-free', 'server-is-free'],
    hintChecks: ['eth0-has-another-rate'],
    notYet: 'Not fixed yet: the guest should load at most 2 Mbit per second, and send without a limit.',
    hint(ok, wrong) {
      for (const [key, name] of [['hosts-are-free', 'The guest'], ['server-is-free', 'The server']])
        if (!ok[key]) return `<p>${name} has a setting of tc now, and at first it had none. Take it away there. The limit belongs on r1, for all guests.</p>`;
      if (!ok['downloads-are-limited']) {
        if (ok['eth0-has-another-rate']) return '<p>On r1, <code>eth0</code> has a limit now, but not one of 2 Mbit per second. Look at <em>rate</em> in the line that tc prints. In tc, <code>mbit</code> means megabits, and <code>mbps</code> is eight times as much.</p>';
        if (wrong >= 3) return '<p>What the guest loads leaves r1 at <code>eth0</code>. Set the limit of 2 Mbit there. If there is still one at <code>eth1</code>, take it away.</p>';
        if (!ok['uploads-are-free']) return '<p>On r1, the limit is at <code>eth1</code>. Which packets leave r1 there: those that the guest loads, or those that the guest sends?</p>';
        return '<p>There is no limit at <code>eth1</code> any more, so the guest sends freely. What the guest loads has no limit yet. At which interface does it leave r1?</p>';
      }
      if (!ok['uploads-are-free']) return '<p>The guest loads with a limit now. But the old limit is still at <code>eth1</code>, and holds back what the guest sends. Take it away.</p>';
      if (!ok['guest-reaches-server']) return '<p>The limit is in the right place, but large packets do not get through. Look at <em>burst</em> in the line that tc prints. A packet can have 1514 bytes, and the bucket has to be larger than that.</p>';
      return `<p>The settings look right, but the measurement did not. Choose <strong>Check</strong> once more. If that does not help, ${RESET}.</p>`;
    },
    answer: `<p>What the guest loads leaves r1 at <code>eth0</code>. On r1:</p>${block('tc qdisc del dev eth1 root', 'tc qdisc replace dev eth0 root tbf rate 2mbit burst 10kb latency 100ms')}<p>If the first command says <em>Cannot delete qdisc with handle of zero</em>, the limit is gone from there already.</p>`,
    passed: 'The guest loads at most 2 Mbit per second, and sends without a limit.',
  },
});
