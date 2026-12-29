// The task of chapter 12, Open the gate from the office. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

// What was typed, without quotation marks, a prompt, tcpdump and its options, or words around it. Any dash counts as one.
const plain = typed => typed.replace(/["'`<>\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[()]/g, '').replace(/ ?- ?(?=\d)/g, '-')
  .replace(/[.,;:!?]$/, '').replace(/^(?:[\w-]*#|\$) ?/, '').replace(/^(?:sudo )?(?:\S*\/)?tcpdump(?: -(?:c ?\d+|i ?\w+|[nqev]+(?:i ?\w+|c ?\d+)?))* /, '')
  .replace(/^(?:use |with )?(?:the )?(?:(?:word|filter) (?:is )?)?/, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'ports-udp-task',
  name: 'The chapter 12 task',
  machine,
  fix: {
    network: ['ports-task', 'the network with the gate', 'gate-shut'], hosts: ['depot', 'desk', 'r1', 'shed'],
    chips: ['ss -lunp', 'cat /etc/gate/gate.conf', 'cat /srv/gate.txt', 'nft list ruleset'],
    // The first check waits until the program gate has started again.
    checks: ['gate-waits-at-all', 'desk-gets-an-answer', 'desk-has-opened-the-gate', 'camera-is-closed', 'depot-has-its-programs', 'r1-drops-the-rest'],
    hintChecks: ['gate-waits-in-the-yard', 'file-has-the-yard', 'rule-for-the-gate', 'opened-from-elsewhere'],
    word: 'Right.',
    notYet: 'Not yet: the desk has not opened the gate, or something is open that should not be.',
    hint(ok) {
      if (!ok['depot-has-its-programs']) return `<p>One of the other programs does not listen on the depot any more. So ${RESET}, and stop only the program <em>gate</em>.</p>`;
      if (!ok['r1-drops-the-rest']) return `<p>The list on r1 has lost something that was right. So ${RESET}, and add one rule to it.</p>`;
      if (!ok['camera-is-closed']) return `<p>The desk gets an answer from the program <em>camera</em> now. A rule on r1 lets in too much. So ${RESET}, and add a rule for the port of <em>gate</em> only.</p>`;
      if (!ok['gate-waits-at-all']) return '<p>The program <em>gate</em> does not start any more. Its file needs one line with <em>address=</em> and one address, and the depot has to have this address. On the depot, look at the file.</p>';
      if (!ok['gate-waits-in-the-yard'] && ok['file-has-the-yard']) return `<p>The file is right now, but the program still has the old address. Stop it, and it starts again by itself:</p>${block('pkill gate')}`;
      if (!ok['gate-waits-in-the-yard']) return `<p>On the depot, this shows where <em>gate</em> listens:</p>${block('ss -lunp')}<p>Can another host send something to this address? The table is in 12.2.</p>`;
      if (!ok['desk-gets-an-answer'] && !ok['rule-for-the-gate']) return '<p>The program <em>gate</em> listens in the yard now, but no message from the office gets there. r1 has no rule for the port of <em>gate</em> yet. Is the message UDP or TCP?</p>';
      if (!ok['desk-gets-an-answer']) return `<p>r1 has a rule for the port of <em>gate</em>, but the message from the desk does not get through. Does the rule name a wrong interface or address, or does one above it drop the message? If you do not find it, ${RESET}.</p>`;
      if (ok['opened-from-elsewhere']) return '<p>The way from the desk is free now. But the word <em>open</em> has come only from another host. Send it from the desk.</p>';
      return '<p>The way from the desk is free now. Send the word <em>open</em> from the desk, to the address of the depot and the port of <em>gate</em>.</p>';
    },
    answer: `<p>The program <em>gate</em> listens at port 6077, and only at 127.0.0.1. On the depot:</p>${block('sed -i s/127.0.0.1/10.7.2.80/ /etc/gate/gate.conf', 'pkill gate')}<p>On r1:</p>${block('nft add rule ip shield transit udp dport 6077 accept')}<p>On the desk:</p>${block('echo open | nc -u -w 1 10.7.2.80 6077')}`,
    passed: 'The desk has opened the gate.',
  },
  question: {
    // The word alone, with what may stand before and after it in a filter, or in a whole command.
    accept: when(/^(?:(?:tcp|udp) )?(?:(?:src|dst|src or dst) )?portrange ?(?:\d+-\d+|port1-port2|portnamenum1-portnamenum2)?$/),
    replies: [
      [when(/\bport[ _-]range|\bportranges\b/), '<p><strong>Almost.</strong> The manual writes it as one word, without an <em>s</em>.</p>'],
      [when(/\bportrange(?![a-z])/), '<p><strong>Almost.</strong> The right word is in there. Type it alone.</p>'],
      [when(/^(?:(?:src|dst) )?ports?\b/), '<p><strong>Not this one.</strong> It takes one port. Look a little further down in the manual.</p>'],
      [when(/^(?:(?:src|dst) )?net\b/), '<p><strong>Not this one.</strong> It fits all addresses of a network. You need the word for ports.</p>'],
      [when(/^(?:less|greater|len)\b/), '<p><strong>Not this one.</strong> It is about the size of a packet. You need the word for ports.</p>'],
      [when(/^range\b/), '<p><strong>Not this one.</strong> The word begins like the one for a single port.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the manual, look for the entry for a single port, <em>dst port</em>. The word that you need stands a few entries below it.</p>',
    answer: '<p>The word is <code>portrange</code>.</p>',
    right: `<p><strong>Right: <code>portrange</code>.</strong> Run this on the depot:</p>${block('tcpdump -n -c 2 portrange 6000-6099')}<p>It shows the lights of the shed, at port 6021, and the answer to them. As with <em>port</em>, both directions fit. With <em>dst</em> in front, only one does.</p>`,
  },
});
