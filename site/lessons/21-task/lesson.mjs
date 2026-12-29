// The task of chapter 21, Back within a second. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

// What was typed, without quotation marks, a prompt or words around it. A phone can turn a dash into a longer one.
const plain = typed => typed.replace(/["'`\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[\u2010-\u2015\u2212]/g, '-')
  .replace(/[.;:!]$/, '').replace(/^[\w-]*# ?/, '').replace(/^(?:use |with )?(?:the )?(?:option )?/i, '').replace(/ option$/i, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'convergence-task',
  name: 'The chapter 21 task',
  machine,
  fix: {
    network: ['fail-task', 'the network of the task', 'as-found'], hosts: ['r1', 'r2', 'r3', 'switch', 'pc', 'server'],
    chips: ['birdc show protocols', 'birdc show bfd sessions', 'ip route', 'birdc configure', 'ping -q -i 0.1 -c 150 10.7.2.10'],
    checks: ['r1-hears-its-neighbour', 'r2-hears-its-neighbour', 'r1-knows-two-ways', 'r2-knows-two-ways', 'nobody-typed-a-route-on-r2', 'r3-names-r2', 'r2-has-the-planned-interval', 'nobody-typed-a-route-on-r1', 'r1-has-the-planned-interval'],
    hintChecks: ['r1-asks-for-bfd', 'r2-asks-for-bfd', 'r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird'],
    word: 'Right.',
    notYet: 'Not yet: when the switch breaks now, the pc has to wait longer than a second, or gets no replies at all.',
    hint(ok) {
      if (!ok['r1-runs-bird'] || !ok['r2-runs-bird'] || !ok['r3-runs-bird']) return '<p>BIRD does not run on every router any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints an error with the name of a file, there is a mistake in this file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-r1']) return '<p>r1 has a route that somebody typed, and at first it had none. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['r3-names-r2']) return '<p>The way through r3 is not ready, or it uses a number that is not in the picture. Look at the sessions of r3, and compare its file about r2 with the picture. If you have changed a number on r2, choose <strong>Reset network</strong>.</p>';
      if (!ok['r1-knows-two-ways'] || !ok['r2-knows-two-ways']) return '<p>The number that r3 has for r2 is right now. But BIRD reads a file only when you tell it to. On r3, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-r2']) return '<p>Look at all routes of r2. One of them does not come from BIRD, and it stays when the switch breaks.</p>';
      if (!ok['r2-asks-for-bfd'] || !ok['r1-has-the-planned-interval']) return '<p>Something about BFD has changed that was right: a time on r1, or the last line of the file about r1 on r2. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['r1-asks-for-bfd']) return '<p>r1 and r2 do not hear each other over BFD. Both have to ask for it, each in its file about the other one.</p>';
      if (!ok['r2-has-the-planned-interval']) return '<p>The times of BFD on r2 are not those of the plan. Read its file for BFD, and compare.</p>';
      return '<p>All files are as planned now. But BIRD reads a file only when you tell it to. On each router whose file you changed, run this:</p><pre class="code-block code-form">birdc configure</pre><p>Then count to ten, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
    },
    answer: '<p>On r3, the AS number of r2 is wrong:</p><pre class="code-block code-form">sed -i s/65002/65020/ /etc/bird/r2.conf</pre><pre class="code-block code-form">birdc configure</pre><p>On r2, there is a typed route, and BFD is too slow:</p><pre class="code-block code-form">ip route del 10.7.1.0/24 via 10.7.12.1</pre><pre class="code-block code-form">sed -i s/2000/200/ /etc/bird/bfd.conf</pre><pre class="code-block code-form">birdc configure</pre><p>On r1, BFD is off for the session with r2:</p><pre class="code-block code-form">sed -i s/off/on/ /etc/bird/r2.conf</pre><pre class="code-block code-form">birdc configure</pre><p>If you have changed something else before, choose <strong>Reset network</strong> first.</p>',
    passed: 'Part 1 is done. When the switch breaks, the way through r3 takes over within a second.',
  },
  question: {
    // The option alone, or in a whole command.
    keepCase: true,
    accept: when(/^(?:[Pp]ing )?(?:.* )?-[a-zA-Z]*O(?: .*)?$/),
    replies: [
      [when(/^(?:ping )?(?:- )?O$/), '<p><strong>Almost.</strong> An option begins with a dash, and no space follows it.</p>'],
      [when(/^(?:ping )?-o\b/), '<p><strong>Not this one.</strong> Capitals matter here. Look at how the manual writes it.</p>'],
      [when(/^(?:ping )?-f\b/), '<p><strong>Not this one.</strong> It prints a point for each ping and takes it away for each reply, but it also sends the pings as fast as it can.</p>'],
      [when(/^(?:ping )?-[vD]\b/), '<p><strong>Not this one.</strong> It prints more about the replies that come, or about the time. Look for the option that is about a missing reply.</p>'],
      [when(/^(?:ping )?-[Wwic]\b/), '<p><strong>Not this one.</strong> It says how long ping waits, or how many pings it sends. Look for the option that prints something.</p>'],
      [when(/^(?:ping )?-/), '<p><strong>Not this one.</strong> Look for an option that reports a reply which is <em>outstanding</em>. That is another word for missing.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the section <code>OPTIONS</code>, look for an option that reports something before it sends the next packet.</p>',
    answer: '<p>The option is <code>-O</code>.</p>',
    right: '<p><strong>Right: <code>-O</code>.</strong> Try it on the pc:</p><pre class="code-block code-form">ping -O -i 0.2 -c 30 10.7.2.10</pre><p>When the switch breaks, ping prints <em>no answer yet</em> with the number of each ping that has no reply so far. If you have just pinged, count to forty first.</p>',
  },
});
