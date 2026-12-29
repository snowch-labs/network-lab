// Lesson 16.4, When the check fails. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'http-tls-4',
  name: 'Lesson 16.4',
  machine,
  right: 'C',
  example: {
    network: ['tls-other-name', 'the network of the example'], hosts: ['pc', 'web'], host: 'pc',
    command: 'curl https://museum.test',
    ran: /^curl: \(60\) SSL: no alternative certificate subject name matches target host name 'museum\.test'\n/,
    chips: ['curl https://museum.test', 'curl https://www.museum.test', 'openssl req -new -key /etc/nginx/tls/web.key -subj /CN=museum.test -addext subjectAltName=DNS:museum.test,DNS:www.museum.test -out /etc/nginx/tls/web.csr', 'openssl x509 -req -in /etc/nginx/tls/web.csr -CA /ca/ca.crt -CAkey /ca/ca.key -copy_extensions copy -days 90 -out /etc/nginx/tls/web.crt', 'nginx -s reload'],
  },
  fix: {
    network: ['tls-ended', 'the network to fix', 'certificate-has-ended'], hosts: ['pc', 'web'],
    chips: ['curl https://tickets.zoo.test', 'openssl x509 -noout -subject -issuer -dates -in /etc/nginx/tls/tickets.crt', 'date', 'cat /etc/nginx/conf.d/tickets.conf', 'nginx -s reload'],
    checks: ['pc-gets-the-page', 'pc-trusts-only-the-ca', 'file-has-the-name'],
    hintChecks: ['web-listens', 'settings-are-there', 'request-is-there', 'file-is-a-certificate', 'file-has-days-left', 'file-is-signed'],
    notYet: 'Not fixed yet: the pc does not get the page, or something is not right with the certificate or the pc.',
    hint(ok, wrong) {
      if (!ok['pc-trusts-only-the-ca']) return `<p>The list of CAs on the pc changed. The zoo cannot do that for all its customers. Choose <strong>Reset network</strong>, and change only web.</p>`;
      if (!ok['request-is-there'] && !(ok['file-is-signed'] && ok['file-has-days-left'] && ok['file-is-a-certificate'])) return `<p>The file tickets.csr does not hold the request of web any more. Choose <strong>Reset network</strong>. Then read the request from tickets.csr, and write the certificate into tickets.crt.</p>`;
      if (!ok['file-is-a-certificate']) return `<p>The file tickets.crt has no certificate for the key of web now. Sign the request tickets.csr again, and write the result into tickets.crt. If a key is lost, choose <strong>Reset network</strong>.</p>`;
      if (!ok['file-is-signed']) return `<p>The CA in the folder <code>/ca</code> has not signed what is in tickets.crt now. Sign the request again, with the certificate and the key of this CA.</p>`;
      if (!ok['file-has-days-left'] && wrong < 3) return `<p>The error on the pc says which test failed. On web, compare the line <em>notAfter</em> with today's date.</p>`;
      if (!ok['file-has-days-left']) return `<p>The certificate ended on 1 April 2025. web needs a new one. Its request is still there, so let the CA sign it once more. The result has to go into the file that nginx uses, tickets.crt.</p>`;
      if (!ok['file-has-the-name']) return `<p>The new certificate does not have the name tickets.zoo.test under <em>Subject Alternative Name</em>. The request tickets.csr has it. Sign this one, with <em>-copy_extensions copy</em>.</p>`;
      if (!ok['settings-are-there']) return `<p>The settings of nginx on web have no line with <em>listen</em> any more. Without it, nginx serves nothing. Choose <strong>Reset network</strong>, and change only the certificate.</p>`;
      if (!ok['web-listens']) return `<p>The new certificate is there, but no program listens at port 443 of web. Start nginx:</p><pre class="code-block code-form">nginx</pre>`;
      return `<p>The new certificate is there, but nginx has read the old one, and still sends it. Tell it to read its files again. If that does not help, choose <strong>Reset network</strong>.</p><pre class="code-block code-form">nginx -s reload</pre>`;
    },
    answer: `<p>The certificate ended on 1 April 2025. If you have changed a file already, choose <strong>Reset network</strong> first. On web:</p><pre class="code-block code-form">openssl x509 -req -in /etc/nginx/tls/tickets.csr -CA /ca/ca.crt -CAkey /ca/ca.key -copy_extensions copy -days 90 -out /etc/nginx/tls/tickets.crt</pre><pre class="code-block code-form">nginx -s reload</pre>`,
    passed: 'web sends a new certificate. This one ends too, so a program should renew it in time.',
  },
});
