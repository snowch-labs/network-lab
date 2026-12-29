// The task of chapter 28, A third rack. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

// The checks that pass from the start, and that BIRD runs: they choose a hint.
const RIGHT = ['leaf1-has-its-planned-address', 'leaf1-keeps-its-files', 'leaf1-keeps-its-cable', 'leaf2-has-its-planned-address', 'leaf2-keeps-its-files', 'leaf2-keeps-its-cable', 'leaf3-keeps-its-files', 'leaf3-keeps-its-cable', 'spine1-is-as-it-was', 'pc-keeps-its-address'];
const RUN = ['spine1-runs-bird', 'leaf1-runs-bird', 'leaf2-runs-bird', 'leaf3-runs-bird'];

// What was typed, without quotation marks, a prompt, words around it or the command that it belongs to.
const plain = typed => typed.replace(/["'`\u00ab\u00bb\u2018\u2019\u201c\u201d()?[\]]/g, '').replace(/[\u2010-\u2015\u2212]+/g, '-').replace(/[.;:!]$/, '').replace(/^[\w:~\/ -]*[#$] ?/, '')
  .replace(/^(?:use |with |it is )?(?:the )?(?:word )?(?:is )?/i, '').replace(/^(?:sudo )?(?:\S*\/)?ip (?:-\S+ )*l(?:i(?:nk?)?)? (?:set|add) .*?\btype bridge /i, '').replace(/^(?:type )?bridge /i, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'vxlan-evpn-task',
  name: 'The chapter 28 task',
  machine: {...machine, tools: programs('bird-evpn', 'BIRD 2.20.1')},
  fix: {
    network: ['evpn-task', 'the network with a third rack', 'half-joined'], hosts: ['pc', 'leaf1', 'leaf2', 'leaf3', 'spine1'],
    chips: ['wget -qO - 10.7.5.50', 'ip route', 'ip addr', 'bridge fdb show dev vxlan20', 'cat /etc/bird/net20.conf', 'birdc show route table evpntab'],
    checks: ['app-is-at-one-leaf', 'pc-gets-the-new-page', 'old-copy-is-off', 'leaf3-knows-the-others', 'leaf3-is-still-there', 'leaf3-file-is-right', 'leaf3-has-its-planned-address', 'new-copy-is-on', 'pc-port-is-on', 'leaf2-is-still-there', 'leaf1-has-its-planned-address', 'leaf1-keeps-its-files', 'leaf1-keeps-its-cable', 'leaf2-has-its-planned-address', 'leaf2-keeps-its-files', 'leaf2-keeps-its-cable', 'leaf3-keeps-its-files', 'leaf3-keeps-its-cable', 'spine1-is-as-it-was', 'pc-keeps-its-address'],
    hintChecks: ['spine1-runs-bird', 'leaf1-runs-bird', 'leaf2-runs-bird', 'leaf3-runs-bird'],
    word: 'Right.',
    notYet: 'Not yet: the pc gets the old page, or something is not as planned.',
    hint(ok) {
      if (RUN.some(name => !ok[name])) return '<p>BIRD does not run on every switch any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['new-copy-is-on'] || !ok['pc-port-is-on']) return '<p>A port that is needed is off, or not in the switch any more: that of the pc, or that of app in rack 3. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (RIGHT.some(name => !ok[name])) return '<p>Something that was right has changed: an address, a route, a file, or an interface of a leaf. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['leaf2-is-still-there']) return '<p>leaf1 does not have leaf2 in its lines with zeros. If you have just started BIRD again somewhere, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (!ok['leaf3-has-its-planned-address']) return '<p>Compare the addresses of leaf3 with the plan, digit by digit. On <code>lo</code> there should be 127.0.0.1 and the one address of the plan, with /32, and no other.</p>';
      if (!ok['leaf3-file-is-right']) return '<p>leaf3 has its address. But does its file about network 20 say the same as that of leaf1?</p>';
      if (!ok['leaf3-knows-the-others']) return '<p>The address and the file of leaf3 are right now. But BIRD reads a file only when you tell it to. On leaf3, run this:</p><pre class="code-block code-form">birdc configure</pre><p>Then run this:</p><pre class="code-block code-form">birdc restart net20</pre><p>If you have done both, count to ten and choose <strong>Check</strong> again.</p>';
      if (!ok['leaf3-is-still-there']) return '<p>leaf3 takes the news of the others. But leaf1 does not have leaf3 in its lines with zeros. On leaf3, run this:</p><pre class="code-block code-form">birdc restart net20</pre><p>Then count to ten, and choose <strong>Check</strong> again.</p>';
      if (!ok['old-copy-is-off']) return '<p>Rack 3 is part of the network now. But look at the news on leaf1. How many leaves announce app, and how many should?</p>';
      return '<p>Everything that was wrong is right now. The news needs a moment. Count to ten, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
    },
    answer: '<p>leaf3 has another address on <code>lo</code> than in the plan, and another route target. On leaf3:</p><pre class="code-block code-form">ip addr del 10.255.7.33/32 dev lo</pre><pre class="code-block code-form">ip addr add 10.255.7.3/32 dev lo</pre><pre class="code-block code-form">sed -i s/30/20/ /etc/bird/net20.conf</pre><pre class="code-block code-form">birdc configure</pre><pre class="code-block code-form">birdc restart net20</pre><p>The old copy of app still runs in rack 2. On leaf2:</p><pre class="code-block code-form">ip link set eth0 down</pre><p>If you have changed something else before, choose <strong>Reset network</strong> first.</p>',
    passed: 'Rack 3 is part of the network, and the pc gets the timetable of this year.',
  },
  question: {
    // The word alone, with a number after it, or in a whole command.
    accept: when(/^ageing_time(?:[ =]+\S+)?$/i),
    replies: [
      [when(/^ageing\b/i), '<p><strong>Almost.</strong> This is the word for a tunnel, in the section about VXLAN. The switch has a longer one, in the section about the type <em>bridge</em>.</p>'],
      [when(/^aging(?:[-_ ]?time)?\b/i), '<p><strong>Almost.</strong> The manual writes it in another way. Copy the word from there.</p>'],
      [when(/^(?:max_age|hello_time|forward_delay|stp_state|priority)\b/i), '<p><strong>Not this one.</strong> It belongs to STP, which closes a port in a loop (4.4). Look for the table of the switch, <em>FDB</em>.</p>'],
      [when(/^(?:fdb_)?flush\b/i), '<p><strong>Not this one.</strong> It empties the table once. Look for the time that an address stays in it.</p>'],
      [when(/^mcast/i), '<p><strong>Not this one.</strong> It is about multicast. Look for the table of the switch, <em>FDB</em>.</p>'],
      [when(/^(?:no)?learning\b/i), '<p><strong>Not this one.</strong> It turns learning on or off. Look for the time that an address stays in the table.</p>'],
      [when(/^-/), '<p><strong>Not this one.</strong> That is an option. The word that you look for stands after <em>type bridge</em>.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the manual, find the section <em>BRIDGE Type Support</em>. The first word that it explains is about the time that an address stays in the table.</p>',
    answer: '<p>The word is <code>ageing_time</code>.</p>',
    right: '<p><strong>Right: <code>ageing_time</code>.</strong> On leaf1, this makes it ten seconds:</p><pre class="code-block code-form">ip link set br20 type bridge ageing_time 1000</pre><p>The number counts hundredths of a second, although the manual says seconds. A short time has a price: the leaf also forgets hosts that are only quiet, and takes back its news about them.</p>',
  },
});
