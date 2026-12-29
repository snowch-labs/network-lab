// Lesson 13.1, An order over TCP. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tcp-connections-1',
  name: 'Lesson 13.1',
  machine,
  right: 'C',
  example: {
    network: ['tcp-first-order', 'the network of the example'], hosts: ['cafe', 'pc'], host: 'cafe',
    command: 'tcpdump -n -c 4 tcp',
    ran: /Flags \[S\],[^\n]*\n[^\n]*Flags \[S\.\],[^\n]*\n[^\n]*Flags \[\.\],[^\n]*\n[^\n]*Flags \[P\.\], [^\n]*length 5\n/,
    chips: ['tcpdump -n -c 8 tcp', 'echo soup | nc -v -N 10.0.1.80 5001', 'echo soup | nc -v -N 10.0.1.80 5002'],
  },
  fix: {
    network: ['tcp-nobody-listens', 'the network to fix', 'moved-port'], hosts: ['server'],
    chips: ['tcpdump -n -c 24 tcp', 'ss -ltnp', 'cat /etc/stock/stock.conf', 'pkill stock'],
    checks: ['stock-listens', 'both-sales-arrive', 'prices-answers'],
    hintChecks: ['file-has-another-port', 'file-has-the-port-of-prices', 'file-has-the-tills-port'],
    notYet: 'Not fixed yet: the sales do not come to stock, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['prices-answers']) return `<p>The program <em>prices</em> does not answer any more, and at first it did. Choose <strong>Reset network</strong>, and change only the file of <em>stock</em>.</p>`;
      if (!ok['stock-listens'] && ok['file-has-the-port-of-prices']) return `<p>The program <em>stock</em> cannot start: port 6001 belongs to <em>prices</em>. Two programs cannot listen at one port.</p>`;
      if (!ok['stock-listens']) return `<p>The program <em>stock</em> does not start any more. Its file needs one line with <em>port=</em> and a number. If the file is lost, choose <strong>Reset network</strong>.</p>`;
      if (ok['file-has-another-port']) return `<p>The file has a new port, but the program still has the old one. Stop it, and it starts again by itself:</p><pre class="code-block code-form">pkill stock</pre>`;
      if (ok['file-has-the-tills-port']) return `<p>The program listens at the right port, but no sale of both tills has come yet. Wait a few seconds, and choose <strong>Check</strong> again. If it stays so, choose <strong>Reset network</strong>.</p>`;
      if (wrong < 3) return `<p>In tcpdump, look for a packet with <em>[S]</em> that is not answered with <em>[S.]</em>. What comes back, and from which port of the server?</p>`;
      return `<p>The server answers the packets to port 6002 with <em>[R.]</em>: nobody listens there. The tills use this port for <em>stock</em>, and <em>stock</em> listens at another one.</p>`;
    },
    answer: `<p>The tills try port 6002, and get a reset. On the server, <em>ss -ltnp</em> shows that <em>stock</em> listens at port 6020. If you have changed the file already, choose <strong>Reset network</strong> first. On the server:</p><pre class="code-block code-form">sed -i s/6020/6002/ /etc/stock/stock.conf</pre><pre class="code-block code-form">pkill stock</pre>`,
    passed: 'The connections open, and <em>stock</em> hears from both tills.',
  },
});
