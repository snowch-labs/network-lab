// Lesson 24.1, Two offices and a provider. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tunnels-1',
  name: 'Lesson 24.1',
  machine,
  right: 'C',
  example: {
    network: ['tun-two-offices', 'the network of the example'], hosts: ['isp', 'r1', 'pc', 'r2', 'server'], host: 'isp',
    command: 'tcpdump -n -c 2 ip',
    ran: /GREv0, length \d+: IP 10\.0\.\d\.\d+ > 10\.0\.\d\.\d+: ICMP echo re/,
    chips: ['traceroute -n 10.0.2.20', 'ip route', 'ip tunnel show', 'tcpdump -n -c 2 ip'],
  },
  fix: {
    network: ['tun-silent-office', 'the network to fix', 'old-address'], hosts: ['r1', 'r2', 'pc', 'isp', 'server'],
    chips: ['tcpdump -n -i eth1 -c 6 ip', 'ip tunnel show', 'ping -c 5 10.7.2.20'],
    checks: ['pc-reaches-server', 'goes-through-a-tunnel', 'provider-knows-no-library', 'r1-reaches-r2', 'r2-is-as-it-was'],
    hintChecks: ['r1-tunnel-is-there', 'r1-sends-to-r2', 'r1-has-the-route'],
    notYet: 'Not fixed yet: the pc gets no reply through the tunnel, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['provider-knows-no-library'] || !ok['r1-reaches-r2'] || !ok['r2-is-as-it-was']) return '<p>Something on isp or r2, or r1\'s own line, is not as it was, and it was right. Choose <strong>Reset network</strong>, and change only the tunnel on r1.</p>';
      if (!ok['r1-tunnel-is-there']) return '<p>r1 has no tunnel <em>gre7</em> that is on. If you turned it off, run <em>ip link set gre7 up</em>. Its route has gone too, so add it again:</p><pre class="code-block code-form">ip route add 10.7.2.0/24 dev gre7</pre><p>If you deleted the tunnel, choose <strong>Reset network</strong>.</p>';
      if (!ok['r1-sends-to-r2'] && wrong < 3) return '<p>tcpdump on r1 shows a message from 203.0.113.1: a host is <em>unreachable</em>. Which address does it name, and which one does r2 have in the picture?</p>';
      if (!ok['r1-sends-to-r2']) return '<p>r1\'s tunnel <em>gre7</em> does not send to r2 yet. r2 has the address 198.51.100.80. On r1, <em>ip tunnel show</em> has the address of the far end after <em>remote</em>.</p>';
      if (!ok['r1-has-the-route']) return '<p>The tunnel is right, but r1 has no route into it. Add one:</p><pre class="code-block code-form">ip route add 10.7.2.0/24 dev gre7</pre>';
      return '<p>r1 sends to the right address, but the pc gets no reply. On r1, <em>ip tunnel show</em> has to say <em>local 203.0.113.7</em>. If it does, wait ten seconds and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>, and change only the tunnel.</p>';
    },
    answer: '<p>r2 has the address 198.51.100.80 now, and r1\'s tunnel still sends to the old one. On r1:</p><pre class="code-block code-form">ip link set gre7 type gre remote 198.51.100.80</pre>',
    passed: 'Both ends of the tunnel name each other again.',
  },
});
