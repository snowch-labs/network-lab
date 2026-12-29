// The task of chapter 19, Clear a line before the repair. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

// What was typed, without quotation marks, a prompt or words around it. A phone can turn one dash or two into a longer one.
const plain = typed => typed.replace(/["'`\u00ab\u00bb\u2018\u2019\u201c\u201d()?[\]]/g, '').replace(/[\u2010-\u2015\u2212]{2}/g, '--').replace(/[\u2010-\u2015\u2212](?=[a-z]{2})/g, '--').replace(/[\u2010-\u2015\u2212]/g, '-')
  .replace(/[.;:!]$/, '').replace(/^[\w-]*# ?/, '').replace(/^(?:use |with )?(?:the )?(?:option )?/i, '').replace(/^(?:sudo )?(?:\S*\/)?traceroute /i, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'bgp-paths-task',
  name: 'The chapter 19 task',
  machine,
  fix: {
    network: ['bgp-paths-task', 'the network before the repair', 'not-ready'], hosts: ['pc', 'r1', 'r2', 'r3', 'r4', 'r5', 'server'],
    chips: ['traceroute -n -q 1 -w 1 10.7.3.10', 'traceroute -n -q 1 -w 1 10.7.1.10', 'birdc show route for 10.7.3.10 all', 'birdc show route for 10.7.1.10 all', 'birdc configure'],
    checks: ['r1-uses-the-long-way', 'r3-uses-the-long-way', 'packets-take-the-long-way', 'short-way-is-ready-on-r1', 'short-way-is-ready-on-r3', 'nobody-typed-a-route-on-r1', 'nobody-typed-a-route-on-r3'],
    hintChecks: ['r2-is-unchanged', 'r4-is-unchanged', 'r5-is-unchanged', 'r5-knows-it-from-r4', 'r4-may-announce', 'r1-prefers-r5', 'r3-prefers-r4', 'r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird', 'r4-runs-bird', 'r5-runs-bird'],
    word: 'Right.',
    notYet: 'Not yet: the packets of one direction still take the short way, or a way is not ready.',
    hint(ok) {
      if (Object.keys(ok).some(name => name.endsWith('-runs-bird') && !ok[name])) return '<p>BIRD does not run on every router any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-r1'] || !ok['nobody-typed-a-route-on-r3']) return '<p>A router has a route that somebody typed. BGP should choose the way. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['short-way-is-ready-on-r1'] || !ok['short-way-is-ready-on-r3']) return '<p>r1 or r3 does not have the short way from r2 any more, and it has to stay ready. If you have just changed a file, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (!ok['r2-is-unchanged'] || !ok['r4-is-unchanged'] || !ok['r5-is-unchanged']) return '<p>On r2, r4 or r5, something has changed that was right. These routers only pass the news on. They keep the number 100, and take what their neighbours announce. Only the routers at the two ends choose a way. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['r4-may-announce']) return '<p>r1 can take the long way only when it knows it. The news about the server has to come round the ring: from r3 to r4, from r4 to r5, and from r5 to r1. Where does it stop?</p>';
      if (!ok['r5-knows-it-from-r4']) return '<p>The file about r5 on r4 is right now. But BIRD reads a file only when you tell it to. On r4, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (!ok['r1-prefers-r5']) return '<p>The long way is ready now. But r1 still takes the short one. What decides before the length of the path, and which number wins, the higher or the lower one? Look at both files on r1.</p>';
      if (!ok['r1-uses-the-long-way']) return '<p>The files on r1 are right now. But BIRD reads a file only when you tell it to. On r1, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to five and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (!ok['r3-prefers-r4']) return '<p>The packets of the pc take the long way now. But r1 has decided only for the packets that it sends. Which router decides for the packets of the server?</p>';
      if (!ok['r3-uses-the-long-way']) return '<p>The files on r3 are right now. But BIRD reads a file only when you tell it to. On r3, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to five and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      return '<p>r1 and r3 both choose the long way now. The routers may need a moment, so count to ten, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
    },
    answer: '<p>r4 announces nothing to r5. On r4:</p><pre class="code-block code-form">sed -i s/none/all/ /etc/bird/r5.conf</pre><pre class="code-block code-form">birdc configure</pre><p>r1 chooses for the packets of the pc. On r1:</p><pre class="code-block code-form">sed -i s/100/200/ /etc/bird/r5.conf</pre><pre class="code-block code-form">birdc configure</pre><p>r3 chooses for the packets of the server. On r3:</p><pre class="code-block code-form">sed -i s/100/200/ /etc/bird/r4.conf</pre><pre class="code-block code-form">birdc configure</pre><p>If you have changed something else before, choose <strong>Reset network</strong> first.</p>',
    passed: 'The line between r2 and r3 is clear, and the short way is ready in case it is needed.',
  },
  question: {
    // The option alone, or in a whole command, with other options and an address around it.
    keepCase: true,
    accept: when(/^(?:[^A]* )?(?:-[nIT46]*A(?:[nIT46]|[qw]\d+)*|--as-path-lookups)(?:[ ,/].*)?$/),
    replies: [
      [when(/^(?:a|-?as-path-lookups?)$/i), '<p><strong>Almost.</strong> A short option begins with one dash, and a long one with two.</p>'],
      [when(/^-a\b/), '<p><strong>Almost.</strong> Capitals matter here. Look at how the manual writes it.</p>'],
      [when(/^-n\b/), '<p><strong>Not this one.</strong> It leaves the names of the routers out.</p>'],
      [when(/^-[qw]\b/), '<p><strong>Not this one.</strong> It is about how many packets traceroute sends, or how long it waits.</p>'],
      [when(/^(?:-e\b|--extensions)/), '<p><strong>Not this one.</strong> It shows extra words in a router\'s own message, and asks no registry.</p>'],
      [when(/^-/), '<p><strong>Not this one.</strong> Look for an option whose text speaks of AS paths.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> Look in the section <code>OPTIONS</code> for an option whose text speaks of AS paths.</p>',
    answer: '<p>The option is <code>-A</code>.</p>',
    right: '<p><strong>Right: <code>-A</code>.</strong> Its long name is <code>--as-path-lookups</code>. traceroute asks a registry on the internet for each address. This lab has no internet, so the option ends with an error here. Try it on a Linux computer of your own, with internet.</p>',
  },
});
