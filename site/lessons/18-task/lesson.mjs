// The task of chapter 18, A firm and its provider. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

// What was typed, without quotation marks, a prompt or words around it. A phone can turn a dash into a longer one.
const plain = typed => typed.replace(/["'`\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[\u2010-\u2015\u2212]/g, '-')
  .replace(/[.;:!]$/, '').replace(/^[\w-]*# ?/, '').replace(/^(?:use |with )?(?:the )?(?:option )?/i, '').replace(/ option$/i, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'bgp-sessions-task',
  name: 'The chapter 18 task',
  machine,
  fix: {
    network: ['bgp-task', 'the network of the firm', 'not-joined-yet'], hosts: ['r1', 'r2', 'pc', 'server'],
    chips: ['cat /etc/bird/bgp.conf', 'bird', 'birdc configure', 'birdc show protocols', 'ip route'],
    checks: ['session-is-up', 'r1-has-the-route', 'r2-has-the-route', 'pc-reaches-server', 'r1-is-as-planned', 'r2-is-as-planned', 'nobody-typed-a-route-on-r1', 'nobody-typed-a-route-on-r2'],
    hintChecks: ['r1-form-is-filled', 'r1-file-has-no-mistake', 'r1-may-announce', 'r2-may-announce', 'r2-keeps-its-number', 'r1-uses-its-file', 'r1-runs-bird', 'r2-runs-bird'],
    word: 'Right.',
    notYet: 'Not yet: the session is not up as planned, or a router does not know the network of the other one.',
    hint(ok) {
      if (!ok['nobody-typed-a-route-on-r1'] || !ok['nobody-typed-a-route-on-r2']) return '<p>A router has a route that somebody typed. Each router should get it from the other one, over the session. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['r2-runs-bird']) return '<p>BIRD does not run on r2 any more, and at first it did. Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in the file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['r2-keeps-its-number'] || !ok['r2-may-announce']) return '<p>On r2, something has changed that was right: its own number, the address of r1, or the last line. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['r1-form-is-filled']) return '<p>In the form on r1, there is still a word in capitals. The table has what belongs in its place.</p>';
      if (!ok['r1-file-has-no-mistake']) return '<p>BIRD cannot read the file on r1. When you start BIRD, or let it read the file again, its message names the line and the place. Read this line. If you do not find it, choose <strong>Reset network</strong>.</p>';
      if (!ok['r1-is-as-planned']) return '<p>In the file on r1, the first line has the number of r1 itself. The second line has the address and the number of r2. Compare them with the table.</p>';
      if (!ok['r1-runs-bird']) return '<p>The form on r1 is filled in. But no BIRD runs there to read it. Start it on r1: type <code>bird</code>.</p>';
      if (!ok['r1-uses-its-file']) return '<p>The first two lines on r1 are right now. But BIRD there still uses what it read before. Let it read the file again:</p><pre class="code-block code-form">birdc configure</pre>';
      if (!ok['r2-is-as-planned']) return '<p>r1 is right, but there is no session yet. Look at the session on both routers. Which one says <em>BGP Error</em>? Compare its file with the table. If neither does, choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['session-is-up']) return '<p>Both files have the numbers of the plan. But BIRD on r2 has to read its file again:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to five and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (!ok['r1-may-announce']) return '<p>The session is up. But a session brings only what somebody announces. The last line on r1 should let it take what r2 announces, and announce its own network. Does it?</p>';
      return '<p>Everything in the files is right. But BIRD reads a file only when you tell it to. On r1, run this:</p><pre class="code-block code-form">birdc configure</pre><p>Then count to five, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
    },
    answer: '<p>On r1, fill in the form, let it announce, and start BIRD:</p><pre class="code-block code-form">sed -i s/MY-AS/65010/ /etc/bird/bgp.conf</pre><pre class="code-block code-form">sed -i s/THEIR-ADDRESS/10.7.12.2/ /etc/bird/bgp.conf</pre><pre class="code-block code-form">sed -i s/THEIR-AS/65020/ /etc/bird/bgp.conf</pre><pre class="code-block code-form">sed -i s/none/all/ /etc/bird/bgp.conf</pre><pre class="code-block code-form">bird</pre><p>On r2, the number of the firm is wrong:</p><pre class="code-block code-form">sed -i s/65001/65010/ /etc/bird/bgp.conf</pre><pre class="code-block code-form">birdc configure</pre><p>If BIRD runs on r1 already, use this there in place of the last line: <em>birdc configure</em>. If you have changed something else before, choose <strong>Reset network</strong> first.</p>',
    passed: 'The two networks have a session, and each knows the way to the other.',
  },
  question: {
    // The option alone, or in a whole command.
    keepCase: true,
    accept: when(/^(?:(?:[Ss]udo )?(?:\S*\/)?[Bb][Ii][Rr][Dd] )?(?:-c \S+ )?-p(?: -c \S+)?$/),
    replies: [
      [when(/^(?:bird )?p$/i), '<p><strong>Almost.</strong> An option begins with a dash.</p>'],
      [when(/(?:^| )- ?p(?: |$)/), '<p><strong>Almost.</strong> The option is in there. Type only the option, as the manual writes it.</p>'],
      [when(/^(?:birdc? )?-P\b/), '<p><strong>Not this one.</strong> Capitals matter here: this option writes a number into a file, and BIRD starts.</p>'],
      [when(/^(?:birdc? )?-c\b/), '<p><strong>Not this one.</strong> It says which file BIRD reads. But BIRD then starts. Look for the option that does not start it.</p>'],
      [when(/^(?:birdc? )?-[dDf]\b/), '<p><strong>Not this one.</strong> It is about where BIRD writes its messages, or whether it stays in the foreground. BIRD starts all the same.</p>'],
      [when(/^(?:birdc? )?-[rv]\b/), '<p><strong>Not this one.</strong> It is an option for <code>birdc</code>, which talks to a BIRD that runs already. Look in the first list, for <code>bird</code>.</p>'],
      [when(/^(?:birdc? )?-*(?:parse|configure|check)\b/i), '<p><strong>Almost.</strong> That is what the option does. Type the option itself.</p>'],
      [when(/^(?:birdc? )?-/), '<p><strong>Not this one.</strong> With it, BIRD starts or prints something about itself. Look for the option that reads the file, and then ends.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the section <code>OPTIONS</code>, the first list is for <code>bird</code>. Look there for an option that reads the file, and then ends.</p>',
    answer: '<p>The option is <code>-p</code>.</p>',
    right: '<p><strong>Right: <code>-p</code>.</strong> Run this on r1:</p><pre class="code-block code-form">bird -p</pre><p>It prints nothing, so BIRD can read the file. With a mistake in it, you see the line and the place. Whether the numbers are those of your neighbour, BIRD cannot know.</p>',
  },
});
