// The task of chapter 15, The copy of the night. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

// What was typed, without quotation marks, a prompt, and a sign at the end. A long dash that a phone made of two short ones is two again.
const plain = typed => typed.replace(/["'`<>\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[\u2013\u2014]/g, '--').replace(/[\u2010-\u2012\u2212]/g, '-')
  .replace(/^[\w-]*# ?/, '').replace(/[.,;:!?]+\s*$/, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});
// The option counts wherever it stands: in a whole command, or beside its other name, as in the manual.
const RIGHT = /(?:^|[\s,(])(?:-R|--reverse)(?=$|[\s,)])/i;

mountTask({
  id: 'tcp-throughput-task',
  name: 'The chapter 15 task',
  machine,
  fix: {
    network: ['speed-task', 'the network of the copy', 'slow-copy'], hosts: ['office', 'r1', 'r2', 'store'],
    chips: ['cat /srv/speed.txt', 'iperf3 -c 10.7.3.2 -t 3', 'ss -ti'],
    checks: ['cellar-has-no-limit', 'window-is-large-enough', 'copy-arrives'],
    hintChecks: ['file-has-a-number', 'file-is-large-enough', 'file-is-as-at-first'],
    word: 'Right.',
    notYet: 'Not yet: something still holds the copy back, or it does not arrive.',
    hint(ok) {
      if (!ok['file-has-a-number']) return '<p>The program <em>keep</em> cannot use its file. It needs one line with <em>window=</em> and a number of at least 3000, without spaces or points. If the file is lost, choose <strong>Reset network</strong>.</p>';
      if (!ok['cellar-has-no-limit']) return '<p>Part of the way is much slower than the line. Measure from the office to r1 (10.7.1.1), to r2 (10.7.3.2) and to the store (10.7.4.80). After which host does it get slow, and what does this host do with the packets that it sends?</p>';
      if (ok['file-is-as-at-first']) return '<p>Good: the way to the store is fast now. iperf3 shows that. But the copy still has only about 1.5 Mbit/s. On the office, look at the line of <em>ss -ti</em>. What does the connection wait for?</p>';
      if (!ok['file-is-large-enough']) return '<p>The way is fast now, but this window is too small for 5 Mbit/s. Window = speed × round-trip time. Measure the time with ping, take it in seconds, and divide by 8 to get bytes.</p>';
      if (!ok['window-is-large-enough']) return '<p>The number in the file is large enough, but the connection still has the old window. On the store, stop the program with <em>pkill keep</em>. It starts again by itself.</p>';
      return '<p>Nothing holds the copy back any more, but it is not running yet. Wait a few seconds, and choose <strong>Check</strong> again. If it stays so, choose <strong>Reset network</strong>.</p>';
    },
    answer: '<p>r2 has a limit of 1 Mbit/s towards the cellar. On r2:</p><pre class="code-block code-form">tc qdisc del dev eth1 root</pre><p>The window of the store is too small. A round trip takes 0.1 seconds, so 5 Mbit/s need 5 000 000 × 0.1 ÷ 8 = 62 500 bytes. With 150 000 there is some room to spare. If you have changed the file already, write <em>window=150000</em> over your own number. On the store:</p><pre class="code-block code-form">sed -i s/20000/150000/ /etc/keep/keep.conf\npkill keep</pre>',
    passed: 'The copy uses most of the line. First r2 let only 1 Mbit/s into the cellar. When that was gone, the store had room for only 20 000 bytes in each round trip of 0.1 seconds, and that makes 1.6 Mbit/s.',
  },
  question: {
    accept: {test: typed => { const text = plain(typed); return RIGHT.test(text) && !/(?:^|\s)-r(?=$|[\s,)])/.test(text) && !/--bidir/.test(text); }},
    replies: [
      [when(/(?:^|\s)(?:--bidir(?:ectional)?|bidir)\b/), '<p><strong>Not this one.</strong> It measures both directions at the same time. You need the one that only turns the direction around.</p>'],
      [when(/(?:^|\s)-r$/), '<p><strong>Almost.</strong> For iperf3 a small and a large letter are two different options.</p>'],
      [when(/^-*(?:R|-?[Rr]everse)$/), '<p><strong>Almost.</strong> The long name has two dashes in front, and the single letter has one.</p>'],
      [when(/(?:^|\s)(?:-s|--server)$/), '<p><strong>Not this one.</strong> It starts an iperf3 that waits. You need an option for the client.</p>'],
      [when(/(?:^|\s)-S(?:\s|$)/), '<p><strong>Not this one.</strong> It sets a field in the header of the packets.</p>'],
      [when(/(?:^|\s)-d(?:ual\S*)?$|--dual/), '<p><strong>Not this one.</strong> In an older iperf it had to do with both directions. In iperf3 it prints more about the program itself.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the manual, look at the options for the client. The text of the right one says that the server sends to the client.</p>',
    answer: '<p>The option is <code>-R</code>. Its long name is <code>--reverse</code>.</p>',
    right: '<p><strong>Right: <code>-R</code>, or <code>--reverse</code>.</strong> Run this on the office:</p><pre class="code-block code-form">iperf3 -c 10.7.4.80 -t 3 -R</pre><p>Now the store sends. The line <em>Reverse mode, remote host 10.7.4.80 is sending</em> says so. The way back has no limit here, so the number is larger. How much larger depends on your device.</p>',
  },
});
