// Lesson 24.2, What the provider can read. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tunnels-2',
  name: 'Lesson 24.2',
  machine,
  right: 'B',
  example: {
    network: ['tun-wg-offices', 'the network of the example'], hosts: ['isp', 'r1', 'r2', 'pc', 'server'], host: 'isp',
    command: 'tcpdump -n -c 2 ip',
    ran: /IP \d[\d.]+\.51820 > \d[\d.]+\.51820: UDP, length \d+/,
    chips: ['wg show', 'tcpdump -n -i wg0 -c 2', 'tcpdump -n -c 2 ip'],
  },
  fix: {
    network: ['tun-wg-archive', 'the network to fix', 'one-network-short'], hosts: ['pc', 'r1', 'r2', 'server', 'store', 'isp'],
    chips: ['ping -c 1 10.7.2.20', 'ping -c 1 10.7.3.30', 'ip route', 'wg show', 'wg set wg0 peer sMo82IJOSCdO8R1ZSrgyZTuzTKhsBTN1kf2IirEJ0nA= allowed-ips '],
    checks: ['pc-reaches-store', 'only-these-networks', 'pc-reaches-server', 'provider-knows-no-building', 'r2-is-as-it-was', 'r1-has-one-peer', 'r1-has-its-routes'],
    hintChecks: ['archive-is-allowed'],
    notYet: 'Not fixed yet: the pc does not reach both hosts, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['provider-knows-no-building'] || !ok['r2-is-as-it-was']) return '<p>Something on isp or r2 is not as it was, and it was right. Choose <strong>Reset network</strong>, and change only the tunnel on r1.</p>';
      if (!ok['r1-has-one-peer']) return '<p>r1\'s tunnel is off, or it does not have exactly one peer any more. With another key, <em>wg set</em> makes a second peer. Choose <strong>Reset network</strong>, and tap the command, so that the key is right.</p>';
      if (!ok['r1-has-its-routes']) return '<p>r1 does not send both networks into the tunnel any more. Its routes were right. Choose <strong>Reset network</strong>, and change only the tunnel.</p>';
      if (!ok['only-these-networks']) return '<p>r1 now takes more from r2 than packets of the two networks. Name only these two: <code>10.7.2.0/24,10.7.3.0/24</code>.</p>';
      if (!ok['pc-reaches-server'] && !ok['pc-reaches-store'] && !ok['archive-is-allowed']) return '<p>r1\'s list fits neither network now. The new list takes the place of the old one, so name both networks, each with its <code>/24</code>.</p>';
      if (!ok['pc-reaches-server'] && ok['pc-reaches-store']) return '<p>store replies now, and the server does not any more. The new list has taken the place of the old one. Name both networks, each with its <code>/24</code>, with a comma and no space between them.</p>';
      if (!ok['pc-reaches-server']) return '<p>The archive is in the list, but neither host replies. Something else on the way has changed. Choose <strong>Reset network</strong>, and change only the list.</p>';
      if (!ok['archive-is-allowed'] && wrong < 3) return '<p>The message comes from 10.7.1.1, and that is r1. It has a route to 10.7.3.0/24 into <code>wg0</code>. But which peer may have the address 10.7.3.30? On r1, <em>wg show</em> says it in the line <em>allowed ips</em>.</p>';
      if (!ok['archive-is-allowed']) return '<p>r1\'s list for its peer needs 10.7.2.0/24 and 10.7.3.0/24, each with its <code>/24</code>. Without that, an address stands for one host only.</p>';
      return '<p>The list has the archive now, but store does not reply. Wait ten seconds, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>, and change only the list.</p>';
    },
    answer: '<p>r1 has a route to the archive, but no peer may have its addresses. So r1 drops the packet and tells the pc. On r1:</p><pre class="code-block code-form">wg set wg0 peer sMo82IJOSCdO8R1ZSrgyZTuzTKhsBTN1kf2IirEJ0nA= allowed-ips 10.7.2.0/24,10.7.3.0/24</pre>',
    passed: 'The peer may have both networks now, and nothing else.',
  },
});
