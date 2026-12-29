// Lesson 27.2 Two ways, three packets. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'spine-leaf-2',
  name: 'Lesson 27.2',
  machine,
  right: 'C',
  example: {
    network: ['fabric-two-ways', 'the network of the example'], hosts: ['pc', 'leaf1', 'leaf2', 'spine1', 'spine2', 'servers'], host: 'pc',
    command: 'traceroute -n -w 1 10.0.2.11',
    ran: /\n 1  10\.0\.1\.1  [^\n]*\n 2  10\.0\.([12])1\.1(?:  [\d.]+ ms){3} *\n 3  10\.0\.(?:\1)2\.2  [^\n]*\n 4  10\.0\.2\.11  /,
    chips: ['traceroute -n -q 1 -w 1 10.0.2.12', 'traceroute -n -q 1 -w 1 10.0.2.16', 'ip route', 'cat /etc/bird/ways.conf'],
  },
  fix: {
    network: ['fabric-idle-spine', 'the network to fix', 'one-way'], hosts: ['leaf1', 'leaf2', 'leaf3', 'spine1', 'spine2'],
    chips: ['ip route', 'cat /etc/bird/ways.conf', 'birdc configure', 'birdc show protocols'],
    checks: ['leaf3-has-two-ways', 'leaf1-has-two-ways', 'leaf2-has-two-ways', 'leaf3-has-both-sessions', 'nobody-typed-a-route-on-leaf1', 'nobody-typed-a-route-on-leaf2', 'nobody-typed-a-route-on-leaf3'],
    hintChecks: ['leaf3-file-is-right', 'spine1-runs-bird', 'spine2-runs-bird', 'leaf1-runs-bird', 'leaf2-runs-bird', 'leaf3-runs-bird'],
    notYet: 'Not fixed yet: not every leaf has two ways to each of the other racks, all from BGP.',
    hint(ok, wrong) {
      if (Object.keys(ok).some(name => name.endsWith('-runs-bird') && !ok[name])) return '<p>BIRD does not run on every switch any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (Object.keys(ok).some(name => name.startsWith('nobody-typed') && !ok[name])) return '<p>A leaf has a route that somebody typed. BIRD should give Linux both ways. Choose <strong>Reset network</strong>, and change only the file.</p>';
      if (!ok['leaf3-has-both-sessions']) return '<p>leaf3 does not have a session with both spines any more, and at first it did. If you have just started BIRD again, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['leaf3-file-is-right'] && !ok['leaf3-has-two-ways']) return '<p>The file on leaf3 is right now. But BIRD reads a file only when you tell it to. On leaf3, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to five and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (!ok['leaf1-has-two-ways'] || !ok['leaf2-has-two-ways']) return '<p>leaf1 and leaf2 used both ways at the start, and one of them does not any more, or its file has changed. If you have just started BIRD again somewhere, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>Look for the leaf whose routes to the other racks say <em>via</em> in the first line. In its file, does BIRD get told to use all equally good ways?</p>';
      return '<p>The leaf is leaf3. At the start, its file said <em>merge paths off</em>. On the other leaves, the last word is <em>on</em>.</p>';
    },
    answer: '<p>leaf3 uses only one of its ways. On leaf3:</p><pre class="code-block code-form">sed -i s/off/on/ /etc/bird/ways.conf</pre><pre class="code-block code-form">birdc configure</pre>',
    passed: 'Rack 3 uses both spines again.',
  },
});
