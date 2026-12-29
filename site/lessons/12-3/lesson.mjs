// Lesson 12.3, An alarm for the guard. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'ports-udp-3',
  name: 'Lesson 12.3',
  machine,
  right: 'C',
  example: {
    network: ['udp-through-a-firewall', 'the network of the example'], hosts: ['shop', 'r1', 'guard'], host: 'shop',
    command: 'echo fire | nc -u -w 1 10.0.2.80 5001',
    ran: /^$/,
    chips: ['nft flush chain ip guard passing', 'echo fire | nc -u -w 1 10.0.2.80 5001', 'cat /srv/alarm.txt', 'pkill alarm'],
  },
  fix: {
    network: ['udp-wrong-rule', 'the network to fix', 'tcp-in-place-of-udp'], hosts: ['r1', 'r2', 'freezer', 'logger'],
    chips: ['tcpdump -n -i any -c 2 udp', 'nft list ruleset', 'cat /srv/readings.txt'],
    checks: ['readings-arrive', 'setup-is-closed', 'setup-is-closed-to-the-freezer', 'logger-has-both-programs', 'freezer-reaches-the-logger', 'r1-is-as-it-was', 'r2-drops-the-rest'],
    hintChecks: ['rule-for-udp'],
    notYet: 'Not fixed yet: the readings do not arrive, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['logger-has-both-programs']) return `<p>One of the two programs does not listen on the logger any more. So ${RESET}, and change only the list on one router.</p>`;
      if (!ok['r1-is-as-it-was']) return `<p>The list on r1 is not as it was, and it was right: the messages went out of r1. So ${RESET}, and look at r2.</p>`;
      if (!ok['r2-drops-the-rest']) return `<p>r2 does not drop the rest any more. So ${RESET}, and add one rule to its list.</p>`;
      if (!ok['freezer-reaches-the-logger']) return `<p>Pings do not get through r2 any more, and at first they did. So ${RESET}, and add one rule to its list.</p>`;
      if (!ok['setup-is-closed'] || !ok['setup-is-closed-to-the-freezer']) return `<p>The program <em>setup</em> answers people outside the office now. A rule on a router lets in more than the readings. So ${RESET}, and add a rule that names UDP and the port of the readings.</p>`;
      if (ok['rule-for-udp']) return `<p>r2 has a rule for this port of UDP now, but it does not let the readings through. They come in through eth0, from 10.7.1.20. Does the rule name something else, or does one above it drop them? If you do not find it, ${RESET}.</p>`;
      return wrong < 3
        ? '<p>The messages go out of r1, and come into r2. There they stop. Compare the lists of the two routers, line by line.</p>'
        : '<p>r2 accepts <em>tcp dport 6001</em>, and the readings are UDP. A rule for TCP does not fit them, although the port is the same. The rule that r2 needs stands in the list of r1.</p>';
    },
    answer: `<p>The messages stop at r2. Its rule for port 6001 is for TCP, and the readings are UDP. On r2:</p>${block('nft add rule ip shield transit udp dport 6001 accept')}`,
    passed: 'The readings arrive, and <em>setup</em> is still only for the office.',
  },
});
