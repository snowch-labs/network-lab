// Lesson 26.1, An order from a program in C. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { mountFiles } from '../../file-field.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'sockets-c-1',
  name: 'Lesson 26.1',
  machine: {...machine, tools: programs('c-tools', 'the C compiler')},
  right: 'C',
  example: {
    network: ['c-first-sender', 'the network of the example'], hosts: ['pc', 'cafe'], host: 'pc',
    command: '/srv/order',
    ran: /^sendto gave back 5\n$/,
    chips: ['sed -i s/5001/5002/ /srv/order.c', 'tcc -o /srv/order /srv/order.c', '/srv/order', 'cat /srv/bar.txt'],
  },
  fix: {
    network: ['c-turned-port', 'the network to fix', 'without-htons'], hosts: ['station', 'sensor'],
    chips: ['tcpdump -n -c 2 udp', 'ss -lunp', 'cat /srv/log.txt', 'tcc -o /srv/report /srv/report.c'],
    checks: ['station-hears', 'log-listens'],
    hintChecks: ['file-compiles', 'program-is-from-the-file', 'file-turns-four-bytes', 'file-turns-the-port'],
    files: mountFiles,
    notYet: 'Not fixed yet: no report comes into the file on the station.',
    hint(ok, wrong) {
      if (!ok['log-listens']) return `<p>The program <em>log</em> does not listen at port 6001 any more, and at first it did. Choose <strong>Reset network</strong>, and change only the program of the sensor.</p>`;
      if (!ok['file-compiles']) return `<p>The compiler does not take the file. On the sensor, compile it and read what it says. After the name of the file stands the number of the line, and a missing <code>;</code> is often in the line before it:</p><pre class="code-block code-form">tcc -o /srv/report /srv/report.c</pre>`;
      if (!ok['program-is-from-the-file']) return `<p>The file has changed, but the program is still made from an older one. Save the file, and on the sensor compile it:</p><pre class="code-block code-form">tcc -o /srv/report /srv/report.c</pre>`;
      if (ok['file-turns-four-bytes']) return `<p><code>htonl</code> is for numbers of four bytes, such as an address. A port has two bytes, and for these the call ends with another letter.</p>`;
      if (ok['file-turns-the-port']) return `<p>The program turns the two bytes of the port now, but no report comes to port 6001. Compare the port and the address in the program with the picture.</p>`;
      if (wrong < 3) return `<p>Compare two ports: the one at which the reports come in tcpdump, and the one at which <em>log</em> listens. Then compare the line that sets the port with the same line of the program in the first step of this lesson.</p>`;
      return `<p>6001 is the bytes 23 and 113. When 113 goes first, the network reads 28951. The program has to put the bytes into the order of the network, and there is a call for that.</p>`;
    },
    answer: `<p>The reports come to port 28951, because the two bytes of 6001 are the wrong way round. In the program of the sensor, this line has to be:</p><div class="lesson-code"><div class="editor"><pre class="code-block">to.sin_port = htons(6001);</pre></div></div><p>Save it, and on the sensor compile it:</p><pre class="code-block code-form">tcc -o /srv/report /srv/report.c</pre>`,
    passed: 'The two bytes of the port are in the order of the network, and the station hears its sensor.',
  },
});
