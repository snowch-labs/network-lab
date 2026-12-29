// Lesson 14.2, The second of six packets. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tcp-loss-2',
  name: 'Lesson 14.2',
  machine,
  right: 'A',
  example: {
    network: ['loss-one-of-six', 'the network of the example'], hosts: ['pc', 'station'], host: 'pc',
    command: 'tcpdump -n -r /srv/pc.pcap',
    ran: /seq 101:201, [^]*seq 501:601, [^]*seq 101:201, /,
    chips: ['tcpdump -n -r /srv/station.pcap', 'cat /srv/log.txt'],
  },
  fix: {
    network: ['loss-three-cables', 'the network to fix', 'bad-cable'], hosts: ['server'],
    chips: ['tcpdump -n -r /srv/prices.pcap host 10.7.1.20', 'cat /etc/prices/new-cable'],
    checks: ['bad-cable-is-new'],
    hintChecks: ['file-says-south', 'file-says-east', 'file-says-north'],
    notYet: 'Not fixed yet: the shop with the damaged cable still gets packets twice.',
    hint(ok, wrong) {
      if (ok['file-says-north']) return '<p>north has a new cable now, and did not need one: the server had sent it nothing twice. Compare the other two shops.</p>';
      if (ok['file-says-east']) return '<p>east has a new cable now. But only one packet to east had been sent again. Another shop had more of them.</p>';
      if (ok['file-says-south']) return '<p>The file is right, but the new recording is not there yet. Wait a few seconds, and choose <strong>Check</strong> again. If it stays so, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>The first line of the file has to be the name of a shop, and nothing else. In each recording, look for lines of the server with the same numbers after <em>seq</em>. Which shop has the most of them?</p>';
      return '<p>In the first recording, the server sent north nothing again, and east one packet. Read the recording of 10.7.1.40, and count there.</p>';
    },
    answer: '<p>To south the server sent three of its five prices again: <em>seq 1:12</em>, <em>seq 22:32</em> and <em>seq 32:43</em> stand there twice. On the server:</p><pre class="code-block code-form">echo south &gt; /etc/prices/new-cable</pre>',
    passed: 'The server sends each price only once to this shop.',
  },
});
