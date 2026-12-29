// Lesson 8.1, A host without an address. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

mountLesson({
  id: 'dhcp-dns-1',
  name: 'Lesson 8.1',
  machine,
  right: 'B',
  example: {
    network: ['dhcp-first-address', 'the network of the example'], hosts: ['pc', 'printer', 'server'], host: 'pc',
    command: 'dhclient -v eth0',
    ran: /\nDHCPDISCOVER on eth0 to 255\.255\.255\.255 port 67 [^]*\nDHCPACK of 10\.0\.1\.1\d\d from 10\.0\.1\.2\n/,
    wide: true,
    // A pc that has an address, or remembers one, asks for that one only. So each run begins without any.
    also: {before: "on pc 'pkill dhclient; ip addr flush dev eth0; rm -f /var/lib/dhcp/dhclient.leases' >/dev/null 2>&1"},
    chips: ['ip addr show dev eth0', 'dhclient -r eth0', 'dhclient -v eth0'],
  },
  fix: {
    network: ['dhcp-no-offer', 'the network to fix', 'r2-silent'], hosts: ['pc-2', 'r2', 'r1', 'pc-1'],
    chips: ['dhclient -v eth0', 'pgrep -a dnsmasq', 'ip addr show dev eth0'],
    checks: ['pc-2-has-a-lease', 'pc-2-reaches-net1', 'r1-serves', 'pc-1-has-a-lease'],
    hintChecks: ['r2-serves', 'pc-2-has-an-address'],
    notYet: 'Not fixed yet: pc-2 has no address from DHCP, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['r1-serves'] || !ok['pc-1-has-a-lease']) return '<p>r1 and pc-1 were right, and one of them changed. Choose <strong>Reset network</strong>, and mend only what pc-2 needs.</p>';
      if (ok['pc-2-has-a-lease']) return '<p>pc-2 has its address from DHCP now. Something else changed on the way: choose <strong>Reset network</strong>, and mend only what pc-2 needs.</p>';
      if (ok['r2-serves'] && ok['pc-2-has-an-address']) return `<p>The DHCP server on r2 runs now. But the address on pc-2 is one that you typed. Ask for one there:</p>${block('dhclient -v eth0')}`;
      if (ok['pc-2-has-an-address']) return '<p>pc-2 has an address, but not from a DHCP server. An address that you type helps only this one host. Choose <strong>Reset network</strong>, and find out why nobody answers pc-2.</p>';
      if (ok['r2-serves']) return `<p>The DHCP server on r2 runs now, but pc-2 has no address yet. Ask again on pc-2:</p>${block('dhclient -v eth0')}`;
      return wrong < 3
        ? '<p>pc-2\'s question reaches every host on its own network, and no further. In the picture, which other host is on net2?</p>'
        : '<p>r2 is the DHCP server for net2, and the program does not run there. The command that starts it is its name.</p>';
    },
    answer: `<p>The question of pc-2 does not pass a router, so r1 cannot answer it. On r2, start the server:</p>${block('dnsmasq')}<p>Then, on pc-2:</p>${block('dhclient -v eth0')}`,
    passed: 'r2 answers again, and every host in this office gets its address by itself.',
  },
});
