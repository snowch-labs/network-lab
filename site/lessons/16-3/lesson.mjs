// Lesson 16.3, Is this the bank?. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'http-tls-3',
  name: 'Lesson 16.3',
  machine,
  right: 'B',
  example: {
    network: ['tls-impostor', 'the network of the example'], hosts: ['pc', 'thief', 'bank', 'ns'], host: 'pc',
    command: 'curl https://www.bank.test',
    ran: /^curl: \(60\) SSL certificate problem: self-signed certificate\n/,
    chips: ['curl https://www.bank.test', 'curl -k https://www.bank.test', 'echo nameserver 10.0.1.53 > /etc/resolv.conf', 'echo | openssl s_client -connect www.bank.test:443'],
  },
  fix: {
    network: ['tls-wrong-certificate', 'the network to fix', 'sends-the-test-certificate'], hosts: ['pc', 'web'],
    chips: ['curl https://www.shop.test', 'cat /etc/nginx/conf.d/shop.conf', 'ls /etc/nginx/tls', 'openssl x509 -noout -subject -issuer -in /etc/nginx/tls/test.crt', 'nginx -s reload'],
    checks: ['pc-gets-the-page', 'pc-trusts-only-the-ca'],
    hintChecks: ['web-listens', 'settings-are-there', 'settings-are-right', 'file-names-test', 'test-signs-itself', 'file-names-mail', 'file-names-www'],
    notYet: 'Not fixed yet: the pc does not trust what web sends, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['pc-trusts-only-the-ca']) return `<p>The list of CAs on the pc changed. The shop cannot do that for all its customers. Choose <strong>Reset network</strong>, and change only web.</p>`;
      if (!ok['settings-are-right']) return `<p>nginx cannot use its settings now. This command says why. Often a file has another name than the settings say.</p><pre class="code-block code-form">nginx -t</pre>`;
      if (!ok['settings-are-there']) return `<p>The settings of nginx on web have no line with <em>listen</em> any more. Without it, nginx serves nothing. Choose <strong>Reset network</strong>, and change only the name of the certificate.</p>`;
      if (!ok['web-listens']) return `<p>No program listens at port 443 of web. Start nginx. If that does not help, choose <strong>Reset network</strong>.</p><pre class="code-block code-form">nginx</pre>`;
      if (ok['file-names-www']) return `<p>The settings name the right certificate now, but nginx may still send the old one. Tell it to read its settings again. If that does not help, choose <strong>Reset network</strong>.</p><pre class="code-block code-form">nginx -s reload</pre>`;
      if (ok['file-names-mail']) return `<p>A CA has signed this certificate, but it is for the name mail.shop.test. The customers ask for www.shop.test.</p>`;
      if (ok['file-names-test'] && !ok['test-signs-itself']) return `<p>There is another certificate in test.crt now. nginx may still send the old one: let it read its files again. If that does not help, choose <strong>Reset network</strong>, and put the right file into the settings.</p><pre class="code-block code-form">nginx -s reload</pre>`;
      if (ok['file-names-test'] && wrong < 3) return `<p>The settings name test.crt. On web, compare its subject with its issuer. Then look at the other two certificates in the same way.</p>`;
      if (ok['file-names-test']) return `<p>Somebody made test.crt for a test: its key has signed it itself. www.crt has the name of the shop too, and a CA has signed it. Put it into the settings, and let nginx read them again.</p>`;
      return `<p>The settings name none of the three certificates now. After <em>ssl_certificate</em> stands the folder with one of the files in it. If the file is lost, choose <strong>Reset network</strong>.</p>`;
    },
    answer: `<p>web sent test.crt, which its own key has signed. On web:</p><pre class="code-block code-form">sed -i s/test.crt/www.crt/ /etc/nginx/conf.d/shop.conf</pre><pre class="code-block code-form">nginx -s reload</pre>`,
    passed: 'web sends the certificate that a CA has signed for its name.',
  },
});
