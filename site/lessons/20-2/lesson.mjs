// Lesson 20.2 A firm between two providers. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'bgp-policy-2',
  name: 'Lesson 20.2',
  machine,
  right: 'B',
  example: {
    network: ['bgp-three-corners', 'the network of the example'], hosts: ['pc', 'r1', 'r2', 'r3', 'user', 'server'], host: 'user',
    command: 'traceroute -n -w 1 10.0.3.10',
    ran: /\n 1  10\.0\.2\.1  [^\n]*\n 2  10\.0\.23\.3  [^\n]*\n 3  10\.0\.3\.10  /,
    chips: ['traceroute -n -q 1 -w 1 10.0.3.10', 'birdc show route export r2', 'birdc show route for 10.0.3.10', 'sed -i 5s/reject/accept/ /etc/bird/r2.conf', 'birdc configure'],
  },
  fix: {
    network: ['bgp-strangers', 'the network to fix', 'leak'], hosts: ['user', 'r1', 'r2', 'r3', 'pc', 'server'],
    chips: ['traceroute -n -q 1 -w 1 10.7.3.10', 'birdc show route export r2', 'birdc show route export r3', 'cat -n /etc/bird/r2.conf', 'cat -n /etc/bird/r3.conf', 'birdc configure'],
    checks: ['r1-tells-r2-only-its-own', 'strangers-stay-away', 'r1-file-is-right', 'r1-tells-r3-only-its-own', 'pc-reaches-server', 'pc-reaches-user', 'r2-keeps-its-numbers', 'nobody-typed-a-route-on-r1', 'nobody-typed-a-route-on-r2'],
    hintChecks: ['the-rules-for-the-firm-are-right', 'r1-file-about-r3-is-unchanged', 'r1-file-has-no-mistake', 'r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird'],
    notYet: 'Not fixed yet: r1 still announces too much or too little, or the packets of the user pass the firm.',
    hint(ok, wrong) {
      if (Object.keys(ok).some(name => name.endsWith('-runs-bird') && !ok[name])) return '<p>BIRD does not run on every router any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-r1'] || !ok['nobody-typed-a-route-on-r2']) return '<p>A router has a route that somebody typed. What r1 announces should decide. Choose <strong>Reset network</strong>, and change only the file.</p>';
      if (!ok['r2-keeps-its-numbers']) return '<p>A file on r2 has changed. r2 belongs to the provider, and the firm cannot change it. It can only decide what r1 announces. Choose <strong>Reset network</strong>, and look at the files on r1.</p>';
      if (!ok['r1-file-has-no-mistake']) return '<p>BIRD cannot read a file on r1 any more. Choose <strong>Reset network</strong>, and change only the word that is wrong.</p>';
      if (ok['r1-file-is-right'] && !ok['r1-file-about-r3-is-unchanged']) return '<p>The filter for r2 is right now. But the file about r3 was right before, and it has changed. Choose <strong>Reset network</strong>, and change only the file about r2.</p>';
      if (ok['r1-file-is-right']) return '<p>The filter for r2 is right now. But BIRD reads a file only when you tell it to. On r1, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to five and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (!ok['the-rules-for-the-firm-are-right']) return '<p>The file about r2 does not let both networks of the firm out any more. These rules were right before. Without a number, <code>sed</code> changes every line that has the word, and with another number the wrong line. Choose <strong>Reset network</strong>, and put the number of the wrong rule before the <em>s</em>.</p>';
      if (ok['strangers-stay-away']) return '<p>The packets of the user do not pass the firm any more. But the filter for r2 is not right yet: it should let the two networks of the firm out, and refuse every other one.</p>';
      if (wrong < 3) return '<p>At the start, r1 announced three networks to r2. Which of them is not the firm\'s? Which rule lets it out?</p>';
      return '<p>The third network is 10.7.3.0/24, the one of the server. r1 has it from r3. At the start, line 6 in <code>/etc/bird/r2.conf</code> on r1 let it out.</p>';
    },
    answer: '<p>Line 6 lets the network of the server out. On r1:</p><pre class="code-block code-form">sed -i 6s/accept/reject/ /etc/bird/r2.conf</pre><pre class="code-block code-form">birdc configure</pre>',
    passed: 'The firm announces only what is its own, and the strangers use the link between the providers.',
  },
});
