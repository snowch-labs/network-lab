// Lesson 14.1, 200 requests over a bad link. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tcp-loss-1',
  name: 'Lesson 14.1',
  machine,
  right: 'B',
  example: {
    network: ['loss-both-ends', 'the network of the example', 'both-lose-half'], hosts: ['pc', 'server'], host: 'pc',
    command: 'ping -q -c 200 -i 0.02 10.0.1.80',
    // Chance: 200 requests leave these limits less than once in ten thousand runs.
    ran: /200 packets transmitted, \d+ received, (?:6[3-9]|7\d|8[0-6])(?:\.\d+)?% packet loss/,
    chips: ['tc qdisc show dev eth0', 'tc qdisc del dev eth0 root', 'ping -q -c 200 -i 0.02 10.0.1.80', 'tc qdisc replace dev eth0 root netem loss 10%', 'ping -q -c 5 -i 0.02 10.0.1.80'],
  },
  fix: {
    network: ['loss-on-the-way', 'the network to fix', 'forgotten-test'], hosts: ['pc', 'r1', 'r2', 'server'],
    chips: ['ping -q -c 200 -i 0.02 10.7.1.1', 'tc qdisc show'],
    checks: ['nothing-gets-lost', 'r2-is-clean', 'test-line-still-loses', 'r1-is-clean'],
    notYet: 'Not fixed yet: packets still get lost between the pc and the server, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['test-line-still-loses']) return '<p>The line from r1 to the test bench loses nothing any more, or not as much as before. It was right. Choose <strong>Reset network</strong>, and look for the other setting.</p>';
      if (!ok['r1-is-clean']) return '<p>r1 loses packets towards the pc or r2 now, and at first it did not. Choose <strong>Reset network</strong>, and only take one setting away.</p>';
      if (!ok['r2-is-clean'] && wrong < 3) return '<p>r2 still loses packets on purpose. At first, ping to r1 lost nothing, and ping to r2 did. So the loss was on the line between them. A reply can get lost as well as a request. Have you looked at both ends?</p>';
      if (!ok['r2-is-clean']) return '<p>On r2, look for the line with <em>netem</em> and <em>loss</em>. After <em>dev</em> stands the name of its interface. Take the setting away there.</p>';
      return '<p>The routers lose nothing on purpose any more, but the pc still misses replies. Is there a line with <em>loss</em> on the pc or on the server? If you do not find out why, choose <strong>Reset network</strong>.</p>';
    },
    answer: '<p>r2 loses a quarter of what it sends to r1. On r2:</p><pre class="code-block code-form">tc qdisc del dev eth1 root</pre>',
    passed: 'Every request of the pc gets its reply.',
  },
});
