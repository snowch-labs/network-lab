// Lesson 31.3, Two visitors. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'xdp-3',
  name: 'Lesson 31.3',
  machine: {...machine, tools: programs('bpf-tools', 'bpftool and the programs for the kernel')},
  right: 'B',
  example: {
    network: ['xdp-two-visitors', 'the network of the example'], hosts: ['cafe', 'ann', 'ben'], host: 'cafe',
    command: 'tcpdump -n -c 4 icmp',
    // The same state on every run, whatever Try it has changed.
    also: {before: `on cafe 'ip link show dev eth0 | grep -q drop_blocked || { ip link set dev eth0 xdp off; ip link set dev eth0 xdpgeneric off; sleep 1; ip link set dev eth0 xdp obj /srv/blocked.o sec xdp; }; bpftool map update name blocked key 10 0 1 11 value 0 0 0 0'`},
    ran: /(?:[\d:.]+ IP 10\.0\.1\.12 > 10\.0\.1\.80: ICMP echo request[^\n]*\n){4}4 packets captured/, wide: true,
    chips: ['bpftool map dump name blocked', 'nft list ruleset', 'tcpdump -n -c 6 icmp', 'bpftool map delete name blocked key 10 0 1 11'],
  },
  fix: {
    network: ['xdp-silent-customer', 'the network to fix', 'customer-in-the-map'], hosts: ['shop', 'customer', 'noisy'],
    chips: ['tcpdump -n -c 2 icmp', 'nft list ruleset'],
    checks: ['customer-gets-answers', 'noisy-gets-none', 'noisy-as-before'],
    hintChecks: ['customer-in-the-map', 'program-at-eth0', 'other-at-eth0'],
    notYet: 'Not fixed yet: the customer should get answers, and noisy none.',
    hint(ok, wrong) {
      if (!ok['noisy-as-before']) return `<p>Something has changed on noisy: its interface is off, or has a program. Choose <strong>Reset network</strong>, and work only on the shop.</p>`;
      if (ok['other-at-eth0']) return `<p>Another program is at eth0 of the shop now, <code>no_icmp</code>, and it drops the pings of everybody. Choose <strong>Reset network</strong>, and change only the map.</p>`;
      if (!ok['noisy-gets-none'] && !ok['program-at-eth0']) return `<p>The program of the shop is not at eth0 any more, and its map went with it. It also kept noisy out. Choose <strong>Reset network</strong>, and change only its map.</p>`;
      if (!ok['noisy-gets-none']) return `<p>Now noisy gets answers, because its address is not in the map any more. Put it back:</p><pre class="code-block code-form">bpftool map update name blocked key 10 7 1 66 value 0 0 0 0</pre>`;
      if (!ok['customer-in-the-map']) return `<p>XDP does not stop the customer any more, and that is right. But it still gets no answers. Did you change the firewall, or load a program on the customer? Take that back, or choose <strong>Reset network</strong>.</p>`;
      if (wrong < 3) return `<p>An XDP program comes before tcpdump and nft. Is there one at eth0? Its map shows which addresses it drops. This shows the program:</p><pre class="code-block code-form">ip link show dev eth0</pre>`;
      return `<p>The program <code>drop_blocked</code> is at eth0, and the address of the customer, 10.7.1.20, is in its map. Take only this entry out.</p>`;
    },
    answer: `<p>The program <code>drop_blocked</code> is at eth0, and the customer is in its map. So its packets never come to the firewall. On the shop, take the entry out:</p><pre class="code-block code-form">bpftool map delete name blocked key 10 7 1 20</pre>`,
    passed: 'The customer gets as far as the firewall, and the firewall lets it in.',
  },
});
