// The task of chapter 27, A second spine. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

// What was typed, without quotation marks, a prompt, words around it or the command that it belongs to.
const plain = typed => typed.replace(/["'`\u00ab\u00bb\u2018\u2019\u201c\u201d()?[\]]/g, '').replace(/[\u2010-\u2015\u2212]+/g, '-').replace(/[.;:!]$/, '').replace(/^[\w-]*# ?/, '')
  .replace(/^(?:use |with )?(?:the )?(?:word )?/i, '').replace(/^(?:sudo )?(?:\S*\/)?ip (?=-|r)/i, '').replace(/^r(?:o(?:u(?:te?)?)?)? /i, '').replace(/^g(?:et?)? /i, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'spine-leaf-task',
  name: 'The chapter 27 task',
  machine,
  fix: {
    network: ['fabric-task', 'the network with a second spine', 'half-ready'], hosts: ['spine2', 'spine1', 'leaf1', 'leaf2', 'leaf3'],
    chips: ['birdc show protocols', 'ip route', 'ip addr', 'cat /etc/bird/spine2.conf', 'birdc configure'],
    checks: ['spine2-has-three-leaves', 'leaf1-has-two-ways', 'leaf2-has-two-ways', 'leaf3-has-two-ways', 'leaf3-has-its-planned-addresses', 'leaf1-names-spine2', 'nobody-typed-a-route-on-leaf3', 'spine1-has-three-leaves', 'spine1-is-as-planned', 'spine2-is-as-planned', 'leaf1-has-its-planned-addresses', 'leaf2-has-its-planned-addresses', 'leaf1-keeps-the-rest', 'leaf2-keeps-its-files', 'leaf3-keeps-its-files', 'nobody-typed-a-route-on-leaf1', 'nobody-typed-a-route-on-leaf2'],
    hintChecks: ['leaf2-file-is-right', 'spine1-runs-bird', 'spine2-runs-bird', 'leaf1-runs-bird', 'leaf2-runs-bird', 'leaf3-runs-bird'],
    word: 'Right.',
    notYet: 'Not yet: a leaf does not use both spines, or something is not as planned.',
    hint(ok) {
      if (Object.keys(ok).some(name => name.endsWith('-runs-bird') && !ok[name])) return '<p>BIRD does not run on every switch any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['spine1-is-as-planned'] || !ok['spine2-is-as-planned']) return '<p>An address or a file on a spine has changed, and both spines were right. Choose <strong>Reset network</strong>, and change only the leaves.</p>';
      if (!ok['nobody-typed-a-route-on-leaf1'] || !ok['nobody-typed-a-route-on-leaf2']) return '<p>leaf1 or leaf2 has a route that somebody typed, and at first they had none. BGP should bring all the ways. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['leaf1-has-its-planned-addresses'] || !ok['leaf2-has-its-planned-addresses']) return '<p>An address on leaf1 or leaf2 has changed, and these were right. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['leaf1-keeps-the-rest'] || !ok['leaf2-keeps-its-files'] || !ok['leaf3-keeps-its-files']) return '<p>In a file about a spine on one of the leaves, something has changed that was right. Only one line in all of these files is wrong. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['leaf1-names-spine2']) return '<p>leaf1 and spine2 do not agree about a number. Look at the session on both. Which one says <em>BGP Error</em>? Compare its file about the other one with the plan.</p>';
      if (!ok['leaf3-has-its-planned-addresses']) return '<p>Compare the addresses of leaf3 with the plan, digit by digit. Each interface has one address, with /24 at the end.</p>';
      if (!ok['leaf2-file-is-right']) return '<p>leaf2 has a session with both spines. But does its file let it use more than one way?</p>';
      if (!ok['nobody-typed-a-route-on-leaf3']) return '<p>On leaf3, look for a route to another rack that BIRD has not added.</p>';
      if (!ok['spine1-has-three-leaves'] || !ok['spine2-has-three-leaves']) return '<p>All files and addresses are right now. But a session is still missing. BIRD reads a file only when you tell it to. On leaf1, run this:</p><pre class="code-block code-form">birdc configure</pre><p>Then count to ten, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (!ok['leaf2-has-two-ways']) return '<p>All sessions are up. But leaf2 does not use both ways yet. BIRD reads a file only when you tell it to. On leaf2, run this:</p><pre class="code-block code-form">birdc configure</pre><p>Then count to five, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      return '<p>All sessions are up. But leaf1 or leaf3 does not use both ways. Count to five, and choose <strong>Check</strong> again. If you have taken away a route of BIRD on one of them, stop BIRD there with this:</p><pre class="code-block code-form">pkill bird</pre><p>Then type <code>bird</code> to start it, and count to ten. If that does not help, choose <strong>Reset network</strong>.</p>';
    },
    answer: '<p>leaf1 expects another number from spine2. On leaf1:</p><pre class="code-block code-form">sed -i s/65201/65200/ /etc/bird/spine2.conf</pre><pre class="code-block code-form">birdc configure</pre><p>leaf2 uses only one way. On leaf2:</p><pre class="code-block code-form">sed -i s/off/on/ /etc/bird/ways.conf</pre><pre class="code-block code-form">birdc configure</pre><p>leaf3 has two digits the wrong way round, and an old route. On leaf3:</p><pre class="code-block code-form">ip addr del 10.7.32.2/24 dev eth2</pre><pre class="code-block code-form">ip addr add 10.7.23.2/24 dev eth2</pre><pre class="code-block code-form">ip route del 10.7.1.0/24 via 10.7.13.1</pre><p>If you have changed something else before, choose <strong>Reset network</strong> first.</p>',
    passed: 'Every leaf uses both spines, so spine1 can be switched off.',
  },
  question: {
    // The word alone, or in a whole command, with an address before or after it.
    accept: when(/^(?:[\d.\/]+ )?(?:to )?fibmatch(?: .*)?$/i),
    replies: [
      [when(/^(?:show|list|ls)\b/i), '<p><strong>Not this one.</strong> It is a command of its own beside <code>get</code>, and it prints every route of the list. Look for a word that is used together with <code>get</code>.</p>'],
      [when(/^(?:nexthop|via|weight)\b/i), '<p><strong>Not this one.</strong> It stands in a route that you add, or in the output. Look at the words under <em>get</em>.</p>'],
      [when(/^(?:from|to|iif|oif|mark|tos|dsfield|vrf|ipproto|sport|dport|connected|uid)\b/i), '<p><strong>Not this one.</strong> It says more about the packet that you ask about. The answer is still one way.</p>'],
      [when(/^(?:cached?|cloned|table|all|exact|match|root)\b/i), '<p><strong>Not this one.</strong> It belongs to the command that shows the list. Look at the words under <em>get</em>.</p>'],
      [when(/^-/), '<p><strong>Not this one.</strong> That is an option, and options stand before <em>route</em>. Look for a word after <em>get</em>.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the manual, find the part that begins with <em>get a single route</em>. Below it is a list of words. The first one is about the route as it stands in the list.</p>',
    answer: '<p>The word is <code>fibmatch</code>.</p>',
    right: '<p><strong>Right: <code>fibmatch</code>.</strong> Run this on leaf1:</p><pre class="code-block code-form">ip route get fibmatch 10.7.3.1</pre><p>It prints the network of rack 3 with both ways. <em>FIB</em> is short for forwarding information base, another name for the list of routes.</p>',
  },
});
