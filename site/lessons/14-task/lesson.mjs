// The task of chapter 14, Three lines for one office. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

// The name counts wherever it stands in what was typed: in a command, with a value, or as copied from the manual.
const NAME = /(?<![\w-])tcp_retries2(?![\w-])/;
// For the replies: what was typed, without a prompt, sysctl, or the folder of the kernel's settings.
const plain = typed => typed.replace(/["'`<>\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[\u2010-\u2015\u2212]/g, '-')
  .replace(/^[\w-]*# ?/, '').replace(/^(?:sudo )?(?:\S*\/)?sysctl (?:-\w )?/, '').replace(/^\/proc\/sys\//, '').replace(/^net[./]ipv4[./]/, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'tcp-loss-task',
  name: 'The chapter 14 task',
  machine,
  fix: {
    network: ['loss-three-lines', 'the network with the three lines', 'each-loses'], hosts: ['r1', 'pc'],
    chips: ['ping -q -c 200 -i 0.02 10.7.2.2', 'ip route'],
    checks: ['office-uses-line-c', 'office-has-the-server'],
    hintChecks: ['office-uses-line-a', 'office-uses-line-b'],
    word: 'Right.',
    notYet: 'Not yet: the office does not use its best line, or it does not get to the server.',
    hint(ok) {
      if (ok['office-uses-line-a']) return '<p>r1 still sends over line-a. Measure all three lines, and then give r1 a default route over another one.</p>';
      if (ok['office-uses-line-b']) return '<p>line-b loses fewer packets than line-a. But is it the best of the three? Send at least 200 packets over each, and compare again.</p>';
      if (ok['office-uses-line-c']) return '<p>r1 uses the right line, but the pc gets no answers from the server. Choose <strong>Reset network</strong>, and change only the default route of r1.</p>';
      return '<p>r1 does not send over any of the three lines now. After <em>via</em> has to stand an address of r2: 10.7.2.2, 10.7.3.2 or 10.7.4.2.</p>';
    },
    answer: '<p>line-c loses least: about 2 %. On r1:</p><pre class="code-block code-form">ip route replace default via 10.7.4.2</pre>',
    passed: 'The office uses its best line. In this lab line-a loses 30 %, line-b 12 % and line-c 2 %. With 200 packets, your numbers are mostly not more than 6 away from these.',
  },
  question: {
    accept: {test: typed => NAME.test(typed) && !/tcp_(?:retries1|\w+_retries)/.test(typed)},
    replies: [
      [when(/(?<![a-z])(?:tcp[ _-]*)?retries[ _-]*1(?!\w)/), '<p><strong>Not this one.</strong> After so many tries TCP only asks for another route. It does not give up yet.</p>'],
      [when(/(?<![a-z])(?:tcp[ _-]*)?syn[ _-]*retries(?!\w)/), '<p><strong>Not this one.</strong> It is about a connection that is not open yet: how often the first packet is sent again.</p>'],
      [when(/(?<![a-z])(?:tcp[ _-]*)?synack[ _-]*retries(?!\w)/), '<p><strong>Not this one.</strong> It is about the second packet of a connection that somebody else opens.</p>'],
      [when(/(?<![a-z])(?:tcp[ _-]*)?orphan[ _-]*retries(?!\w)/), '<p><strong>Not this one.</strong> It is about a connection that this end has closed already.</p>'],
      [when(/^tcp_keepalive_\w+/), '<p><strong>Not this one.</strong> It is about the questions of keepalive (13.5), and not about bytes that got no answer.</p>'],
      [when(/^(?:tcp[ _-]*)?retries[ _-]*2$/), '<p><strong>Almost.</strong> The manual writes it as one word, with <em>tcp</em> in front, one sign <code>_</code>, and the number right behind.</p>'],
      [when(/^(?:tcp[ _-]?)?retries$/), '<p><strong>Not quite.</strong> Two settings begin like this, and they have a number at the end. You need the one after which TCP gives up.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the manual, look for the word <em>retries</em>. Several settings of the kernel have it in their names.</p>',
    answer: '<p>The setting is <code>tcp_retries2</code>.</p>',
    right: '<p><strong>Right: <code>tcp_retries2</code>.</strong> Read it on any host:</p><pre class="code-block code-form">sysctl net.ipv4.tcp_retries2</pre><p>It prints 15. The waits double each time, up to two minutes, so 15 tries take about a quarter of an hour, or longer on a slow way.</p>',
  },
});
