// Lesson 17.1, One ping, how many replies?. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'ospf-1',
  name: 'Lesson 17.1',
  machine,
  right: 'C',
  example: {
    network: ['ospf-one-packet', 'the network of the example'], hosts: ['pc', 'printer', 'r1', 'r2'], host: 'pc',
    command: 'ping -c 2 224.0.0.5',
    ran: /64 bytes from 10\.0\.1\.([12]): icmp_seq=1 [^\n]*\n64 bytes from 10\.0\.1\.(?!\1)[12]: icmp_seq=1 [^\n]*\n64 bytes from 10\.0\.1\.[12]: icmp_seq=2 /,
    chips: ['tcpdump -n -c 2', 'ip -4 maddr', 'ping -c 2 224.0.0.1', 'ping -c 2 224.0.0.5', 'ip addr'],
  },
  fix: {
    network: ['ospf-not-joined', 'the network to fix', 'silent-router'], hosts: ['pc', 'r1', 'r2', 'r3', 'r4'],
    chips: ['ping -c 2 224.0.0.5', 'ip -4 maddr', 'pgrep -a bird'],
    checks: ['r3-hears-the-others', 'all-routers-reply'],
    hintChecks: ['r3-runs-bird', 'r3-is-in-the-group', 'r1-runs-bird', 'r2-runs-bird', 'r4-runs-bird'],
    notYet: 'Not fixed yet: not all four routers reply to the group and hear each other.',
    hint(ok, wrong) {
      if (!ok['r1-runs-bird'] || !ok['r2-runs-bird'] || !ok['r4-runs-bird']) return '<p>BIRD does not run on one of the other routers any more, and at first it did. Choose <strong>Reset network</strong>, and change only the router that is missing.</p>';
      if (ok['r3-runs-bird']) return '<p>BIRD runs on r3 now. It may need a moment to hear the others. Choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['r3-is-in-the-group']) return '<p>r3 is in the group now, and replies to the ping. But no program there reads the hellos of the others. Start the one that speaks OSPF.</p>';
      if (wrong < 3) return '<p>Each reply names the router that it comes from. Compare the replies with the addresses in the picture. Which router does not reply? The list on that router shows which group is missing.</p>';
      return '<p>The router is r3. No program called <em>bird</em> runs there. Start it: type its name on r3.</p>';
    },
    answer: '<p>BIRD does not run on r3, so nobody there has joined the group. On r3:</p><pre class="code-block code-form">bird</pre>',
    passed: 'r3 is in the group, and hears what the other routers say.',
  },
});
