// Lesson 12.1, Two programs on one host. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'ports-udp-1',
  name: 'Lesson 12.1',
  machine,
  right: 'B',
  example: {
    network: ['ports-two-programs', 'the network of the example'], hosts: ['pc', 'cafe'], host: 'pc',
    command: 'echo soup for the kitchen | nc -u -w 1 10.0.1.80 5002',
    ran: /^Bar: I have it\.\n/,
    chips: ['cat /srv/bar.txt', 'echo soup | nc -u -w 1 10.0.1.80 5001', 'wget -qO - 10.0.1.80:5002'],
  },
  fix: {
    network: ['ports-wrong-program', 'the network to fix', 'wrong-port'], hosts: ['server', 'thermometer', 'door'],
    chips: ['tcpdump -n -c 4 udp', 'cat /srv/climate.txt', 'cat /srv/doors.txt', 'cat /etc/sensor/thermometer.conf'],
    checks: ['climate-gets-temperatures', 'doors-gets-the-door', 'both-programs-wait'],
    hintChecks: ['thermometer-sends-to-6002', 'thermometer-sends-to-6001'],
    notYet: 'Not fixed yet: a message does not get to the program that it is meant for.',
    hint(ok, wrong) {
      if (!ok['both-programs-wait']) return `<p>One of the two programs does not wait at its port on the server any more. So ${RESET}, and change only the file of the thermometer.</p>`;
      if (!ok['doors-gets-the-door']) return `<p>The messages of the door do not come to the program <em>doors</em> any more, and at first they did. So ${RESET}, and change only the file of the thermometer.</p>`;
      if (ok['thermometer-sends-to-6002']) return wrong < 3
        ? '<p>tcpdump on the server shows two senders, and both send to the same port. Which program waits there? The picture has the ports.</p>'
        : '<p>The thermometer, 10.7.1.20, sends to port 6002, where <em>doors</em> waits. Its file has to name the port of <em>climate</em>.</p>';
      if (!ok['thermometer-sends-to-6001']) return `<p>The file of the thermometer names neither of the two ports now. It needs one line, with <em>port=</em> and the number of the port where <em>climate</em> waits. If the file is lost, ${RESET}.</p>`;
      return `<p>The file is right, but no new temperature has come yet. Wait a few seconds, and choose <strong>Check</strong> again. If it stays so, ${RESET}, and change only the port.</p>`;
    },
    answer: `<p>The thermometer sent its messages to the port of the program <em>doors</em>. On the thermometer:</p>${block('sed -i s/6002/6001/ /etc/sensor/thermometer.conf')}`,
    passed: 'Each program gets the messages that are meant for it.',
  },
});
