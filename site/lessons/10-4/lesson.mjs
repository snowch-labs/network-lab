// Lesson 10.4, Only what is on the list. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'firewalls-4',
  name: 'Lesson 10.4',
  machine,
  right: 'B',
  example: {
    network: ['fw-only-listed', 'the network of the example'], hosts: ['web', 'visitor'], host: 'web',
    command: 'wget -qO - 127.0.0.1:8080',
    ran: /^wget: can't connect to remote host \(127\.0\.0\.1\): Connection timed out/,
    chips: ['nft add rule ip guard incoming iifname lo accept', 'wget -qO - 127.0.0.1:8080', 'wget -qO - 10.0.1.80:8080', 'ping -c 1 10.0.1.80', 'nft add rule ip guard incoming icmp type echo-request accept'],
  },
  fix: {
    network: ['fw-no-ping', 'the network to fix', 'no-pings'], hosts: ['server', 'r1', 'monitor'],
    chips: ['tcpdump -n -c 1 icmp', 'tcpdump -n -i any -c 2 icmp', 'nft list ruleset', 'ping -c 1 10.7.2.80'],
    checks: ['monitor-reaches-the-server', 'monitor-gets-the-page', 'staff-page-is-closed', 'server-answers-r1', 'server-has-its-staff-page', 'list-is-there'],
    hintChecks: ['rule-for-pings'],
    notYet: 'Not fixed yet: the monitor gets no reply, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['server-answers-r1'] || !ok['server-has-its-staff-page']) return `<p>Something on the server changed, and its list was right. So ${RESET}, and find out first where the pings are lost.</p>`;
      if (!ok['list-is-there']) return `<p>r1 does not drop the rest any more. So ${RESET}, and add one rule to its list.</p>`;
      if (!ok['staff-page-is-closed']) return `<p>The monitor gets the page for the staff now. A rule on r1 lets in more than pings. So ${RESET}, and add a rule that names only the pings.</p>`;
      if (!ok['monitor-gets-the-page']) return `<p>The page at port 80 does not get through r1 any more, and at first it did. So ${RESET}, and add only one rule.</p>`;
      if (ok['rule-for-pings']) return `<p>r1 has a rule for pings now, but it does not let the monitor's ping through. This ping comes in through eth0, from 10.7.1.10. Does the rule name something else, or does one above it drop the ping? If you do not find it, ${RESET}, and add only the rule from the table of this lesson.</p>`;
      return wrong < 3
        ? '<p>Follow the ping. On the server, tcpdump shows none. On r1, each ping comes in through eth0, and there is no line for eth1. Which host drops it, and does its list have a rule that fits a ping?</p>'
        : '<p>r1 drops the pings. No rule in its list fits an echo request, which is what ping sends. The table is <em>shield</em>, the list is <em>transit</em>, and the rule for pings is in the table of this lesson.</p>';
    },
    answer: `<p>The pings come to r1 and go no further. The server's list has a rule for them, and r1's has none. On r1:</p>${block('nft add rule ip shield transit icmp type echo-request accept')}`,
    passed: 'The monitor sees the server again, and the page for the staff stays closed.',
  },
});
