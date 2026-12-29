// Lesson 30.1, A counter at the door. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'ebpf-observe-1',
  name: 'Lesson 30.1',
  machine: {...machine, tools: programs('bpf-tools', 'bpftool and the programs for the kernel')},
  right: 'B',
  example: {
    network: ['bpf-front-door', 'the network of the example'], hosts: ['cafe', 'pc'], host: 'cafe',
    command: 'bpftool map dump name packets',
    // An empty table, and the packets that the question is about, on every run.
    also: {before: `on cafe 'bpftool map delete name packets key 1 0 0 0; bpftool map delete name packets key 6 0 0 0; bpftool map delete name packets key 17 0 0 0' >/dev/null 2>&1; on pc 'ping -c 3 -i 0.2 10.0.1.80' >/dev/null 2>&1`},
    ran: /^\[\{\s+"key": 1,\s+"value": 3\s+\}\n\]\n$/,
    chips: ['bpftool map dump name packets', 'ping -c 2 10.0.1.80', 'tc filter show dev eth0 ingress', 'tc filter del dev eth0 egress'],
  },
  fix: {
    network: ['bpf-wrong-way', 'the network to fix', 'attached-for-egress'], hosts: ['shop', 'customer'],
    chips: ['bpftool map dump name packets', 'tcpdump -n -c 4 udp or icmp', 'tc filter show dev eth0 ingress', 'tc filter show dev eth0 egress'],
    checks: ['counts-the-orders', 'nothing-for-egress'],
    hintChecks: ['count-for-ingress', 'other-for-ingress', 'count-for-egress', 'orders-come'],
    notYet: 'Not fixed yet: the map of the shop does not count the orders alone.',
    hint(ok, wrong) {
      if (!ok['orders-come']) return `<p>No orders come to the shop any more, and at first they did. Choose <strong>Reset network</strong>, and change only where the program is attached.</p>`;
      if (ok['count-for-ingress'] && ok['nothing-for-egress']) return `<p>The program is at the right place now, but the check saw no new order in the map. Wait a few seconds, and choose <strong>Check</strong> again.</p>`;
      if (ok['count-for-ingress']) return `<p>The program counts what comes in now. But a program is still attached for the packets that go out too. Take it away there:</p><pre class="code-block code-form">tc filter del dev eth0 egress</pre>`;
      if (ok['other-for-ingress']) return `<p>A program is attached for the packets that come in, but it is not this one. Take it away, and attach <code>/srv/count.o</code>:</p><pre class="code-block code-form">tc filter del dev eth0 ingress</pre>`;
      if (ok['nothing-for-egress']) return `<p>The program is not attached at all now. Attach it again, with the word for the packets that come in. Step 3 of this lesson has the command.</p>`;
      if (!ok['count-for-egress']) return `<p>For the packets that go out, a program is attached that is not <code>count</code>. Take it away, and attach <code>/srv/count.o</code> for the packets that come in:</p><pre class="code-block code-form">tc filter del dev eth0 egress</pre>`;
      if (wrong < 3) return `<p>The map has protocol 1, and that is ICMP. Look at tcpdump: who sends ICMP here, the customer or the shop? Then compare the two directions of eth0.</p>`;
      return `<p>The program is attached for <em>egress</em>, so it counts the answers of the shop. Take it away there, and attach it for <em>ingress</em>.</p>`;
    },
    answer: `<p>The program is attached for the packets that go out, and there it counts the ICMP answers of the shop. On the shop, take it away:</p><pre class="code-block code-form">tc filter del dev eth0 egress</pre><p>Then attach it for the packets that come in:</p><pre class="code-block code-form">tc filter add dev eth0 ingress bpf da obj /srv/count.o</pre>`,
    passed: 'The kernel of the shop counts each order that comes in.',
  },
});
