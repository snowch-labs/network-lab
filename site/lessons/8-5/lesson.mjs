// Lesson 8.5, A name gets a new address. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

const RESET = 'Choose <strong>Reset network</strong>, and clear only the resolver that has the old answer.';

mountLesson({
  id: 'dhcp-dns-5',
  name: 'Lesson 8.5',
  machine,
  right: 'B',
  example: {
    // The fault is what happened before the lesson: the pc asked, and then the name got its new address.
    network: ['dns-moved', 'the network of the example', 'moved'], hosts: ['pc', 'resolver', 'shop', 'old', 'new'], host: 'pc',
    command: 'dig www.shop.test',
    ran: /\nwww\.shop\.test\.\s+\d+\s+IN\s+A\s+10\.0\.1\.80\n[^]*\n;; SERVER: 10\.0\.1\.53#53/,
    wide: true,
    chips: ['dig www.shop.test', 'dig @10.0.1.20 www.shop.test', 'pkill unbound', 'unbound'],
  },
  fix: {
    network: ['dns-old-answer', 'the network to fix', 'dns-2-has-the-old-one'], hosts: ['pc-2', 'pc-1', 'dns-1', 'dns-2', 'shop', 'web'],
    chips: ['dig www.shop.test', 'ping -c 1 www.shop.test', 'pkill dnsmasq', 'dnsmasq'],
    checks: ['pc-2-pings-www', 'dns-2-has-the-new-address', 'pc-1-pings-www', 'dns-1-answers', 'shop-answers'],
    hintChecks: ['dns-2-runs', 'pc-2-asks-dns-2'],
    notYet: 'Not fixed yet: the old answer is still kept somewhere, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['shop-answers']) return `<p>The shop's own server does not give the new address any more, and it was right. ${RESET}</p>`;
      if (!ok['dns-1-answers'] || !ok['pc-1-pings-www']) return `<p>pc-1 and its resolver, dns-1, were right, and one of them changed. ${RESET}</p>`;
      if (!ok['dns-2-runs']) return `<p>The program on dns-2 does not run now, so nobody gets an answer from it. Start it there:</p>${block('dnsmasq')}`;
      if (ok['dns-2-has-the-new-address']) return ok['pc-2-asks-dns-2']
        ? `<p>dns-2 has the new address now. Something else changed on the way. ${RESET}</p>`
        : '<p>dns-2 has the new address now, but pc-2 asks another host. Choose <strong>Reset network</strong>, and leave the file on pc-2 as it is.</p>';
      if (ok['pc-2-pings-www']) return '<p>pc-2 gets through now, but dns-2 still gives the old address to every other host. Clear it there.</p>';
      if (!ok['pc-2-asks-dns-2']) return '<p>pc-2 asks another host for names now, and gets no useful answer there. Choose <strong>Reset network</strong>, and leave the file on pc-2 as it is.</p>';
      return wrong < 3
        ? `<p>On pc-2, ask again, and read the line <em>SERVER</em>. In the picture, which host has this address?</p>${block('dig www.shop.test')}`
        : '<p>pc-2 asks 10.7.1.54, and that is dns-2. It keeps the old answer for a day, or until the program starts again.</p>';
    },
    answer: `<p>pc-2 asks dns-2, and dns-2 still has the old answer. On dns-2:</p>${block('pkill dnsmasq')}${block('dnsmasq')}`,
    passed: 'dns-2 forgot the old address, and asked the shop\'s server again.',
  },
});
