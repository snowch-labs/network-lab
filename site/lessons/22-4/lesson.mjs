// Lesson 22.4, How this course builds its labs. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'namespaces-4',
  name: 'Lesson 22.4',
  machine,
  right: 'B',
  example: {
    network: ['ns-script', 'the network of the example'], hosts: ['box'], host: 'box',
    command: 'ip link', wide: true,
    // The switch and the two ends on box, and no eth0.
    ran: /^(?![^]*\n\d+: eth0)[^]*\n\d+: br-net1: [^]*\n\d+: v-pc-a-0@[^]*\n\d+: v-pc-b-0@/,
    chips: ['cat -n /lab/up.sh', 'ip -n pc-a link', 'ip link', 'sh /lab/down.sh', 'sh /lab/up.sh', 'cat /lab/down.sh'],
  },
  fix: {
    network: ['ns-wrong-line', 'the network to fix', 'one-wrong-line'], hosts: ['box'],
    chips: ['cat -n /lab/up.sh', 'ip netns exec server ping -c 1 10.7.4.20', 'ip netns exec server ping -c 1 10.7.4.30', 'sh /lab/down.sh', 'sh /lab/up.sh'],
    checks: ['all-hosts-reply', 'file-is-right'],
    hintChecks: ['file-has-its-mistake'],
    notYet: 'Not fixed yet: a host does not reply, or would not when the file builds the network again.',
    hint(ok, wrong) {
      if (ok['file-has-its-mistake'] && ok['all-hosts-reply']) return '<p>All hosts reply now. But the file still has its mistake, so the next time it leaves till-2 off again. Mend the line in the file too.</p>';
      if (ok['file-has-its-mistake'] && wrong < 3) return '<p>Compare the lines of till-1 with those of till-2, one by one. Each line under <em>The host till-2</em> should name till-2.</p>';
      if (ok['file-has-its-mistake']) return '<p>Line 24 turns on <code>eth0</code> in till-1, for the second time. Nobody turns it on in till-2. Change till-1 to till-2 in this line, with the command in step 2.</p>';
      if (!ok['file-is-right']) return `<p>The file has changed, but what it builds does not work yet. Another line may have changed too. So ${RESET}, which brings the file back, and change only the wrong line.</p>`;
      return '<p>The file is right now. But the network that is up was built before, or has changed since. Run the two commands in step 3.</p>';
    },
    answer: `<p>Line 24 names till-1 and should name till-2. So nobody turns on <code>eth0</code> in till-2:</p>${block('sed -i 24s/till-1/till-2/ /lab/up.sh', 'sh /lab/down.sh', 'sh /lab/up.sh')}`,
    passed: 'The file is right, so till-2 is on the network each time it is built.',
  },
});
