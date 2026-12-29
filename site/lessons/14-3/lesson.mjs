// Lesson 14.3, A message without an answer. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tcp-loss-3',
  name: 'Lesson 14.3',
  machine,
  right: 'C',
  example: {
    network: ['loss-cable-out', 'the network of the example'], hosts: ['pc', 'station'], host: 'pc',
    command: 'tcpdump -n -ttttt -c 8 -r /srv/pc.pcap',
    ran: /(?:seq 1:7, [^]*){5}/,
    chips: ['tcpdump -n -ttttt -r /srv/pc.pcap', 'ss -tno'],
  },
  fix: {
    network: ['loss-radio-hour', 'the network to fix', 'radio-off'], hosts: ['hut'],
    chips: ['tcpdump -n -ttttt -r /srv/hut.pcap', 'cat /etc/hut/radio-on', 'tcpdump -n -ttttt -r /srv/last.pcap'],
    checks: ['message-arrives'],
    hintChecks: ['file-has-a-number', 'too-early', 'too-late'],
    notYet: 'Not fixed yet: the message has not come to the valley.',
    hint(ok, wrong) {
      if (!ok['file-has-a-number']) return '<p>The file needs a whole number from 4 to 20. In the recording, look at the lines with <em>[P.]</em>, and at the waits between them. How long is the next one?</p>';
      if (ok['too-early']) return '<p>The radio was off again before the next try came, or it could not go on so early. The last try in the recording was at about 3.1, and the last wait was about 1.7 seconds. The next wait is longer.</p>';
      if (ok['too-late'] && wrong < 3) return '<p>The next try came before the radio was on. Add the next wait to the time of the last try, and leave out what stands behind the point.</p>';
      if (ok['too-late']) return '<p>The last wait was about 1.7 seconds, so the next one is about 3.4. The last try was at about 3.1. The two together are 6.5.</p>';
      return '<p>The number is right, but the message has not come yet. Wait a quarter of a minute, and choose <strong>Check</strong> again. If it stays so, choose <strong>Reset network</strong>, and write the same number once more.</p>';
    },
    answer: '<p>The last try was at about 3.1 seconds, after a wait of 1.7. The next wait is twice as long, so the next try comes at about 6.5 seconds. On the hut:</p><pre class="code-block code-form">echo 6 &gt; /etc/hut/radio-on</pre>',
    passed: 'The message came while the radio was on.',
  },
});
