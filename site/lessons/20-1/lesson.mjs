// Lesson 20.1 A filter with two rules. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'bgp-policy-1',
  name: 'Lesson 20.1',
  machine,
  right: 'B',
  example: {
    network: ['bgp-two-lines', 'the network of the example'], hosts: ['pc', 'r1', 'r2', 'server', 'shop'], host: 'r1',
    command: 'birdc show route protocol r2',
    ran: /ready\.\s+Table master4:\s+10\.0\.2\.0\/24 +unicast \[r2 [\d:.]+\] \* \(100\) \[AS65002i\]\s+via 10\.0\.12\.2 on eth1\s*$/,
    chips: ['birdc show route protocol r2', 'cat -n /etc/bird/r2.conf', 'sed -i 5s/reject/accept/ /etc/bird/r2.conf', 'birdc configure', 'ping -c 1 10.0.3.10'],
  },
  fix: {
    network: ['bgp-bad-news', 'the network to fix', 'takes-everything'], hosts: ['pc', 'r1', 'r2', 'r3', 'r4', 'server'],
    chips: ['ping -c 1 10.7.4.10', 'birdc show route for 10.7.4.10 all', 'cat -n /etc/bird/r2.conf', 'birdc configure'],
    checks: ['r1-refuses-the-wrong-route', 'pc-reaches-server', 'r1-file-is-right', 'r1-takes-the-network-of-r2', 'nobody-typed-a-route-on-r1'],
    hintChecks: ['the-rule-for-r2-is-right', 'r1-file-has-no-mistake', 'r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird', 'r4-runs-bird'],
    notYet: 'Not fixed yet: r1 does not refuse the wrong route, or the pc gets no reply.',
    hint(ok, wrong) {
      if (Object.keys(ok).some(name => name.endsWith('-runs-bird') && !ok[name])) return '<p>BIRD does not run on every router any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-r1']) return '<p>r1 has a route that somebody typed. The filter should do the work. Choose <strong>Reset network</strong>, and change only the file.</p>';
      if (!ok['r1-file-has-no-mistake']) return '<p>BIRD cannot read a file on r1 any more. Choose <strong>Reset network</strong>, and change only the word that is wrong.</p>';
      if (ok['r1-file-is-right']) return '<p>The filter is right now. But BIRD reads a file only when you tell it to. On r1, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to five and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (!ok['the-rule-for-r2-is-right']) return '<p>The rule for 10.7.2.0/24, the network of r2, does not take it any more. It was right before. Without a number, <code>sed</code> changes every line that has the word, and with another number the wrong line. Choose <strong>Reset network</strong>, and put the number of the wrong rule before the <em>s</em>.</p>';
      if (ok['pc-reaches-server']) return '<p>The pc reaches the server now. But the filter for r2 is not as it should be: r1 takes 10.7.2.0/24 from r2, and refuses the rest. The next mistake at r2 would come in again.</p>';
      if (wrong < 3) return '<p>Go through the filter from the top, with the route 10.7.4.0/24. Does the first rule fit it? What does the next one do?</p>';
      return '<p>At the start, line 5 said <em>accept</em>, without <em>if</em>: take every other route too. It should refuse them. The line is in <code>/etc/bird/r2.conf</code> on r1.</p>';
    },
    answer: '<p>The last rule takes everything. On r1:</p><pre class="code-block code-form">sed -i 5s/accept/reject/ /etc/bird/r2.conf</pre><pre class="code-block code-form">birdc configure</pre>',
    passed: 'r1 takes from r2 only what belongs to r2, and a wrong number there does no harm here.',
  },
});
