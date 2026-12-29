// Lesson 25.3, Delay, jitter and loss. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'traffic-control-3',
  name: 'Lesson 25.3',
  machine,
  right: 'A',
  example: {
    network: ['tc-far-away', 'the network of the example'], hosts: ['pc', 'server'], host: 'pc',
    command: 'ping -c 15 -i 0.3 10.0.4.20', wide: true,
    // Some replies before 300 ms and some after: the delay with its jitter. A delay at both ends would begin at 400 ms.
    ran: /^(?=[^]*time=2\d\d(?:\.\d+)? ms)(?=[^]*time=[34]\d\d ms)/,
    chips: ['ping -c 15 -i 0.02 10.0.4.20', 'tc qdisc replace dev eth0 root netem delay 300ms', 'ping -c 5 10.0.4.20', 'tc qdisc replace dev eth0 root netem delay 300ms 100ms loss 20%', 'tc qdisc show dev eth0', 'ping -c 15 -i 0.3 10.0.4.20'],
  },
  fix: {
    network: ['tc-test-line', 'the network to fix', 'shortest-and-longest'], hosts: ['tester', 'r1', 'server'],
    chips: ['ping -c 15 -i 0.3 10.7.7.10', 'tc qdisc show'],
    checks: ['delay-is-right', 'jitter-is-right', 'nothing-is-lost', 'hosts-are-as-before', 'server-is-as-before', 'no-ping-is-too-fast'],
    hintChecks: ['delay-is-tiny', 'there-is-a-delay', 'both-sides-have-a-delay'],
    notYet: 'Not fixed yet: the pings do not all take between 100 and 200 ms.',
    hint(ok, wrong) {
      for (const [key, name] of [['hosts-are-as-before', 'The tester'], ['server-is-as-before', 'The server']])
        if (!ok[key]) return `<p>${name} has a setting of tc now, and at first it had none. Take it away there. Only r1 plays the bad line.</p>`;
      if (!ok['nothing-is-lost']) return '<p>r1 does more now than hold packets back: tc also shows a loss, a rate or another setting there. Take the setting away, and set only the delay and the jitter.</p>';
      if (!ok['there-is-a-delay']) return '<p>r1 holds nothing back any more, so every ping is fast. Set a delay and a jitter at one of its interfaces.</p>';
      if (ok['delay-is-tiny']) return '<p>On r1, tc prints <em>us</em> in the line with the delay. These are millionths of a second. Write <em>ms</em> straight after both numbers.</p>';
      if (ok['both-sides-have-a-delay'] && !(ok['delay-is-right'] && ok['jitter-is-right'])) return '<p>Both interfaces of r1 have a setting now. Each ping passes both, on the way there and back, so their times add up. Take one of the two away.</p>';
      if (!ok['delay-is-right'] && ok['jitter-is-right']) return '<p>The jitter is right: 50 ms to each side. But the delay is not. Which time is in the middle between 100 and 200?</p>';
      if (ok['delay-is-right'] && !ok['jitter-is-right']) return '<p>The delay is right: 150 ms is the middle. But the jitter is not. How far is it from there to 100, and to 200?</p>';
      if (!ok['delay-is-right'] && wrong < 3) return '<p>The first number is not the shortest time, and the second one is not the longest. The first is the middle of all times. The second says how far they go from there to each side.</p>';
      if (!ok['delay-is-right']) return '<p>The middle between 100 and 200 ms is 150 ms. From there it is 50 ms to each side. Set these two at <code>eth1</code>.</p>';
      return `<p>The setting is right, but the pings did not show it. Choose <strong>Check</strong> once more. If that does not help, ${RESET}.</p>`;
    },
    answer: `<p>The setting said 100 ms, give or take 200 ms. The middle between 100 and 200 ms is 150 ms, and from there it is 50 ms to each side. On r1:</p>${block('tc qdisc replace dev eth1 root netem delay 150ms 50ms')}`,
    passed: 'Every ping takes between 100 and 200 ms now.',
  },
});
