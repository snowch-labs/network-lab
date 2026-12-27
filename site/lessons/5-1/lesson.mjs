// Lesson 5.1, A router joins two networks. The steps and the routers are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountLesson({
  id: 'routers-1',
  name: 'Lesson 5.1',
  machine,
  right: 'B',
  example: {
    network: ['two-lans', 'the network of the example'], hosts: ['router', 'pc-a', 'pc-b'], host: 'router', command: 'ip addr', wide: true,
    ran: /inet 10\.0\.1\.1\/24[^]*inet 10\.0\.2\.1\/24/,
    chips: ['ip addr', 'ip route', 'man ip-route'],
  },
  fix: {
    network: ['three-lans', 'the network to fix', 'router-no-net3-address'], hosts: ['pc-3', 'router', 'pc-1', 'pc-2'],
    chips: ['ping -c 1 10.1.1.10', 'ip addr'],
    checks: ['pc-3-reaches-pc-1', 'net3-address-has-prefix', 'router-keeps-net1-net2'],
    hintChecks: ['router-has-net3-address', 'net3-address-on-eth2'],
    notYet: 'Not fixed yet: pc-3 still cannot reach pc-1, or the router\'s addresses are not as in the picture.',
    hint(ok) {
      if (!ok['router-keeps-net1-net2']) return '<p>The router\'s addresses on net1 and net2 were right, and one of them has changed. Choose <strong>Reset network</strong>, and only add the missing address.</p>';
      if (ok['net3-address-has-prefix'] && !ok['pc-3-reaches-pc-1']) return '<p>The router has all three addresses now. Something else changed on the way: choose <strong>Reset network</strong>, and only add the missing address.</p>';
      if (ok['net3-address-on-eth2'] && !ok['net3-address-has-prefix']) return `<p>The address is on the right interface, but without <code>/24</code>. On the router, this shows <code>10.1.3.1</code> with another number after it:</p>${block('ip addr')}<p>Run your command again, with <code>/24</code> straight after the address.</p>`;
      if (ok['router-has-net3-address'] && !ok['net3-address-on-eth2']) return '<p>The router has <code>10.1.3.1</code> now, but not on the interface that leads to net3. Choose <strong>Reset network</strong>, and find that interface in the picture.</p>';
      return `<p>On the router, run this and compare the <code>inet</code> line of each interface with the picture. At one interface they do not match.</p>${block('ip addr')}`;
    },
    answer: `<p>On the router, <code>eth2</code> has no <code>inet</code> line. It leads to net3, where the router should have <code>10.1.3.1</code>:</p>${block('ip addr add 10.1.3.1/24 dev eth2')}`,
    passed: 'The router has an address on net3 again, so pc-3 can send to it, and the router can send to pc-3.',
  },
});

// The picture leaves out the router's addresses until a run has shown them.
const verdict = document.querySelector('[data-verdict]');
const reveal = () => {
  for (const text of document.querySelectorAll('[data-net=example] [data-after]')) {
    if (!text.dataset.before) text.dataset.before = text.textContent;
    text.textContent = verdict.hidden ? text.dataset.before : text.dataset.after;
  }
  const picture = document.querySelector('[data-net=example] [data-after-label]');
  picture.dataset.beforeLabel ??= picture.getAttribute('aria-label');
  picture.setAttribute('aria-label', verdict.hidden ? picture.dataset.beforeLabel : picture.dataset.afterLabel);
};
new MutationObserver(reveal).observe(verdict, {attributes: true, attributeFilter: ['hidden']});
reveal();
