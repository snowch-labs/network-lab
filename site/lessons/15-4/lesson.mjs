// Lesson 15.4, Three of a hundred packets. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tcp-throughput-4',
  name: 'Lesson 15.4',
  machine,
  right: 'C',
  example: {
    network: ['radio-loses-packets', 'the network of the example'], hosts: ['pc', 'server'], host: 'pc',
    command: 'iperf3 -c 10.0.2.80 -t 4',
    ran: /\s(?:\d+ Kbits|1\.\d+ Mbits)\/sec +receiver/, wide: true,
    chips: ['iperf3 -c 10.0.2.80 -t 4', 'iperf3 -c 10.0.2.80 -t 4 -C bbr', 'sysctl net.ipv4.tcp_congestion_control'],
  },
  fix: {
    network: ['radio-ship', 'the network to fix', 'shore-uses-cubic'], hosts: ['ship', 'shore'],
    chips: ['cat /srv/speed.txt', 'sysctl net.ipv4.tcp_congestion_control'],
    checks: ['maps-come-with-bbr'],
    hintChecks: ['shore-has-bbr', 'ship-has-bbr', 'shore-has-cubic'],
    notYet: 'Not fixed yet: the maps still come with a congestion control that does not suit the radio.',
    hint(ok, wrong) {
      if (ok['shore-has-bbr']) return '<p>The setting is right now, but no new map has come with it yet. Wait a few seconds, and choose <strong>Check</strong> again. If it stays so, choose <strong>Reset network</strong>.</p>';
      if (ok['ship-has-bbr']) return '<p>The ship uses BBR now, but the maps are not faster. The ship only receives them. Which host sends the text, and so has the congestion window?</p>';
      if (ok['shore-has-cubic'] && wrong < 3) return '<p>The maps still come with CUBIC. Which host sends them? Measure from there with both, and compare the lines with <em>receiver</em>. In the other direction no text gets lost, so there you see hardly any difference.</p>';
      if (ok['shore-has-cubic']) return '<p>The shore sends the maps, and it still uses CUBIC. Its measurements show that BBR gets several times as much through. Set <em>bbr</em> on the shore.</p>';
      return '<p>The shore uses neither CUBIC nor BBR now. <em>reno</em> is older than both, and slows down after each loss too. Set <em>bbr</em> on the shore.</p>';
    },
    answer: '<p>The shore sends the maps, so its congestion control counts. BBR is several times as fast as CUBIC over this radio. On the shore:</p><pre class="code-block code-form">sysctl -w net.ipv4.tcp_congestion_control=bbr</pre>',
    passed: 'The maps come with BBR now, and a lost packet does not slow them down. On the ship, wait for the next map, and look at its speed again.',
  },
});
