// Lesson 19.2 A ring of five networks. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'bgp-paths-2',
  name: 'Lesson 19.2',
  machine,
  right: 'B',
  example: {
    network: ['bgp-ring', 'the network of the example'], hosts: ['pc', 'r1', 'r2', 'r3', 'r4', 'r5', 'server'], host: 'pc',
    command: 'traceroute -n -w 1 10.0.4.10',
    ran: /\n 2  10\.0\.15\.5  [^\n]*\n 3  10\.0\.45\.4  [^\n]*\n 4  10\.0\.4\.10  /,
    chips: ['traceroute -n -q 1 -w 1 10.0.4.10', 'traceroute -n -q 1 -w 1 10.0.1.10', 'birdc show route for 10.0.4.10 all', 'pkill bird', 'bird'],
  },
  fix: {
    network: ['bgp-long-way', 'the network to fix', 'takes-nothing'], hosts: ['pc', 'r1', 'r2', 'r3', 'r4', 'r5', 'server'],
    chips: ['traceroute -n -q 1 -w 1 10.7.3.10', 'birdc show route for 10.7.3.10 all', 'birdc configure', 'birdc show protocols'],
    checks: ['r2-takes-from-r3', 'r1-uses-the-short-way', 'packets-take-the-short-way', 'r2-file-is-right', 'the-long-way-is-still-known', 'nobody-typed-a-route-on-r1', 'nobody-typed-a-route-on-r2'],
    hintChecks: ['r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird', 'r4-runs-bird', 'r5-runs-bird'],
    notYet: 'Not fixed yet: the packets do not take the short way in both directions, or a way is not known any more.',
    hint(ok, wrong) {
      if (Object.keys(ok).some(name => name.endsWith('-runs-bird') && !ok[name])) return '<p>BIRD does not run on every router any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-r1'] || !ok['nobody-typed-a-route-on-r2']) return '<p>A router has a route that somebody typed. It should come from the neighbour, over the session. Choose <strong>Reset network</strong>, and change only the file.</p>';
      if (!ok['the-long-way-is-still-known']) return '<p>r1 does not have the long way from r5 any more, and at first it did. If you have just started BIRD somewhere, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['r2-file-is-right'] && !ok['r2-takes-from-r3']) return '<p>The file on r2 is right now. But BIRD reads a file only when you tell it to. On r2, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to five and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['r2-takes-from-r3'] && !ok['r2-file-is-right']) return '<p>r2 takes the news of r3 now. But the file about r3 on r2 does not say <em>export all</em> any more, so r2 announces nothing to r3. Choose <strong>Reset network</strong>, and change only the word after <em>import</em>.</p>';
      if (ok['r2-file-is-right'] && ok['r2-takes-from-r3']) return '<p>r2 has the route from r3 now. The other routers need a moment. Count to five, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>r1 can hear about the short way only from r2. r2 stands right beside r3. But at the start, the path on r2 went round the whole ring, and began with the number of r1. Does r3 announce its network to r2? Does r2 take it?</p>';
      return '<p>r3 announces its network to r2. But at the start, the file about r3 on r2 said <em>import none</em>: take nothing. It is <code>/etc/bird/r3.conf</code> on r2.</p>';
    },
    answer: '<p>r2 takes nothing from r3. On r2:</p><pre class="code-block code-form">sed -i s/none/all/ /etc/bird/r3.conf</pre><pre class="code-block code-form">birdc configure</pre>',
    passed: 'r2 takes the news of r3 again, and the way with two networks wins over the one with three.',
  },
});
