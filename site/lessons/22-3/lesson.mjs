// Lesson 22.3, A switch of your own. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'namespaces-3',
  name: 'Lesson 22.3',
  machine,
  right: 'C',
  example: {
    network: ['ns-switch', 'the network of the example'], hosts: ['box'], host: 'box',
    command: 'ping -c 1 10.0.3.10',
    ran: /^ping: connect: Network is unreachable/,
    chips: ['ip addr add 10.0.3.1/24 dev sw', 'ping -c 1 10.0.3.10', 'ip link set sw down', 'bridge link', 'ip netns exec mail ping -c 1 10.0.3.10', 'ip link set sw up'],
  },
  fix: {
    network: ['ns-not-plugged-in', 'the network to fix', 'camera-not-plugged-in'], hosts: ['box'],
    chips: ['bridge link', 'ip link', 'ip netns exec laptop ping -c 1 10.7.3.20', 'ip netns exec laptop ping -c 1 10.7.3.30'],
    checks: ['laptop-reaches-printer', 'laptop-reaches-camera', 'hosts-are-as-before', 'switch-is-on', 'other-ports-on-home'],
    hintChecks: ['camera-port-on-home', 'camera-port-is-on'],
    notYet: 'Not fixed yet: the switch does not join all three.',
    hint(ok, wrong) {
      if (!ok['hosts-are-as-before']) return `<p>Something in a namespace changed, or a cable is gone. They were right. So ${RESET}, and change only something on box.</p>`;
      if (!ok['switch-is-on']) return `<p>The switch home is off now, or gone. At first it was on. So ${RESET}.</p>`;
      if (!ok['other-ports-on-home']) return `<p>The port of the laptop or of the printer is not in home any more, or is off. Both were right. So ${RESET}, and work only on the camera's end.</p>`;
      if (!ok['camera-port-on-home'] && wrong < 3) return '<p>The switch home needs three ports. Run <em>bridge link</em> and look for <em>master home</em>. Which end from the picture has no such line?</p>';
      if (!ok['camera-port-on-home']) return '<p>v-camera is not a port of home. The command is in the lesson, under <em>To plug a namespace in</em>. The switch has the name home.</p>';
      if (!ok['camera-port-is-on']) return '<p>v-camera is a port of home now. But it is off: <em>bridge link</em> says <em>state disabled</em>. Turn it on, as you did with an interface in 1.4.</p>';
      return `<p>v-camera is a port of home, and is on, but the camera or the printer does not reply. Something else changed. So ${RESET}, and work only on the camera's end.</p>`;
    },
    answer: `<p>The end v-camera is in no switch, and it is off. On box:</p>${block('ip link set v-camera master home', 'ip link set v-camera up')}`,
    passed: 'All three are on the switch.',
  },
});
