// Lesson 15.3, A near server and a far one. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tcp-throughput-3',
  name: 'Lesson 15.3',
  machine,
  right: 'B',
  example: {
    network: ['delay-two-servers', 'the network of the example'], hosts: ['pc'], host: 'pc',
    command: 'iperf3 -c 10.0.3.80 -t 4',
    ran: /\s(?:1\.\d+ Mbits|2\.0\d? Mbits|\d{3} Kbits)\/sec +receiver/, wide: true,
    chips: ['iperf3 -c 10.0.3.80 -t 4', 'iperf3 -c 10.0.2.80 -t 4', 'ping -c 3 10.0.3.80', 'iperf3 -c 10.0.3.80 -t 4 -w 100K'],
  },
  fix: {
    network: ['delay-small-window', 'the network to fix', 'small-window'], hosts: ['shop', 'store'],
    chips: ['cat /srv/speed.txt', 'ss -ti', 'ping -c 4 10.7.2.80', 'cat /etc/keep/keep.conf'],
    checks: ['window-is-large-enough', 'copy-arrives'],
    hintChecks: ['file-has-a-number', 'file-is-large-enough', 'file-is-as-at-first'],
    notYet: 'Not fixed yet: the copy is still too slow, or it does not arrive.',
    hint(ok, wrong) {
      if (!ok['file-has-a-number']) return '<p>The program <em>keep</em> cannot use its file. It needs one line with <em>window=</em> and a number of at least 3000, without spaces or points. If the file is lost, choose <strong>Reset network</strong>.</p>';
      if (ok['file-is-as-at-first'] && wrong < 3) return '<p>In the line of <em>ss -ti</em>, <em>rwnd_limited</em> has nearly the whole time. So the shop waits for room at the store. How large must the window be, so that 5 Mbit/s go over in round trips of this length?</p>';
      if (!ok['file-is-large-enough'] && wrong < 3) return '<p>This window is still too small for 5 Mbit/s. Window = speed × round-trip time. Take the time in seconds: 150 ms are 0.15. And divide by 8, because the window is in bytes.</p>';
      if (!ok['file-is-large-enough']) return '<p>5 000 000 bits per second × 0.15 seconds are 750 000 bits. Divided by 8 that makes 93 750 bytes. Write this number or a larger one into the file.</p>';
      if (!ok['window-is-large-enough']) return '<p>The number in the file is large enough, but the connection still has the old window. Stop the program with <em>pkill keep</em>. It starts again by itself.</p>';
      return '<p>The window is right, but the copy is not running yet. Wait a few seconds, and choose <strong>Check</strong> again. If it stays so, choose <strong>Reset network</strong>.</p>';
    },
    answer: '<p>A round trip takes 0.15 seconds. 5 000 000 × 0.15 ÷ 8 = 93 750 bytes. With 150 000 there is some room to spare. If you have changed the file already, choose <strong>Reset network</strong> first. On the store:</p><pre class="code-block code-form">sed -i s/20000/150000/ /etc/keep/keep.conf\npkill keep</pre>',
    passed: 'The copy runs several times as fast, over the same line. On the shop, look at the speed again. With 93750 it is a bit less than 5, because a round trip takes a little more than 150 ms. On a slow phone it can be lower.',
  },
});
