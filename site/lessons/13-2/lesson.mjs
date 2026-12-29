// Lesson 13.2, Two orders, one connection. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tcp-connections-2',
  name: 'Lesson 13.2',
  machine,
  right: 'B',
  example: {
    network: ['tcp-two-orders', 'the network of the example'], hosts: ['cafe'], host: 'cafe',
    command: 'tcpdump -n -c 7 -r /srv/kitchen.pcap',
    ran: /seq 1:22, [^]*seq 22:26, /,
    chips: ['tcpdump -n -r /srv/bar.pcap', 'cat /srv/kitchen.txt'],
  },
  fix: {
    network: ['tcp-missing-bytes', 'the network to fix', 'last-message-lost'], hosts: ['buoy', 'station'],
    chips: ['tcpdump -n -r /srv/buoy.pcap', 'cat /etc/buoy/from', 'cat /srv/weather.txt'],
    checks: ['report-is-whole'],
    hintChecks: ['file-has-a-number', 'is-the-last-one-there', 'starts-too-early', 'starts-too-late'],
    notYet: 'Not fixed yet: the station does not have every byte once.',
    hint(ok, wrong) {
      if (!ok['file-has-a-number'] && wrong < 3) return `<p>The file does not begin with a number. In the recording, look at the last packet that comes from the station. What does the number after <em>ack</em> say?</p>`;
      if (!ok['file-has-a-number']) return `<p>The station has said <em>ack 38</em>. So it has the bytes 1 to 37, and expects byte 38. The lost packet has <em>seq 38:126</em>. Write the first of these numbers into the file.</p>`;
      if (ok['is-the-last-one-there']) return `<p>Nearly. The station has byte 37 already, and now it has it twice. The number after <em>ack</em> is the next byte, and not the last one that has arrived.</p>`;
      if (ok['starts-too-early']) return `<p>The station has some bytes twice now, because the buoy began too early. Which byte did the station expect after the second message?</p>`;
      if (ok['starts-too-late']) return `<p>Some bytes are still missing, because the buoy began too late. Which byte did the station expect after the second message?</p>`;
      return `<p>The number is right, but the report is not whole yet. Wait a few seconds, and choose <strong>Check</strong> again. If it stays so, choose <strong>Reset network</strong>.</p>`;
    },
    answer: `<p>The last packet of the station has <em>ack 38</em>: it expects byte 38. On the buoy:</p><pre class="code-block code-form">echo 38 &gt; /etc/buoy/from</pre>`,
    passed: 'The station has every byte of the report once.',
  },
});
