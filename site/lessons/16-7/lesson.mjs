// Lesson 16.7, The visitor is sent on. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'http-tls-7',
  name: 'Lesson 16.7',
  machine,
  right: 'B',
  example: {
    network: ['redirect-inside-address', 'the network of the example'], hosts: ['visitor', 'r1', 'web'], host: 'visitor',
    command: 'curl -L http://203.0.113.2:8080',
    ran: /^curl: \(7\) Failed to connect to 10\.0\.1\.80 port 80 after \d+ ms: Couldn't connect to server\n/,
    chips: ['curl -L http://203.0.113.2:8080', 'curl -v http://203.0.113.2:8080', 'curl http://203.0.113.2:8080/flowers/', 'nft list ruleset'],
  },
  fix: {
    network: ['redirect-to-inside', 'the network to fix', 'names-its-own-address'], hosts: ['visitor', 'r1', 'web'],
    chips: ['curl -L http://203.0.113.7:8080', 'curl -v http://203.0.113.7:8080', 'cat /etc/nginx/conf.d/museum.conf', 'nft list ruleset', 'nginx -s reload'],
    checks: ['visitor-gets-the-tickets', 'start-page-sends-on', 'r1-as-it-was', 'visitor-as-it-was'],
    hintChecks: ['web-answers', 'a-web-server-runs', 'settings-are-there', 'settings-are-right', 'sends-to-the-inside', 'file-names-the-inside', 'sends-to-r1', 'sends-to-port-8080'],
    notYet: 'Not fixed yet: the visitor does not get to the tickets, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['r1-as-it-was'] || !ok['visitor-as-it-was']) return `<p>The rules on r1 or the routes on the visitor changed, and they were right. Choose <strong>Reset network</strong>, and change only the settings of web.</p>`;
      if (!ok['settings-are-right']) return `<p>nginx cannot read its settings now. This command names the line. If the file is lost, choose <strong>Reset network</strong>.</p><pre class="code-block code-form">nginx -t</pre>`;
      if (!ok['settings-are-there']) return `<p>The settings of nginx on web have no line with <em>listen</em> any more. Without it, nginx serves nothing. Choose <strong>Reset network</strong>, and change only the address.</p>`;
      if (!ok['web-answers'] && ok['a-web-server-runs']) return `<p>nginx runs on web, but visitors get no answer. r1 sends them to port 80 of web, so nginx has to listen there. Choose <strong>Reset network</strong>, and change only the address in the line with <em>return</em>.</p>`;
      if (!ok['web-answers']) return `<p>web does not answer visitors any more, and at first it did. Start nginx there:</p><pre class="code-block code-form">nginx</pre>`;
      if (!ok['start-page-sends-on']) return `<p>The start page does not send visitors to <em>/tickets/</em> any more. Choose <strong>Reset network</strong>, and change only the address in this line.</p>`;
      if (ok['sends-to-the-inside'] && !ok['file-names-the-inside']) return `<p>The settings changed, but nginx still has the old ones. Tell it to read them again:</p><pre class="code-block code-form">nginx -s reload</pre>`;
      if (ok['sends-to-the-inside'] && wrong < 3) return `<p>On the visitor, look at the line <em>Location</em> that curl shows with <code>-v</code>. In which network is this address? Has the visitor a route there?</p>`;
      if (ok['sends-to-the-inside']) return `<p>web still names an address of the museum's own network. The visitor reaches web at 203.0.113.7, port 8080. Exactly that has to stand in the line with <em>return</em>, with a colon before the port.</p>`;
      if (ok['sends-to-r1'] && !ok['sends-to-port-8080']) return `<p>The address is right now, and the port is not. When an address has no port, curl asks at port 80. r1 sends on only port 8080. If the settings have it already, let nginx read them again.</p>`;
      return `<p>web gives out another address now, but not the one that the visitor used: 203.0.113.7, a colon, and 8080. Put it into the line with <em>return</em>, and let nginx read its settings again. If that does not help, choose <strong>Reset network</strong>.</p>`;
    },
    answer: `<p>web sent its visitors to 10.7.1.80, its own address in the museum. If you have changed the file already, choose <strong>Reset network</strong> first. On web:</p><pre class="code-block code-form">sed -i s/10.7.1.80/203.0.113.7:8080/ /etc/nginx/conf.d/museum.conf</pre><pre class="code-block code-form">nginx -s reload</pre>`,
    passed: 'web gives out the address that its visitors use.',
  },
});
