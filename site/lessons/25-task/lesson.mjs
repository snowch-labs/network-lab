// The task of chapter 25, Make one link behave like a mobile network. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

// What was typed, without quotation marks, a prompt or a full stop.
const plain = typed => typed.replace(/["'`<>\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[.;:!]$/, '').replace(/^[\w-]*# ?/, '').replace(/^(?:the )?(?:word )?(?:is )?/, '')
  .replace(/^(?:sudo )?tc qdisc (?:add|replace|change) dev \S+ root /, '').replace(/^netem /, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

// The hints of one end of the radio link, in the order of the work.
function end(ok, name, rate) {
  const at = `At <code>eth0</code> of the ${name}, tc`;
  if (ok[`${name}-has-tbf`]) return `<p>${at} shows <em>tbf</em>. It only limits the rate, and an interface has one such setting at a time. netem can do the rate too, in the same command as the delay and the loss.</p>`;
  if (!ok[`${name}-has-netem`]) return `<p>There is no netem at <code>eth0</code> of the ${name} yet. So what the ${name} sends over the radio link goes as over a cable.</p>`;
  if (!ok[`${name}-nothing-extra`]) return `<p>${at} shows a setting that the table does not ask for. A new command does not always remove it. Take the whole setting away, and set it again.</p>`;
  if (ok[`${name}-delay-is-tiny`]) return `<p>${at} prints <em>us</em>. These are millionths of a second. Write <em>ms</em> straight after both numbers.</p>`;
  if (!ok[`${name}-delay`]) return `<p>The delay of the ${name} is not right yet. Which time is in the middle between 30 and 50 ms?</p>`;
  if (!ok[`${name}-jitter`]) return `<p>The delay of the ${name} is right. The jitter is not: how far is it from the middle to 30, and to 50 ms?</p>`;
  if (!ok[`${name}-loss`]) return `<p>The ${name} does not lose 1 % yet. Name the loss in the same command as the delay.</p>`;
  if (!ok[`${name}-rate`]) return `<p>The ${name} should send at most ${rate} Mbit per second. Does the line that tc prints for <code>eth0</code> have a <em>rate</em>, and is it the right one? In tc, <code>mbit</code> means megabits.</p>`;
  return '';
}

mountTask({
  id: 'traffic-control-task',
  name: 'The chapter 25 task',
  machine,
  fix: {
    network: ['tc-mobile', 'the network to change', 'good-cable'], hosts: ['phone', 'mast', 'server'],
    chips: ['tc qdisc show', 'ping -c 10 -i 0.3 172.20.2.10', 'iperf3 -c 172.20.2.10 -t 3', 'iperf3 -c 172.20.2.10 -t 3 -R'],
    checks: ['phone-has-netem', 'phone-rate', 'phone-delay', 'phone-jitter', 'phone-loss', 'mast-has-netem', 'mast-rate', 'mast-delay', 'mast-jitter', 'mast-loss', 'phone-nothing-extra', 'mast-nothing-extra',
      'other-side-is-free', 'server-is-free', 'ping-times-fit'],
    hintChecks: ['phone-delay-is-tiny', 'phone-has-tbf', 'mast-delay-is-tiny', 'mast-has-tbf'],
    word: 'Right.',
    notYet: 'Not yet: the link does not behave as the table says.',
    hint(ok) {
      if (!ok['server-is-free']) return '<p>The server has a setting of tc now. Take it away: only the radio link should be bad.</p>';
      if (!ok['other-side-is-free']) return '<p>The mast has a setting at <code>eth1</code>. That is the link to the server, and it should stay good. Take the setting away. At which interface do the packets for the phone leave?</p>';
      if (!ok['phone-has-netem'] && !ok['mast-has-netem'] && !ok['phone-has-tbf'] && !ok['mast-has-tbf']) return '<p>netem is at neither end of the radio link yet. Begin with the phone: what it sends leaves at <code>eth0</code>.</p>';
      return end(ok, 'phone', 1) || end(ok, 'mast', 4) || `<p>Both settings are right, but the pings did not show it. Choose <strong>Check</strong> once more. If that does not help, ${RESET}.</p>`;
    },
    answer: `<p>On the phone:</p>${block('tc qdisc replace dev eth0 root netem delay 40ms 10ms loss 1% rate 1mbit')}<p>On the mast:</p>${block('tc qdisc replace dev eth0 root netem delay 40ms 10ms loss 1% rate 4mbit')}<p>If something is set at <code>eth1</code> of the mast or on the server, choose <strong>Reset network</strong> first.</p>`,
    passed: 'The link is slow, late and loses packets, in both directions.',
  },
  question: {
    // The word alone, or with one or two times after it.
    accept: when(/^slot(?: (?:time|min_delay|\d+(?:\.\d+)?(?:ns|us|ms|s)?)){0,2}$/),
    replies: [
      [when(/^slots$/), '<p><strong>Almost.</strong> The manual writes it without the last letter.</p>'],
      [when(/\bslot\b/), '<p><strong>Almost.</strong> The right word is in there. Type it alone.</p>'],
      [when(/^(?:delay|jitter)\b/), '<p><strong>Not this one.</strong> It holds each packet for a time of its own. Look for the one that lets packets gather, and then go together.</p>'],
      [when(/^distribution\b/), '<p><strong>Not this one.</strong> It says which delays come more often than others.</p>'],
      [when(/^rate\b/), '<p><strong>Not this one.</strong> It sends one packet after the other at a steady pace.</p>'],
      [when(/^limit\b/), '<p><strong>Not this one.</strong> It says how many packets may wait, and not when they go.</p>'],
      [when(/^(?:loss|duplicate|corrupt|reorder|ecn|gap)\b/), '<p><strong>Not this one.</strong> It changes what happens to single packets, and not when a group of them goes.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> Look for the option whose text speaks of packets that have <em>accumulated</em>, which means: gathered. It names WiFi and LTE.</p>',
    answer: '<p>The word is <code>slot</code>.</p>',
    right: `<p><strong>Right: <code>slot</code>.</strong> A slot is a short time that belongs to you. Try it on the phone:</p>${block('tc qdisc replace dev eth0 root netem slot 500ms', 'ping -c 20 -i 0.1 172.20.2.10')}<p>Now the replies come in groups. In each group, the first ping has waited longest, and every later one about 100 ms less. To go back to the good link, choose <strong>Reset network</strong>.</p>`,
  },
});
