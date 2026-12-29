// The task of chapter 17, Five routers from one plan. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

// What was typed, without quotation marks, a prompt or words around it. Only the capitals of the option itself count. A phone can turn a dash into a longer one.
const plain = typed => typed.replace(/["'`\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[\u2010-\u2015\u2212]/g, '-')
  .replace(/[.,;:!]$/, '').replace(/^[\w-]*# ?/, '').replace(/^(?:use |with )?(?:the )?(?:option )?/i, '').replace(/ option$/i, '')
  .replace(/^(?:sudo )?(?:\S*\/)?(birdc|bird)l?(?= )/i, (all, name) => name.toLowerCase()).trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'ospf-task',
  name: 'The chapter 17 task',
  machine,
  fix: {
    network: ['ospf-task', 'the network of the plan', 'as-copied'], hosts: ['r1', 'r2', 'r3', 'r4', 'r5', 'pc', 'server'],
    chips: ['birdc show ospf neighbors', 'cat /etc/bird/ospf.conf', 'birdc configure', 'pgrep -a bird', 'traceroute -n -q 1 -w 1 10.7.5.10'],
    checks: ['costs-are-as-planned', 'r1-has-its-neighbours', 'r4-has-its-neighbours', 'r5-has-its-neighbours', 'pc-reaches-server', 'the-way-there-is-the-cheap-one', 'the-way-back-is-the-cheap-one', 'nobody-typed-a-route-on-r1', 'nobody-typed-a-route-on-r5', 'r1-has-the-planned-times', 'r2-has-the-planned-times', 'r3-has-the-planned-times', 'r4-has-the-planned-times', 'r5-has-the-planned-times'],
    hintChecks: ['r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird', 'r4-runs-bird', 'r5-runs-bird', 'r3-names-its-interfaces', 'r5-has-the-planned-cost'],
    word: 'Right.',
    notYet: 'Not yet: a router does not have the neighbours or the costs of the plan, or the packets take another way.',
    hint(ok) {
      if (!ok['nobody-typed-a-route-on-r1'] || !ok['nobody-typed-a-route-on-r5']) return '<p>A router has a route that somebody typed. OSPF should find all of them. Choose <strong>Reset network</strong>, and change only what BIRD does.</p>';
      if (!ok['r1-runs-bird'] || !ok['r3-runs-bird'] || !ok['r4-runs-bird'] || !ok['r5-runs-bird']) return '<p>BIRD does not run any more on a router where it did. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in the file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['r1-has-the-planned-times'] || !ok['r2-has-the-planned-times'] || !ok['r3-has-the-planned-times'] || !ok['r5-has-the-planned-times']) return '<p>In a file whose times were right, a time has changed. Perhaps <code>sed</code> has changed more than one line. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['r2-runs-bird']) return '<p>r1 has no neighbour on its link to r2. Is there a program on r2 that speaks OSPF? How to find out is in 17.1.</p>';
      if (!ok['r3-names-its-interfaces']) return '<p>r3 does not speak OSPF on both of its links. Compare the interfaces in the file on r3 with the plan.</p>';
      if (!ok['r4-has-the-planned-times']) return '<p>r4 and r5 do not become neighbours. Compare the file on r4 with the plan, number by number.</p>';
      if (!ok['r5-has-the-planned-cost']) return '<p>A link has a cost at each end. For the link between r2 and r5, compare both ends with the plan.</p>';
      if (ok['costs-are-as-planned']) return '<p>All costs and neighbours are as planned. The routers need a moment to work out their ways. Choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      return '<p>The files look right, but the routers do not all use them yet. After a change, that router has to read its file again:</p><pre class="code-block code-form">birdc configure</pre><p>Then count to ten. If you have done that everywhere, another name or number is not as planned: compare each file with the plan once more.</p>';
    },
    answer: '<p>On r2, BIRD does not run:</p><pre class="code-block code-form">bird</pre><p>On r3, the link to r4 has the wrong name:</p><pre class="code-block code-form">sed -i s/eth2/eth1/ /etc/bird/ospf.conf</pre><pre class="code-block code-form">birdc configure</pre><p>On r4, the dead time on the link to r5 is wrong:</p><pre class="code-block code-form">sed -i s/40/4/ /etc/bird/ospf.conf</pre><pre class="code-block code-form">birdc configure</pre><p>On r5, the cost of the link to r2 is wrong:</p><pre class="code-block code-form">sed -i s/5/100/ /etc/bird/ospf.conf</pre><pre class="code-block code-form">birdc configure</pre><p>If you have changed something else before, choose <strong>Reset network</strong> first.</p>',
    passed: 'Five routers know every network, and nobody typed a route.',
  },
  question: {
    // The option alone, or in a whole command.
    keepCase: true,
    accept: when(/^(?:birdc )?-r(?: (?:show|configure)\b.*)?$/),
    replies: [
      [when(/^(?:birdc )?r$/i), '<p><strong>Almost.</strong> An option begins with a dash.</p>'],
      [when(/^(?:birdc? )?-p\b/), '<p><strong>Not this one.</strong> It is for <code>bird</code>, which then only looks for mistakes in its file. Look further down, at the options for <code>birdc</code>.</p>'],
      [when(/^(?:birdc )?-[lsv]\b/), '<p><strong>Not this one.</strong> It is an option for <code>birdc</code>, but it is about where birdc finds BIRD, or about showing a number code with each answer. Look for one that allows only some commands.</p>'],
      [when(/^(?:birdc )?-*(?:restricted|show)\b/i), '<p><strong>Almost.</strong> That is what the option does. Type the option itself.</p>'],
      [when(/^(?:birdc? )?-R\b/), '<p><strong>Not this one.</strong> Capitals matter here: this is an option for <code>bird</code>. Look in the list for <code>birdc</code>.</p>'],
      [when(/^(?:birdc? )?-/), '<p><strong>Not this one.</strong> The manual has two lists of options: one for <code>bird</code>, and below it one for <code>birdc</code>. Look in the second one.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the section <code>OPTIONS</code>, the second list is for <code>birdc</code>. Look there for an option that allows only commands which show something.</p>',
    answer: '<p>The option is <code>-r</code>.</p>',
    right: '<p><strong>Right: <code>-r</code>.</strong> Run this on r1:</p><pre class="code-block code-form">birdc -r configure</pre>'
      + '<p>BIRD prints <em>Access restricted</em> and then <em>Access denied</em>, and reads nothing. The commands that begin with <em>show</em> still work.</p>',
  },
});
