// Lesson 11.5, A pc that nobody set up. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'ipv6-5',
  name: 'Lesson 11.5',
  machine,
  right: 'C',
  example: {
    network: ['ip6-new-pc', 'the network of the example'], hosts: ['pc', 'r1', 'web'], host: 'pc',
    command: 'ip -6 addr',
    ran: /\n    inet6 2001:db8:0:1:0:aff:fe00:110\/64 scope global /,
    chips: ['tcpdump -n -c 1 ip6 multicast', 'ip -6 route', 'ping -c 1 2001:db8:0:2::80', 'ip addr del 2001:db8:0:1:0:aff:fe00:110/64 dev eth0', 'ip -6 addr'],
  },
  fix: {
    network: ['ip6-wrong-network', 'the network to fix', 'other-network'], hosts: ['pc', 'r1', 'web'],
    chips: ['ip -6 addr', 'ping -c 1 2001:db8:7:2::80'],
    checks: ['pc-has-made-the-right-address', 'pc-reaches-web', 'r1-has-the-right-address', 'r1-has-one-address', 'r1-announces', 'r1-reaches-web', 'r1-forwards', 'web-is-as-it-was', 'pc-has-no-address-by-hand'],
    hintChecks: ['r1-has-it-with-any-prefix', 'r1-is-in-the-network'],
    notYet: "Not fixed yet: the pc does not reach web, or something changed that was right.",
    hint(ok, wrong) {
      if (!ok['r1-announces'] || !ok['r1-reaches-web'] || !ok['r1-forwards'] || !ok['web-is-as-it-was']) return `<p>Something on r1 or web changed that was right. So ${RESET}, and change only one address.</p>`;
      if (!ok['pc-has-no-address-by-hand']) return `<p>The pc has an address that somebody typed. Every new host in the office would need one too. Take it away, and look at the host that sends the announcements.</p>`;
      if (ok['r1-has-the-right-address'] && !ok['r1-has-one-address']) return `<p>r1 has the right address now, and another one beside it. It announces the networks of both. Take the other one away.</p>`;
      if (ok['r1-has-the-right-address'] && !ok['pc-has-made-the-right-address']) return `<p>r1 has the right address now. The pc has not made its own yet. Wait a few seconds, and choose <strong>Check</strong> again. If that does not help, ${RESET}.</p>`;
      if (ok['r1-has-the-right-address']) return `<p>The pc has an address in the right network, and still no reply. Wait ten seconds, and choose <strong>Check</strong> again. If that does not help, ${RESET}, and change only one address.</p>`;
      if (ok['r1-has-one-address'] && ok['r1-is-in-the-network'] && !ok['r1-has-it-with-any-prefix']) return `<p>r1 announces the right network now. But its own address is not the first one in it, the one that ends in ::1. Take it away, and add the right one.</p>`;
      if (ok['r1-has-it-with-any-prefix']) return `<p>r1 has the right address, but not with the prefix <code>/64</code>. Take it away with the prefix that <em>ip -6 addr</em> shows, and add it with <code>/64</code>.</p>`;
      if (!ok['r1-has-one-address']) return `<p>The address that r1 has in the office is not right yet, or it has none there. It is the first one in the network that the provider has given, and it needs the prefix <code>/64</code>.</p>`;
      return wrong < 3
        ? `<p>Compare the first four groups of the pc's address with the network in the picture. The pc has them from an announcement. Which host sends it, and from where does that host take the network?</p>`
        : `<p>The address of r1 on eth0 is not right yet. r1 announces the network of this address, and the pc takes the first half of its own address from there. The office's network is 2001:db8:7:1::/64, and r1 should have the first address in it, with the prefix <code>/64</code>.</p>`;
    },
    answer: `<p>r1 has an address of another network on eth0, so it announces that network. On r1:</p>
<pre class="code-block code-form">ip addr del 2001:db8:7:9::1/64 dev eth0</pre><pre class="code-block code-form">ip addr add 2001:db8:7:1::1/64 dev eth0</pre>`,
    passed: "r1 announces the right network, and every host in the office makes itself a right address.",
  },
});
