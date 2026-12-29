// Lesson 9.2, A server blocks one address. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const RESET = 'choose <strong>Reset network</strong>';
const WATCH = block('tcpdump -n -c 2 icmp');

mountLesson({
  id: 'nat-2',
  name: 'Lesson 9.2',
  machine,
  right: 'B',
  example: {
    network: ['nat-one-blocked', 'the network of the example'], hosts: ['pc-2', 'pc-1', 'r1', 'web'], host: 'pc-2',
    command: 'ping -c 1 203.0.113.80',
    ran: /^PING 203\.0\.113\.80 [^\n]*\n\n--- [^\n]*\n1 packets transmitted, 0 received, 100% packet loss/,
    chips: ['nft list ruleset', 'nft delete table ip guard', 'tcpdump -n -i any -c 4 icmp', 'ping -c 1 203.0.113.80'],
  },
  fix: {
    network: ['nat-guest-list', 'the network to fix', 'list-has-the-pc'], hosts: ['web', 'pc', 'r1', 'r2', 'stranger'],
    chips: ['tcpdump -n -c 2 icmp', 'nft list ruleset', 'ping -c 1 203.0.113.80'],
    checks: ['pc-gets-in', 'stranger-stays-out', 'list-is-there', 'r1-translates', 'r2-translates'],
    hintChecks: ['list-has-r2', 'list-has-r1'],
    notYet: 'Not fixed yet: the pc gets no reply from web, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['r1-translates'] || !ok['r2-translates']) return `<p>A rule on r1 or on r2 changed, and both were right. So ${RESET}, and change only the list on web.</p>`;
      if (!ok['list-is-there']) return `<p>web does not keep others out any more. So ${RESET}, and add one address to the list.</p>`;
      if (!ok['stranger-stays-out']) return `<p>The stranger gets in now too. A rule fits more than the one address that you want. Empty the list, and add only the address that web sees:</p>${block('nft flush chain ip guests incoming')}`;
      if (ok['list-has-r2']) return `<p>The address that web sees is on the list now. Something else changed on the way: ${RESET}, and change only the list on web.</p>`;
      if (ok['list-has-r1']) return `<p>100.64.0.2 is r1's address, and web does not see that one either. On web, look at two packets. Which address do they come from?</p>${WATCH}`;
      return wrong < 3
        ? `<p>web never sees the address that the pc has at home. On web, look at two packets:</p>${WATCH}<p>In each line, the first address is the one that the packet comes from.</p>`
        : '<p>The pings come to web from 203.0.113.7. The table on web is <em>guests</em>, and the list in it is <em>incoming</em>.</p>';
    },
    answer: `<p>On web, tcpdump shows that the pings come from 203.0.113.7, r2's address. On web:</p>${block('nft add rule ip guests incoming ip saddr 203.0.113.7 accept')}`,
    passed: 'Two routers put in their own address, r1 and then r2, and web sees only the last one.',
  },
});
