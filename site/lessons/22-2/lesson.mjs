// Lesson 22.2, A cable with two ends. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'namespaces-2',
  name: 'Lesson 22.2',
  machine,
  right: 'B',
  example: {
    network: ['ns-cable', 'the network of the example'], hosts: ['box'], host: 'box',
    command: 'ip link', wide: true,
    // red is on box, and blue is not.
    ran: /^(?![^]*\n\d+: blue@)[^]*\n\d+: red@if11: /,
    chips: ['ip netns exec web ip link', 'ip addr add 10.0.5.1/24 dev red', 'ip link set red up', 'ip netns exec web ip addr add 10.0.5.2/24 dev blue', 'ip netns exec web ip link set blue up', 'ping -c 1 10.0.5.2', 'ip link add green type veth peer name yellow', 'ip link'],
  },
  fix: {
    network: ['ns-wrong-end', 'the network to fix', 'end-in-guests'], hosts: ['box'],
    chips: ['ip netns exec shop ip link', 'ip netns exec store ip link', 'ip netns exec guests ip link', 'ip netns exec store ip addr', 'ip netns exec shop ping -c 1 10.7.2.20'],
    checks: ['shop-reaches-store', 'store-has-its-address', 'guests-has-no-cable', 'hosts-are-there', 'shop-has-its-address'],
    hintChecks: ['end-is-in-store', 'store-address-has-no-24', 'store-end-is-off'],
    notYet: 'Not fixed yet: the cable does not join shop and store as in the picture.',
    hint(ok, wrong) {
      if (!ok['hosts-are-there']) return `<p>One of the three namespaces is gone. So ${RESET}, and move only the end of the cable.</p>`;
      if (!ok['guests-has-no-cable'] && wrong < 3) return '<p>An end of a cable is in a namespace where it does not belong. Run <em>ip link</em> in shop, in store and in guests. Which one has an interface that the picture does not show there?</p>';
      if (!ok['guests-has-no-cable']) return '<p>guests has an end of a cable, and it belongs in store. The command in step 2 moves it. The first name in it is guests, because the end is there now.</p>';
      if (!ok['shop-has-its-address']) return `<p>The end in shop was right, and now it is off, or gone, or has lost its address. So ${RESET}, and move only the other end.</p>`;
      if (!ok['end-is-in-store']) return `<p>The end is not in guests any more, but it has not come to store. So ${RESET}, and move it once more. The last word of the command is store.</p>`;
      if (!ok['store-has-its-address'] && ok['store-address-has-no-24']) return '<p>store has the address, but without <code>/24</code>: there, <em>ip addr</em> shows <code>/32</code> after it. Give the address once more, with <code>/24</code> straight after it.</p>';
      if (!ok['store-has-its-address']) return '<p>The end is in store now. When it moved, it lost what it had. Give it the address 10.7.2.20/24, in store.</p>';
      if (ok['store-end-is-off']) return '<p>store has its address now, but the interface is off. An end that moves is off afterwards. Turn it on, in store.</p>';
      return `<p>Both ends have their address and are on, and still no reply comes. They may be ends of two different cables. So ${RESET}, and move only the end <em>to-shop</em>.</p>`;
    },
    answer: `<p>The end <em>to-shop</em> is in guests. Move it to store, give it its address, and turn it on:</p>${block('ip netns exec guests ip link set to-shop netns store', 'ip netns exec store ip addr add 10.7.2.20/24 dev to-shop', 'ip netns exec store ip link set to-shop up')}<p>If a command says that something is not there, choose <strong>Reset network</strong> first.</p>`,
    passed: 'The cable joins shop and store now.',
  },
});
