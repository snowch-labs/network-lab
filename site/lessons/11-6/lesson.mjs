// Lesson 11.6, One name, two addresses. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'ipv6-6',
  name: 'Lesson 11.6',
  machine,
  right: 'B',
  example: {
    network: ['ip6-two-addresses', 'the network of the example'], hosts: ['pc', 'server', 'web'], host: 'pc',
    command: 'ping -c 1 www.shop.test',
    ran: /\n64 bytes from www\.shop\.test \(2001:db8:0:2::80\): icmp_seq=1 /,
    chips: ['dig www.shop.test AAAA', 'dig www.shop.test', 'ip -6 route del default', 'ping -c 1 www.shop.test'],
  },
  fix: {
    network: ['ip6-old-record', 'the network to fix', 'old-record'], hosts: ['pc', 'server', 'web', 'r1'],
    chips: ['ping -c 1 www.shop.test', 'dig www.shop.test', 'dig www.shop.test AAAA', 'cat /etc/dnsmasq.d/office.conf', 'pkill dnsmasq', 'dnsmasq'],
    checks: ['pc-learns-the-ipv6-address', 'name-leads-to-web', 'pc-learns-the-ipv4-address', 'server-runs', 'web-replies-with-ipv6', 'web-has-one-address'],
    hintChecks: ['file-has-the-ipv6-address', 'file-has-the-old-address', 'file-has-the-ipv4-address'],
    notYet: "Not fixed yet: the name does not lead to both addresses of web, or something changed that was right.",
    hint(ok, wrong) {
      if (!ok['web-replies-with-ipv6'] || !ok['web-has-one-address']) return `<p>web or the way to it changed, and they were right. So ${RESET}, and change only the file on the server.</p>`;
      if (!ok['file-has-the-ipv4-address']) return `<p>The line in the server's file does not have web's IPv4 address any more, and it was right. So ${RESET}, and change only the IPv6 address.</p>`;
      if (!ok['server-runs']) return `<p>The program for names does not run on the server. Start it:</p><pre class="code-block code-form">dnsmasq</pre><p>If it prints an error, the line in the file is not right yet.</p>`;
      if (ok['file-has-the-ipv6-address'] && ok['file-has-the-old-address']) return `<p>The file has the right IPv6 address now, and the old one too. Nobody should get the old one any more. Take it out of the file, and start the program again.</p>`;
      if (ok['file-has-the-ipv6-address'] && !ok['pc-learns-the-ipv6-address']) return `<p>The file is right now. But the program read it before you changed it. So start it again on the server:</p><pre class="code-block code-form">pkill dnsmasq</pre><pre class="code-block code-form">dnsmasq</pre>`;
      if (ok['file-has-the-ipv6-address']) return `<p>The server gives the right addresses now, but the pc does not reach web by its name. So ${RESET}, and change only the file on the server.</p>`;
      if (!ok['file-has-the-old-address']) return `<p>The old address is gone from the file, but web's IPv6 address is not in its place. The line needs both addresses, with a comma between them.</p>`;
      return wrong < 3
        ? `<p>r1 says <em>No route</em>: it knows no way to the address that ping uses. Is that one of web's addresses in the picture? Who told the pc this address?</p>`
        : `<p>The file on the server has 2001:db8:7:9::80, and web has 2001:db8:7:2::80. Change <em>7:9::80</em> into <em>7:2::80</em>, and start the program again.</p>`;
    },
    answer: `<p>The server still has the IPv6 address that web had before. On the server:</p>
<pre class="code-block code-form">sed -i s/7:9::80/7:2::80/ /etc/dnsmasq.d/office.conf</pre><pre class="code-block code-form">pkill dnsmasq</pre><pre class="code-block code-form">dnsmasq</pre>`,
    passed: "The name leads to both addresses of web, and both are right.",
  },
});
