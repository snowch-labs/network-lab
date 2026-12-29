// Lesson 8.3, Who knows the address of a name? The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

const RESET = '<strong>Reset network</strong>', FILE = '<code>/etc/resolv.conf</code>';

mountLesson({
  id: 'dhcp-dns-3',
  name: 'Lesson 8.3',
  machine,
  right: 'C',
  example: {
    network: ['dns-who-answers', 'the network of the example'], hosts: ['pc', 'server', 'r1', 'web'], host: 'pc',
    command: 'dig www.shop.test',
    ran: /\nwww\.shop\.test\.\s+300\s+IN\s+A\s+10\.0\.3\.10\n[^]*\n;; SERVER: 10\.0\.1\.2#53\(10\.0\.1\.2\) \(UDP\)\n/,
    wide: true,
    chips: ['ping -c 1 www.shop.test', 'dig nosuch.shop.test', 'cat /etc/resolv.conf', 'cat /etc/dnsmasq.d/office.conf'],
  },
  fix: {
    network: ['dns-no-resolver', 'the network to fix', 'pc-1-asks-r1'], hosts: ['pc-1', 'pc-2', 'dns', 'r1', 'web'],
    chips: ['ping -c 1 www.shop.test', 'ping -c 1 10.7.3.10', 'cat /etc/resolv.conf', 'dig www.shop.test'],
    checks: ['pc-1-pings-www', 'pc-1-asks-and-learns', 'pc-2-pings-www', 'dns-answers'],
    hintChecks: ['pc-1-reaches-web', 'pc-1-still-asks-r1', 'pc-1-names-a-server'],
    notYet: 'Not fixed yet: pc-1 does not find www.shop.test by its name, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['dns-answers']) return `<p>The server for names, dns, does not answer any more, and it was right. Choose ${RESET}, and mend only the file on pc-1.</p>`;
      if (!ok['pc-2-pings-www']) return `<p>pc-2 was right, and now it does not get through. Choose ${RESET}, and mend only the file on pc-1.</p>`;
      if (!ok['pc-1-reaches-web']) return `<p>pc-1 does not reach the web server's address any more, and at first it did. Choose ${RESET}, and mend only ${FILE}.</p>`;
      if (ok['pc-1-asks-and-learns']) return `<p>dig gets the right address now, but ping does not. A line in <code>/etc/hosts</code> on pc-1 can do that. Choose ${RESET}, and mend only ${FILE}.</p>`;
      if (ok['pc-1-pings-www']) return `<p>ping finds the web server now, but dig gets no answer. pc-1 has the name from a list of its own. It should ask the server for names: look at ${FILE}.</p>`;
      if (!ok['pc-1-names-a-server']) return '<p>The file on pc-1 has no line that Linux understands. It needs the word <em>nameserver</em>, a space, and an address. pc-2 has such a line.</p>';
      if (!ok['pc-1-still-asks-r1']) return '<p>The file names another host now, but that one does not answer. Which address does pc-2 have in its file?</p>';
      return wrong < 3
        ? '<p>Compare the two files. Whose address does pc-1 have after <em>nameserver</em>, and what does that host do in this network?</p>'
        : '<p>pc-1 asks 10.7.1.1. That is r1, a router, and it answers no questions about names. pc-2 asks 10.7.1.53.</p>';
    },
    answer: `<p>pc-1 asks the router for names, and the router knows none. On pc-1:</p>${block('echo nameserver 10.7.1.53 > /etc/resolv.conf')}`,
    passed: 'pc-1 asks the host that knows the names.',
  },
});
