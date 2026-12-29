// Lesson 11.3, The first packet to a server. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'ipv6-3',
  name: 'Lesson 11.3',
  machine,
  right: 'B',
  example: {
    network: ['ip6-first-question', 'the network of the example'], hosts: ['pc', 'server'], host: 'pc',
    command: 'tcpdump -n -c 4',
    ran: /IP6 2001:db8:0:1::10 > ff02::1:ff00:20: ICMP6, neighbor solicitation, who has 2001:db8:0:1::20/,
    chips: ['ip -6 neigh', 'tcpdump -n -e -c 1', 'tcpdump -n -c 4', 'ping -c 1 2001:db8:0:1::77'],
  },
  fix: {
    network: ['ip6-unheard', 'the network to fix', 'port-without-groups'], hosts: ['pc', 'laptop', 'printer', 'switch'],
    chips: ['ping -c 1 2001:db8:7:1::20', 'ip -6 neigh', 'bridge -d link'],
    checks: ['pc-reaches-printer', 'laptop-reaches-printer', 'printer-reaches-pc', 'pc-reaches-laptop', 'ipv4-works', 'ports-on-switch', 'no-entry-by-hand', 'laptop-has-no-entry-by-hand'],
    hintChecks: ['printer-port-floods-groups'],
    notYet: "Not fixed yet: somebody does not find the printer with IPv6, or something changed that was right.",
    hint(ok, wrong) {
      if (!ok['ports-on-switch']) return `<p>Not all three cables are in the switch any more. So ${RESET}, and change only one setting of one port.</p>`;
      if (!ok['ipv4-works'] || !ok['pc-reaches-laptop'] || !ok['printer-reaches-pc']) return `<p>Something does not work now that worked at first. So ${RESET}, and change only one setting of one port.</p>`;
      if (!ok['no-entry-by-hand'] || !ok['laptop-has-no-entry-by-hand']) return `<p>The pc or the laptop has a line in its list that ends in <em>PERMANENT</em>, written by hand. Every other host would need one too. Take it away, and mend the switch if you have not yet:</p><pre class="code-block code-form">ip neigh del 2001:db8:7:1::20 dev eth0</pre>`;
      if (ok['printer-port-floods-groups']) return `<p>The printer's port has the right setting now, and something else is in the way. So ${RESET}, and change only this setting.</p>`;
      return wrong < 3
        ? `<p>A ping may get a reply just now: a host learns the printer's hardware address when the printer asks first. Check makes the host forget it and ask again, and then no answer comes. The question goes to a group. Which setting of a port is for groups, and at which port is it off?</p>`
        : `<p>The printer is at eth2 of the switch. There, <code>mcast_flood</code> is off, so no question for a group gets to the printer. A ping works only for a host that the printer has asked first.</p>`;
    },
    answer: `<p>At the printer's port, the switch leaves out what is for a group. On the switch:</p>
<pre class="code-block code-form">bridge link set dev eth2 mcast_flood on</pre>`,
    passed: "The printer hears the question again, and answers it.",
  },
});
