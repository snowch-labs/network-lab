// Lesson 31.2, One more address. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'xdp-2',
  name: 'Lesson 31.2',
  machine: {...machine, tools: programs('bpf-tools', 'bpftool and the programs for the kernel')},
  right: 'B',
  example: {
    network: ['xdp-one-address', 'the network of the example'], hosts: ['cafe', 'guest', 'pc'], host: 'cafe',
    command: 'bpftool map dump name blocked',
    // The same state on every run, whatever Try it has changed.
    also: {before: `on cafe 'ip link show dev eth0 | grep -q drop_blocked || { ip link set dev eth0 xdp off; ip link set dev eth0 xdpgeneric off; sleep 1; ip link set dev eth0 xdp obj /srv/blocked.o sec xdp; }; bpftool map update name blocked key 10 0 1 66 value 0 0 0 0'; on guest 'ping -c 3 -i 0.2 -W 1 10.0.1.80' >/dev/null 2>&1`},
    ran: /"address": \[10,0,1,66\s+\]\s+\},\s+"value": \{\s+"dropped": 3\s/,
    chips: ['bpftool map dump name blocked', 'ping -c 2 -W 1 10.0.1.80', 'bpftool map delete name blocked key 10 0 1 66'],
  },
  fix: {
    network: ['xdp-back-to-front', 'the network to fix', 'back-to-front'], hosts: ['shop', 'noisy', 'customer'],
    chips: ['tcpdump -n -c 6 icmp', 'bpftool map dump name blocked'],
    checks: ['noisy-gets-none', 'customer-gets-answers', 'only-noisy-in-the-map'],
    hintChecks: ['noisy-in-the-map', 'old-entry-in-the-map', 'program-at-eth0', 'other-at-eth0', 'noise-goes-on'],
    notYet: 'Not fixed yet: the map should stop noisy, and nobody else.',
    hint(ok, wrong) {
      if (!ok['noise-goes-on']) return `<p>The pings of noisy have stopped at their source, and at first they came. Choose <strong>Reset network</strong>, and work only on the shop.</p>`;
      if (ok['other-at-eth0']) return `<p>Another program is at eth0 now, <code>no_icmp</code>, and it drops the pings of everybody. Take it away, and then load <code>/srv/blocked.o</code>. Its map begins empty, so the address of noisy has to go in again. First take the other one away:</p><pre class="code-block code-form">ip link set dev eth0 xdp off</pre>`;
      if (!ok['program-at-eth0']) return `<p>The program is not at eth0 any more, and its map went with it. Put it back. It begins with an empty map:</p><pre class="code-block code-form">ip link set dev eth0 xdp obj /srv/blocked.o sec xdp</pre>`;
      if (!ok['customer-gets-answers']) return `<p>The customer gets no answers any more, and at first it did. Is its address, 10.7.1.20, in the map? Then take that entry out. When it is not there, choose <strong>Reset network</strong>.</p>`;
      if (ok['noisy-in-the-map'] && ok['old-entry-in-the-map']) return `<p>The address of noisy is in the map now, and that is right. But the wrong entry is still there. That address belongs to somebody else in the Internet. Take it out:</p><pre class="code-block code-form">bpftool map delete name blocked key 66 1 7 10</pre>`;
      if (ok['only-noisy-in-the-map']) return `<p>The map is right now, but noisy still got an answer. Choose <strong>Check</strong> again.</p>`;
      if (ok['noisy-in-the-map']) return `<p>The address of noisy is in the map now, and that is right. But the map has another address too. Take out every address except 10.7.1.66.</p>`;
      if (!ok['old-entry-in-the-map']) return `<p>The map does not have the address of noisy, 10.7.1.66. Write it with four numbers and spaces, in this order. After <em>value</em> come four zeros.</p>`;
      if (wrong < 3) return `<p>Compare the address in the map with those that tcpdump prints, number by number. Is the order the same? And has the program dropped anything with this entry?</p>`;
      return `<p>The address is in the map back to front: 66.1.7.10, and not 10.7.1.66. Take this entry out, and write the right one.</p>`;
    },
    answer: `<p>The address of noisy is in the map back to front. On the shop, take that entry out:</p><pre class="code-block code-form">bpftool map delete name blocked key 66 1 7 10</pre><p>Then write the right one:</p><pre class="code-block code-form">bpftool map update name blocked key 10 7 1 66 value 0 0 0 0</pre>`,
    passed: 'The shop drops what noisy sends, and still answers its customer.',
  },
});
