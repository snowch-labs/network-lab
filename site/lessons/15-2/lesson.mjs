// Lesson 15.2, A printer without paper. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tcp-throughput-2',
  name: 'Lesson 15.2',
  machine,
  right: 'C',
  example: {
    network: ['window-printer', 'the network of the example'], hosts: ['pc', 'printer'], host: 'pc',
    command: 'tcpdump -n -ttttt -r /srv/pc.pcap',
    ran: /^(?![^]*win 0, length 0[^]*length 1460)[^]*win 0, length 0[^]*win 64240, length 0[^]*win 0, length 0/, wide: true,
    chips: ['tcpdump -n -ttttt -r /srv/pc.pcap', 'ss -tn', 'ss -tnp', 'echo yes > /srv/paper.txt'],
  },
  fix: {
    network: ['window-studio', 'the network to fix', 'films-hangs'], hosts: ['studio', 'store'],
    chips: ['tcpdump -n -c 20 tcp', 'ss -tanp'],
    checks: ['films-arrive', 'photos-was-left-alone', 'music-was-left-alone'],
    notYet: 'Not fixed yet: one program still gets nothing, or one was stopped that worked.',
    hint(ok, wrong) {
      if (!ok['photos-was-left-alone'] || !ok['music-was-left-alone']) return '<p>You have stopped a program that worked, and its connection broke off. Choose <strong>Reset network</strong>, and look for <em>win 0</em> before you stop one.</p>';
      if (wrong < 3) return '<p>One port of the store answers with <em>win 0</em> each time. On the store, one connection has bytes under <em>Recv-Q</em>, and they stay there. Which program stands at the end of this line?</p>';
      return '<p>Port 6003 has no room. It belongs to the program <em>films</em>. Stop it with <em>pkill films</em>. If that does not help, choose <strong>Reset network</strong>.</p>';
    },
    answer: '<p>The packets from port 6003 have <em>win 0</em>, and <em>films</em> has bytes under <em>Recv-Q</em> that it does not read. On the store:</p><pre class="code-block code-form">pkill films</pre>',
    passed: 'The program <em>films</em> reads again, and r1 can stay.',
  },
});
