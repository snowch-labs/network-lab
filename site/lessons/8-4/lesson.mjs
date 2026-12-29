// Lesson 8.4, Ask the server at the top. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

const FILE = '/etc/unbound/names.zone';

mountLesson({
  id: 'dhcp-dns-4',
  name: 'Lesson 8.4',
  machine,
  right: 'B',
  example: {
    network: ['dns-top-server', 'the network of the example'], hosts: ['pc', 'resolver', 'top', 'shop'], host: 'pc',
    command: 'dig @10.0.1.5 www.shop.test',
    ran: /\nshop\.test\.\s+3600\s+IN\s+NS\s+ns\.shop\.test\.\n[^]*\nns\.shop\.test\.\s+3600\s+IN\s+A\s+10\.0\.1\.20\n/,
    wide: true,
    chips: ['dig @10.0.1.20 www.shop.test', 'dig +trace www.shop.test', `cat ${FILE}`],
  },
  fix: {
    network: ['dns-wrong-delegation', 'the network to fix', 'top-names-old'], hosts: ['pc', 'resolver', 'top', 'shop', 'old'],
    chips: ['dig www.shop.test', 'dig @10.7.1.5 www.shop.test', `cat ${FILE}`, 'pkill unbound', 'unbound'],
    checks: ['pc-finds-www', 'top-sends-to-shop', 'shop-answers', 'resolver-answers'],
    hintChecks: ['top-answers', 'file-names-shop', 'file-names-old'],
    notYet: 'Not fixed yet: the pc does not find www.shop.test, or top still sends everybody to the wrong server.',
    hint(ok, wrong) {
      if (!ok['shop-answers'] || !ok['resolver-answers']) return '<p>The new server of the shop, or the resolver, does not answer any more, and both were right. Choose <strong>Reset network</strong>, and mend only the list on top.</p>';
      if (!ok['top-answers']) return `<p>The program on top does not run now. Start it there:</p>${block('unbound')}<p>If you see this hint again, the program cannot read its list, and it does not say so. Then choose <strong>Reset network</strong>, and change only the address.</p>`;
      if (ok['top-sends-to-shop']) return '<p>top names the right server now. The resolver keeps a failure for some seconds, so choose <strong>Check</strong> once more. If it still fails, something else changed on the way: choose <strong>Reset network</strong>, and mend only the list on top.</p>';
      if (ok['file-names-shop'] && !ok['file-names-old']) return `<p>The list on top is right now, but the program still has the old one. On top, stop it, and start it again:</p>${block('pkill unbound')}${block('unbound')}`;
      if (ok['pc-finds-www']) return '<p>The pc finds the name now, but top still sends everybody else to the old server. Choose <strong>Reset network</strong>, and mend the list on top.</p>';
      return wrong < 3
        ? `<p>On the pc, ask top, and read the additional section. Which host in the picture has this address, and does it still have the names?</p>${block('dig @10.7.1.5 www.shop.test')}`
        : '<p>In top\'s list, the line that begins with ns.shop.test has to end in the address of the new server, shop: 10.7.1.20. Change it, and start the program again.</p>';
    },
    answer: `<p>top gives the address of the old server. On top:</p>${block(`sed -i s/10.7.1.21/10.7.1.20/ ${FILE}`)}${block('pkill unbound')}${block('unbound')}`,
    passed: 'top sends the search to the server that has the shop\'s names.',
  },
});
