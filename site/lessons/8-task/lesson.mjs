// The chapter 8 task, Bring up a small network: a server whose file has gaps, and two pcs without an address. Then an
// option to find in the manual (lesson-form.mjs). The task is done when both parts are.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const FILE = '/etc/dnsmasq.d/office.conf', fill = (gap, address) => block(`sed -i s/${gap}/${address}/ ${FILE}`);
const only = word => ` To change only this line, begin OLD and NEW with the word before the address, and its comma: <strong>${word},</strong></p>`;

mountTask({
  id: 'dhcp-dns-task',
  name: 'The chapter 8 task',
  machine,
  fix: {
    network: ['dhcp-dns-task', 'the network to set up', 'not-set-up'], hosts: ['server', 'pc-1', 'pc-2', 'r1', 'web'],
    chips: [`cat ${FILE}`, 'dnsmasq', 'pkill dnsmasq', 'dhclient -v eth0', 'dhclient -r eth0', 'ping -c 1 www.shop.test', 'man dig'],
    checks: ['pc-1-has-a-lease', 'pc-2-has-a-lease', 'pc-1-pings-www', 'pc-2-pings-www', 'server-knows-www', 'file-has-the-range'],
    hintChecks: ['pc-1-uses-r1', 'pc-2-uses-r1', 'pc-1-asks-the-server', 'pc-2-asks-the-server', 'file-has-no-gaps', 'file-names-r1', 'file-names-the-server', 'server-runs', 'web-replies'],
    notYet: 'Not done yet: a pc has no address from the server, or it does not reach www.shop.test.',
    hint(ok) {
      if (!ok['web-replies']) return '<p>The server gets no reply from web any more, and at first it did. Choose <strong>Reset network</strong>, and change only the server\'s file and the pcs.</p>';
      if (!ok['file-has-no-gaps']) return `<p>There is still a gap in the server's file. Look for the words in capitals. To fill one, put its word in place of OLD, and an address in place of NEW.</p>${block(`cat ${FILE}`)}`;
      if (!ok['file-has-the-range']) return '<p>The range in the first line is not from 10.7.1.100 to 10.7.1.199. The order is: the first address, a comma, the last address.</p>';
      if (!ok['file-names-r1']) return `<p>The line with <em>router</em> does not have the address of the router. A gateway is the host that joins net1 to the other network, and it has an address on net1.${only('router')}`;
      if (!ok['file-names-the-server']) return `<p>The line with <em>dns-server</em> does not have the right address. Which host in this office answers questions about names?${only('server')}`;
      if (!ok['server-runs']) return `<p>The program does not run on the server. Start it there. If it prints an error, it names the line of the file that it cannot read.</p>${block('dnsmasq')}`;
      if (!ok['server-knows-www']) return `<p>The server does not give the address of web for www.shop.test. If the line <em>host-record</em> in the file is right, the program still has the old one. Stop it, and start it again:</p>${block('pkill dnsmasq')}${block('dnsmasq')}`;
      for (const pc of ['pc-1', 'pc-2']) {
        if (!ok[`${pc}-has-a-lease`]) return `<p>${pc} has no address from 10.7.1.100 to 10.7.1.199 yet. If you changed the file while the program was running, stop the program and start it again. Then ask on ${pc}:</p>${block('dhclient -v eth0')}`;
        if (!ok[`${pc}-uses-r1`] || !ok[`${pc}-asks-the-server`]) return `<p>The file is right, but ${pc} still has what it was told before. On the server, stop the program and start it again. Then give the address back on ${pc}, and ask again:</p>${block('dhclient -r eth0')}${block('dhclient -v eth0')}`;
      }
      return '<p>Everything in the file is right. Something else changed on the way: choose <strong>Reset network</strong>, and do the same steps once more.</p>';
    },
    answer: `<p>On the server, fill the gaps and start the program:</p>${fill('FIRST', '10.7.1.100')}${fill('LAST', '10.7.1.199')}${fill('GATEWAY', '10.7.1.1')}${fill('RESOLVER', '10.7.1.2')}${fill('WEB', '10.7.3.10')}${block('dnsmasq')}<p>Then, on each pc:</p>${block('dhclient -v eth0')}`,
    word: 'Right.',
    passed: 'Every host that joins this office now gets an address, the gateway, and a server for names.',
  },
  question: {
    // The option alone, or in a whole command, with other words before it and one address at most behind it. Phones make other dashes.
    accept: /^["'`(\u2018\u2019\u201c\u201d]*(?:option )?(?:dig (?:[@+]?[\w.]+ )*)?[-\u2010-\u2015\u2212]x ?(?:addr|address|[\d.]+)?["'`)\u2018\u2019\u201c\u201d]*\.?["'`)\u2018\u2019\u201c\u201d]*$/,
    replies: [
      [/(?:^|\s)[-\u2010-\u2015\u2212]x(?![\w-])/, '<p><strong>Almost.</strong> The right option is in there. Type it alone.</p>'],
      [/^["'`\u2018\u2019\u201c\u201d]?(?:dig )?(?:--|[-\u2010-\u2015\u2212] |dash |minus )?x["'`\u2018\u2019\u201c\u201d]?$/, '<p><strong>Almost.</strong> The manual writes it with one dash in front, and no space.</p>'],
      [/\+trace\b/, '<p><strong>Not this one.</strong> It shows the way from the top to a name. Look for the option that takes an address.</p>'],
      [/^(?:dig )?(?:-t(?: ptr)?|-q|ptr)\b/, '<p><strong>Close,</strong> but there is a shorter way. Look for the option that takes an address, and does the rest by itself.</p>'],
      [/^(?:dig )?-[bp46]\b/, '<p><strong>Not this one.</strong> It is about how dig sends its question. Look for the option that takes an address to ask about.</p>'],
      [/^(?:dig )?@/, '<p><strong>Not this one.</strong> It names the server that dig asks. Look for the option that takes the address you want a name for.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the manual, look for the words <em>reverse lookups</em>.</p>',
    answer: '<p>The option is <code>-x</code>.</p>',
    right: '<p><strong>Right: -x.</strong> When part 1 is done, run this on pc-1:</p><pre class="code-block code-form">dig -x 10.7.3.10</pre><p>The answer is the name. The address stands in the question backwards, with <em>in-addr.arpa</em> behind it, because names are read from the end. <em>PTR</em> is the kind of record that has a name in it.</p>',
  },
});
