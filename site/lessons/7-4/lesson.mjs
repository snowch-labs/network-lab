// Lesson 7.4, A narrow link behind a firewall. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

mountLesson({
  id: 'icmp-mtu-4',
  name: 'Lesson 7.4',
  machine,
  right: 'C',
  example: {
    network: ['mtu-firewall', 'the network of the example'], hosts: ['pc', 'r1', 'r2', 'server'], host: 'pc',
    command: 'ping -c 1 -M do -s 1400 10.0.3.10',
    ran: / 1400\(1428\) bytes of data\.\n\n--- [^\n]*\n1 packets transmitted, 0 received, 100% packet loss/,
    chips: ['tcpdump -n -c 2 icmp', 'ping -c 1 -M do -s 1400 10.0.3.10', 'nft list ruleset', 'nft delete table ip strict'],
  },
  fix: {
    network: ['mtu-silent', 'the network to fix', 'r2-drops-unreachable'], hosts: ['pc', 'r1', 'r2', 'r3', 'server'],
    chips: ['ping -c 1 -M do -s 1400 10.7.3.10', 'tcpdump -n -c 2 icmp', 'nft list ruleset'],
    checks: ['pc-hears-too-big', 'narrow-link-as-it-was', 'server-link-as-it-was', 'pc-is-1500', 'r1-is-1500', 'r2-is-1500', 'r3-other-is-1500', 'r1-firewall-as-it-was'],
    hintChecks: ['r2-still-drops'],
    notYet: 'Not fixed yet: the pc does not get r3\'s message, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['narrow-link-as-it-was'] || !ok['server-link-as-it-was']) return '<p>The MTU of the server\'s link changed. This link cannot carry more than 1300 bytes, whatever its ends are set to. Choose <strong>Reset network</strong>, and mend only the router that drops the message.</p>';
      if (['pc-is-1500', 'r1-is-1500', 'r2-is-1500', 'r3-other-is-1500'].some(key => !ok[key])) return '<p>An MTU on the way changed, and all of them were right. A smaller one on the pc would help only the pc, and no other host. Choose <strong>Reset network</strong>, and mend only the router that drops the message.</p>';
      if (!ok['r1-firewall-as-it-was']) return '<p>r1\'s rule dropped only redirects, and that does no harm. Choose <strong>Reset network</strong>, and take away only the table that drops <em>destination unreachable</em>.</p>';
      if (!ok['r2-still-drops']) return '<p>r2 does not drop the message any more. Something else changed on the way: choose <strong>Reset network</strong>, and take away only that one table.</p>';
      return wrong < 3
        ? `<p>Watch the link towards the pc, first on r3, then on r2 and r1:</p>${block('tcpdump -n -c 2 icmp')}<p>r3 sends a message to the pc. On which router do you not see it any more?</p>`
        : `<p>The message leaves r3, and it does not leave r2. On r2, look at the rules. The name after <em>table ip</em> is the one to take away.</p>${block('nft list ruleset')}`;
    },
    answer: `<p>r3 sends the message, and r2 drops it. r1 has a firewall too, but that one drops only redirects. On r2:</p>${block('nft delete table ip core')}`,
    passed: 'The pc hears that its packets are too big, and which size fits.',
  },
});
