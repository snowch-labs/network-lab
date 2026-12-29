// Lesson 22.1, Inside a new namespace. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'namespaces-1',
  name: 'Lesson 22.1',
  machine,
  right: 'C',
  example: {
    network: ['ns-new', 'the network of the example'], hosts: ['box'], host: 'box',
    command: 'ip netns exec web ip addr', wide: true,
    ran: /^1: lo: <LOOPBACK> [^\n]* state DOWN [^\n]*\n[^\n]*\n$/,
    chips: ['ip netns', 'ip netns exec web ip addr', 'ip netns exec web ping -c 1 127.0.0.1', 'ping -c 1 127.0.0.1', 'ip netns add db', 'ip netns del db'],
  },
  fix: {
    network: ['ns-two-pages', 'the network to fix', 'shop-loopback-off'], hosts: ['box'],
    chips: ['ip netns', 'ip netns exec shop wget -qO - 127.0.0.1', 'ip netns exec library wget -qO - 127.0.0.1', 'ip netns exec shop ip link', 'ip netns exec library ip link'],
    checks: ['shop-gets-its-page', 'library-gets-its-page', 'box-reaches-itself', 'programs-are-there'],
    hintChecks: ['shop-loopback-on'],
    notYet: 'Not fixed yet: the page does not come in both namespaces, or something else has changed.',
    hint(ok, wrong) {
      if (!ok['programs-are-there']) return `<p>A namespace is gone, or a web server in one does not run any more. So ${RESET}, and change only an interface.</p>`;
      if (!ok['box-reaches-itself']) return `<p>box itself does not reach 127.0.0.1 any more, and at first it did. So ${RESET}, and change only the namespace that is wrong.</p>`;
      if (!ok['library-gets-its-page']) return `<p>The library does not get its page any more, and at first it did. So ${RESET}, and mend only the other namespace.</p>`;
      if (!ok['shop-loopback-on'] && wrong < 3) return '<p>Run <em>ip link</em> in shop and in library. Which word stands between <code>&lt;</code> and <code>&gt;</code> in one, and not in the other? An address alone does not turn an interface on.</p>';
      if (!ok['shop-loopback-on']) return `<p>The loopback of shop is off. In 1.3 you turned one on with this command:</p>${block('ip link set lo up')}<p>Like this it changes box. To run it in shop, put <em>ip netns exec shop</em> in front of it.</p>`;
      return `<p>The loopback of shop is on, but the page does not come. Something else in shop changed. So ${RESET}, and turn on only its loopback.</p>`;
    },
    answer: `<p>The loopback of shop is off:</p>${block('ip netns exec shop ip link set lo up')}`,
    passed: 'Both namespaces have their page, at the same address and the same port.',
  },
});
