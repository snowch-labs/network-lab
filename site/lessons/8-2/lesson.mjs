// Lesson 8.2, Can the pc leave its network? The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

const FILE = '/etc/dnsmasq.d/office.conf';

mountLesson({
  id: 'dhcp-dns-2',
  name: 'Lesson 8.2',
  machine,
  right: 'B',
  example: {
    network: ['dhcp-gateway', 'the network of the example'], hosts: ['pc', 'server', 'r1', 'web'], host: 'pc',
    command: 'ip route',
    ran: /^default via 10\.0\.1\.1 dev eth0 *\n10\.0\.1\.0\/24 dev eth0 proto kernel /,
    chips: ['cat /var/lib/dhcp/dhclient.leases', `cat ${FILE}`, 'ping -c 1 10.0.3.10'],
  },
  fix: {
    network: ['dhcp-wrong-gateway', 'the network to fix', 'names-itself'], hosts: ['pc-1', 'pc-2', 'server', 'r1', 'web'],
    chips: ['ip route', `cat ${FILE}`, 'pkill dnsmasq', 'dnsmasq', 'dhclient -r eth0', 'dhclient -v eth0', 'ping -c 1 10.7.3.10'],
    checks: ['pc-1-reaches-web', 'pc-2-reaches-web', 'server-hands-out-r1', 'pc-1-has-a-lease', 'pc-2-has-a-lease'],
    hintChecks: ['pc-1-uses-r1', 'pc-2-uses-r1', 'file-names-r1', 'server-runs'],
    notYet: 'Not fixed yet: a pc does not reach the web server, or the server still hands out the wrong gateway.',
    hint(ok, wrong) {
      if (!ok['server-runs']) return `<p>The DHCP server does not run now. On the server, start it. If it prints an error, it names the line of the file that it cannot read.</p>${block('dnsmasq')}`;
      if (ok['server-hands-out-r1']) {
        for (const pc of ['pc-1', 'pc-2']) {
          if (!ok[`${pc}-has-a-lease`]) return `<p>The server is right now. ${pc} has no address from it. Ask on ${pc}:</p>${block('dhclient -v eth0')}`;
          if (!ok[`${pc}-uses-r1`]) return `<p>The server is right now, but ${pc} still has what it was told before. On ${pc}, give the address back, and then ask again:</p>${block('dhclient -r eth0')}${block('dhclient -v eth0')}`;
        }
        return '<p>The server and both pcs name the right gateway now. Something else changed on the way: choose <strong>Reset network</strong>, and mend only the server\'s settings.</p>';
      }
      if (ok['file-names-r1']) return `<p>The file is right now, but the program still has the old settings. On the server, stop it, and start it again:</p>${block('pkill dnsmasq')}${block('dnsmasq')}`;
      const mended = ['pc-1', 'pc-2'].find(pc => ok[`${pc}-uses-r1`]);
      if (mended) return `<p>${mended} has the right gateway now, but only until it asks again. The server still hands out the wrong one, to every host that asks. Mend it there.</p>`;
      if (ok['pc-1-reaches-web'] && ok['pc-2-reaches-web']) return '<p>Both pcs get through now, but by a detour over the server. The server should name the router itself. Choose <strong>Reset network</strong>, and mend the server\'s file.</p>';
      return wrong < 3
        ? '<p>Both pcs have their settings from the same host. On that host, look at the line with <em>router</em> in its file. Which host in the picture has this address, and is it a router?</p>'
        : '<p>The server\'s file needs a line with <em>router</em> that gives the address of r1 on net1, 10.7.1.1. Mend it there, and start the program again.</p>';
    },
    answer: `<p>The server hands out its own address as the gateway, and it is no router. On the server:</p>${block(`sed -i s/10.7.1.2/10.7.1.1/ ${FILE}`)}${block('pkill dnsmasq')}${block('dnsmasq')}<p>Then, on each pc:</p>${block('dhclient -r eth0')}${block('dhclient -v eth0')}`,
    passed: 'The server names the right gateway, to these pcs and to every other host that asks.',
  },
});
