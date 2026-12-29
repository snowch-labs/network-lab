// Lesson 12.4, Two tills on one line. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'ports-udp-4',
  name: 'Lesson 12.4',
  machine,
  right: 'C',
  example: {
    network: ['ports-two-tills', 'the network of the example'], hosts: ['server', 'till-1', 'till-2'], host: 'server',
    command: 'tcpdump -n -c 2 host 10.0.1.10 and port 5001',
    // The sale and its answer, in either order: tcpdump can begin between the two.
    ran: /(?=[^]* 10\.0\.1\.10\.\d+ > 10\.0\.1\.80\.5001: )[^]* 10\.0\.1\.80\.5001 > 10\.0\.1\.10\.\d+: /,
    chips: ['tcpdump -n -c 3 dst port 5001', 'tcpdump -n -c 4 not port 5001', 'tcpdump -n -c 2 src host 10.0.1.20 and udp'],
  },
  fix: {
    network: ['ports-lost-till', 'the network to fix', 'odd-port'], hosts: ['server'],
    chips: ['tcpdump -n -q -c 20', 'cat /srv/sales.txt', 'cat /etc/sales/second-port', 'ss -lunp'],
    checks: ['lilies-arrive', 'roses-arrive', 'sales-waits-at-6001', 'server-has-names-and-prices'],
    hintChecks: ['file-has-a-port', 'file-has-the-tills-port'],
    notYet: 'Not fixed yet: the sales of till-3 do not arrive, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['sales-waits-at-6001'] || !ok['roses-arrive'] || !ok['server-has-names-and-prices']) return `<p>Something that worked on the server does not work any more. So ${RESET}, and change only the file for the second port.</p>`;
      if (!ok['file-has-a-port']) return wrong < 3
        ? '<p>till-3 has the address 10.7.1.30, and its sales are UDP. Which filter shows only packets that come from this address, and only UDP? The words are in the table of this lesson.</p>'
        : `<p>This filter leaves out all other UDP on the line:</p>${block('tcpdump -n -q -c 3 udp and not port 6001 and not port 53')}<p>The port that you need stands after the address of the server, 10.7.1.80. Write it into the file.</p>`;
      if (!ok['file-has-the-tills-port']) return '<p>The file has a port, but till-3 does not send to it. Look at one of its lines again. The number after 10.7.1.30 is the till\'s own port, and it is new each time. You need the one after 10.7.1.80.</p>';
      return `<p>The port in the file is right, but no sale of till-3 has come yet. Wait a few seconds, and choose <strong>Check</strong> again. If it stays so, ${RESET}.</p>`;
    },
    answer: `<p>This filter shows only the packets of till-3 that are UDP:</p>${block('tcpdump -n -q -c 3 src host 10.7.1.30 and udp')}<p>They go to port 6014. Let <em>sales</em> listen there too:</p>${block('echo 6014 &gt; /etc/sales/second-port')}`,
    passed: 'The sales of all three shops arrive. Somebody can mend the settings of till-3 later.',
  },
});
