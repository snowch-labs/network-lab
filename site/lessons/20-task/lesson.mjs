// The task of chapter 20, A policy for two providers. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

// What was typed, without quotation marks, a prompt or words around it. A phone can turn a dash into a longer one.
const plain = typed => typed.replace(/["'`\u00ab\u00bb\u2018\u2019\u201c\u201d()?[\]]/g, '').replace(/[\u2010-\u2015\u2212]/g, '-')
  .replace(/[.;:!]$/, '').replace(/^[\w-]*# ?/, '').replace(/^(?:use |with )?(?:the )?(?:option )?/i, '').replace(/^(?:sudo )?(?:\S*\/)?ping /i, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'bgp-policy-task',
  name: 'The chapter 20 task',
  machine,
  fix: {
    network: ['bgp-policy-task', 'the network with two providers', 'not-joined-yet'], hosts: ['r1', 'pc', 'r2', 'r3', 'r4', 'server', 'backup'],
    chips: ['cat -n /etc/bird/r2.conf', 'cat -n /etc/bird/r3.conf', 'birdc configure', 'birdc show route', 'traceroute -n -q 1 -w 1 10.7.5.10'],
    checks: ['both-ways-are-ready', 'server-goes-by-r3', 'backup-goes-by-r2', 'r1-tells-r2-only-its-own', 'r1-tells-r3-only-its-own', 'nobody-typed-a-route-on-r1'],
    hintChecks: ['r2-form-is-filled', 'r1-files-have-no-mistake', 'r1-takes-from-both', 'r2-file-lets-only-its-own-out', 'normal-is-lower', 'special-is-higher', 'r3-file-lets-only-its-own-out', 'r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird', 'r4-runs-bird'],
    word: 'Right.',
    notYet: 'Not yet: r1 does not do everything that the policy says.',
    hint(ok) {
      if (!ok['nobody-typed-a-route-on-r1']) return '<p>r1 has a route that somebody typed. The filters should do the work. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['r2-runs-bird'] || !ok['r3-runs-bird'] || !ok['r4-runs-bird']) return '<p>BIRD does not run on r2, r3 and r4 any more, and at first it did. These routers belong to others. Choose <strong>Reset network</strong>, and work only on r1.</p>';
      if (!ok['r2-form-is-filled']) return '<p>In the form on r1, there is still a word in capitals. OWN and REST become <em>accept</em> or <em>reject</em>. NORMAL and SPECIAL become numbers.</p>';
      if (!ok['r1-files-have-no-mistake']) return '<p>BIRD cannot read a file on r1. When you start BIRD, or let it read the file again, its message names the file and the line: <em>r2.conf:4</em> is line 4 of the file about r2. If you do not find the mistake, choose <strong>Reset network</strong>.</p>';
      if (!ok['r1-takes-from-both']) return '<p>In one of the files, the import filter does not end with <em>accept</em> any more, so r1 does not take the routes of this provider. Point 4 of the policy needs both. Without a number, <code>sed</code> changes every line that has the word. Choose <strong>Reset network</strong>, and put the number of one line before the <em>s</em>.</p>';
      if (!ok['r2-file-lets-only-its-own-out']) return '<p>Look at the export filter in the file about r2, and at point 1 of the policy. What happens to the firm\'s own network, and what to every other one?</p>';
      if (!ok['normal-is-lower']) return '<p>The highest number wins, and normally that should be the one of r3. At the start, it was 100. So the number in place of NORMAL has to be lower than the one of r3. With equal numbers, r2 would win here, because it has the lower router ID.</p>';
      if (!ok['special-is-higher']) return '<p>For the network of the backup, r2 should win. So the number in place of SPECIAL has to be higher than the one of r3, which was 100 at the start.</p>';
      if (!ok['r3-file-lets-only-its-own-out']) return '<p>The file about r2 is right now. But your colleague\'s file about r3 is not. Compare its export filter, rule by rule, with point 1 of the policy.</p>';
      if (!ok['r1-runs-bird']) return '<p>Both files are right now. But no BIRD runs on r1 to read them. Start it there: type <code>bird</code>.</p>';
      return '<p>Both files are right now. But BIRD reads a file only when you tell it to. On r1, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to five and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
    },
    answer: '<p>On r1, fill in the form. Any number below 100 is right for NORMAL, and any number above 100 for SPECIAL:</p><pre class="code-block code-form">sed -i s/NORMAL/50/ /etc/bird/r2.conf</pre><pre class="code-block code-form">sed -i s/SPECIAL/200/ /etc/bird/r2.conf</pre><pre class="code-block code-form">sed -i s/OWN/accept/ /etc/bird/r2.conf</pre><pre class="code-block code-form">sed -i s/REST/reject/ /etc/bird/r2.conf</pre><p>In the file about r3, the last rule lets everything out:</p><pre class="code-block code-form">sed -i 8s/accept/reject/ /etc/bird/r3.conf</pre><pre class="code-block code-form">bird</pre><p>If BIRD runs on r1 already, use this in place of the last line: <em>birdc configure</em>. If you have changed something else before, choose <strong>Reset network</strong> first.</p>',
    passed: 'The policy of the firm is in its two files, and r1 follows it.',
  },
  question: {
    // The option alone, or in a whole command, with other options and an address around it.
    keepCase: true,
    accept: when(/^(?:[^I]* )?-[nqv46]*I(?:[ ,]?(?:\S+)?(?: .*)?)?$/),
    replies: [
      [when(/^i\b/i), '<p><strong>Almost.</strong> An option begins with a dash.</p>'],
      [when(/^-i/), '<p><strong>Almost.</strong> Capitals matter here. The small one sets how long ping waits between two pings.</p>'],
      [when(/^-s/i), '<p><strong>Not this one.</strong> It is about a size, and not about an address.</p>'],
      [when(/^-[cw]/i), '<p><strong>Not this one.</strong> It is about how many pings there are, or how long ping waits.</p>'],
      [when(/^-n/), '<p><strong>Not this one.</strong> It is about the names of hosts.</p>'],
      [when(/^-B/), '<p><strong>Not this one.</strong> It keeps the address that ping has chosen. You want to choose it yourself.</p>'],
      [when(/^-/), '<p><strong>Not this one.</strong> Look for an option whose text speaks of the source address.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> Look in the section <code>OPTIONS</code> for an option whose text speaks of the source address.</p>',
    answer: '<p>The option is <code>-I</code>.</p>',
    right: '<p><strong>Right: <code>-I</code>.</strong> Once part 1 is done, try it on r1:</p><pre class="code-block code-form">ping -c 1 -I 10.7.1.1 10.7.5.10</pre><p>Without it, a router can seem to be cut off when only its own pings are. The option also takes the name of an interface, and then ping sends out of this one.</p>',
  },
});
