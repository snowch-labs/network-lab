// Lesson 19.3 A number for each neighbour. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'bgp-paths-3',
  name: 'Lesson 19.3',
  machine,
  right: 'C',
  example: {
    network: ['bgp-three-ways', 'the network of the example'], hosts: ['pc', 'r1', 'r2', 'r3', 'r4', 'server'], host: 'pc',
    command: 'traceroute -n -w 1 10.0.4.10',
    ran: /\n 2  10\.0\.13\.3  [^\n]*\n 3  10\.0\.34\.4  [^\n]*\n 4  10\.0\.4\.10  /,
    chips: ['traceroute -n -q 1 -w 1 10.0.4.10', 'traceroute -n -q 1 -w 1 10.0.1.10', 'birdc show route for 10.0.4.10 all', 'cat /etc/bird/r3.conf', 'birdc configure'],
  },
  fix: {
    network: ['bgp-dear-line', 'the network to fix', 'swapped'], hosts: ['pc', 'r1', 'r2', 'r3', 'r4', 'server'],
    chips: ['traceroute -n -q 1 -w 1 10.7.4.10', 'birdc show route for 10.7.4.10 all', 'birdc configure', 'birdc show protocols'],
    checks: ['r1-uses-the-cheap-line', 'packets-take-the-cheap-line', 'dear-line-has-its-number', 'cheap-line-has-its-number', 'r1-uses-its-files', 'nobody-typed-a-route-on-r1'],
    hintChecks: ['r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird', 'r4-runs-bird'],
    notYet: 'Not fixed yet: the packets of the pc do not take the cheap line, or r1 does not have the numbers of the plan.',
    hint(ok, wrong) {
      if (Object.keys(ok).some(name => name.endsWith('-runs-bird') && !ok[name])) return '<p>BIRD does not run on every router any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-r1']) return '<p>r1 has a route that somebody typed. The numbers should decide. Choose <strong>Reset network</strong>, and change only the files.</p>';
      if (ok['dear-line-has-its-number'] && ok['cheap-line-has-its-number']) return '<p>Both files have the numbers of the plan now. But BIRD reads a file only when you tell it to. On r1, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to five and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['packets-take-the-cheap-line']) return '<p>The packets take the cheap line now. But the numbers are not those of the plan, and the next person would be misled by them. The plan says 100 for r2, and 200 for r3.</p>';
      if (ok['dear-line-has-its-number'] || ok['cheap-line-has-its-number']) return '<p>One number is as planned now, and the other one is not. When both are the same, the paths have to decide. They are equally long here, and then BIRD takes r2, which has the lower router ID.</p>';
      if (wrong < 3) return '<p>The highest number wins. Which neighbour has it now, and which one should have it?</p>';
      return '<p>At the start, each file had the number of the other line: 200 in `/etc/bird/r2.conf</p><pre class="code-block code-form">, and 100 in </pre><p>/etc/bird/r3.conf`. The plan says 100 for r2, and 200 for r3.</p>';
    },
    answer: '<p>The two numbers are the wrong way round. On r1:</p><pre class="code-block code-form">sed -i s/200/100/ /etc/bird/r2.conf</pre><pre class="code-block code-form">sed -i s/100/200/ /etc/bird/r3.conf</pre><pre class="code-block code-form">birdc configure</pre>',
    passed: 'The cheap line has the higher number, and the expensive one waits until it is needed.',
  },
});
