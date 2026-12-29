// Lesson 15.1, Three links to the server. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tcp-throughput-1',
  name: 'Lesson 15.1',
  machine,
  right: 'C',
  example: {
    network: ['speed-three-links', 'the network of the example'], hosts: ['pc', 'r1', 'r2', 'server'], host: 'pc',
    command: 'iperf3 -c 10.0.3.80 -t 3',
    ran: /\s[1-5]\.\d+ Mbits\/sec +receiver/, wide: true,
    chips: ['iperf3 -c 10.0.3.80 -t 3', 'iperf3 -c 10.0.2.2 -t 3', 'iperf3 -c 10.0.1.1 -t 3'],
  },
  fix: {
    network: ['speed-old-limit', 'the network to fix', 'forgotten-limit'], hosts: ['pc', 'r1', 'r2', 'server'],
    chips: ['iperf3 -c 10.7.1.1 -t 3', 'tc qdisc show'],
    checks: ['path-is-fast', 'hall-has-no-limit', 'line-keeps-its-speed-out', 'line-keeps-its-speed-back'],
    notYet: 'Not fixed yet: the copies are still slow, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['line-keeps-its-speed-out'] || !ok['line-keeps-its-speed-back']) return '<p>The line has lost a limit that was right. In each direction it carries 10 Mbit/s, and not more. Choose <strong>Reset network</strong>, and look for a limit that is not at the line.</p>';
      if (!ok['hall-has-no-limit'] && wrong < 3) return '<p>Compare the three measurements. At first the way to r1 had about 19 Mbit/s, the way to r2 about 9, and the way to the server less than 1. So which link is slow, and which router sends into it?</p>';
      if (!ok['hall-has-no-limit']) return '<p>r2 sends into the hall, and something there lets only 1 Mbit/s through. On r2, look for the line with <em>rate 1Mbit</em>. After <em>dev</em> stands the interface.</p>';
      return '<p>r2 does not hold anything back towards the hall any more, but the pc still does not get through fast. Measure once more on the pc. If you do not find out why, choose <strong>Reset network</strong>.</p>';
    },
    answer: '<p>r2 has a limit of 1 Mbit/s towards the hall. Its other limit belongs to the line. On r2:</p><pre class="code-block code-form">tc qdisc del dev eth1 root</pre>',
    passed: 'The pc uses the whole line again.',
  },
});
