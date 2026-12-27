// The chapter 1 task, Set up two hosts: only a network to fix (lesson-form.mjs).
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountTask({
  id: 'first-network-task',
  name: 'The chapter 1 task',
  machine,
  fix: {
    network: ['first-task', 'the network to set up', 'not-set-up'], hosts: ['studio', 'office'],
    chips: ['ip addr', 'ip link', 'ping -c 1 192.168.7.20', 'ping -c 1 192.168.7.10'],
    checks: ['studio-has-address', 'office-has-address', 'studio-eth0-on', 'office-eth0-on', 'studio-reaches-office', 'office-reaches-studio'],
    hintChecks: ['studio-address-has-no-24', 'office-address-has-no-24', 'studio-has-the-office-address'],
    notYet: 'Not done yet: the two hosts do not both get a reply.',
    hint(ok) {
      if (ok['studio-has-the-office-address']) return '<p>The studio has <code>192.168.7.20</code>, which belongs to the office. Choose <strong>Reset network</strong>, and look at the chosen tab before you add each address.</p>';
      if (['studio', 'office'].some(host => !ok[`${host}-has-address`] && ok[`${host}-address-has-no-24`])) return '<p>An address was added without <code>/24</code>, so the host shows <code>/32</code> after it. Add it again with <code>/24</code>.</p>';
      if (!ok['studio-has-address'] || !ok['office-has-address']) return `<p>Run this on each host:</p>${block('ip addr')}<p>Under <code>eth0</code>, each needs an <code>inet</code> line with its address from the picture and <code>/24</code>. At least one is not there yet.</p>`;
      if (!ok['office-eth0-on'] && ok['studio-eth0-on']) return `<p>Both addresses are right. On the office, ping says <em>Network is unreachable</em>. Run this there, and read the words between <code>&lt;</code> and <code>&gt;</code>:</p>${block('ip link')}`;
      return '<p>Look at three things on each host, in this order: the address under <code>eth0</code>, the word <code>UP</code> between <code>&lt;</code> and <code>&gt;</code>, and then ping. <strong>Reset network</strong> brings back the start.</p>';
    },
    answer: `<p>On the studio:</p>${block('ip addr add 192.168.7.10/24 dev eth0')}<p>On the office:</p>${block('ip addr add 192.168.7.20/24 dev eth0\nip link set eth0 up')}`,
    passed: 'You set up two hosts from nothing: an address on each, a link that is up, and a reply each way.',
  },
});
