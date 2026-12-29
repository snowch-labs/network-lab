// Lesson 13.3, After the order. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tcp-connections-3',
  name: 'Lesson 13.3',
  machine,
  right: 'C',
  example: {
    network: ['tcp-after-the-order', 'the network of the example'], hosts: ['pc', 'cafe', 'radio'], host: 'pc',
    command: 'ss -tan',
    ran: /\nTIME-WAIT /,
    chips: ['ss -tan', 'ss -tanp', 'echo tea | nc -N 10.0.1.80 5002'],
  },
  fix: {
    network: ['tcp-not-closed', 'the network to fix', 'never-closes'], hosts: ['server', 'kiosk', 'kitchen'],
    chips: ['ss -tanp', 'ss -tan'],
    checks: ['seats-answers', 'kiosk-gets-the-price', 'kitchen-is-connected'],
    notYet: 'Not fixed yet: the kiosk still waits, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['kitchen-is-connected']) return `<p>The screen in the kitchen has lost its connection. Its program was not the one with the fault. Choose <strong>Reset network</strong>, and look at the first column of ss before you stop a program.</p>`;
      if (!ok['kiosk-gets-the-price']) return `<p>The kiosk does not get an answer from <em>prices</em> any more, and at first it did. Choose <strong>Reset network</strong>, and stop only the program with the fault.</p>`;
      if (wrong < 3) return `<p>One state in the table of this lesson means that the other end has closed, and the program here has not. Which lines have it, and which program stands at their end?</p>`;
      return `<p>Look at the lines that begin with <em>CLOSE-WAIT</em>. Where a program stands at the end, it is <em>seats</em>. Stop this program.</p>`;
    },
    answer: `<p>The connections of the program <em>seats</em> stay in the state <em>CLOSE-WAIT</em>. On the server:</p><pre class="code-block code-form">pkill seats</pre>`,
    passed: 'The new <em>seats</em> closes its connections, and the kiosk gets its answers.',
  },
});
