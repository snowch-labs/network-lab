// The chapter 16 task, A page over HTTPS: a web server with a key and no certificate, and a pc that becomes a CA. Then an
// option to find in the manual (lesson-form.mjs). The task is done when both parts are.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountTask({
  id: 'http-tls-task',
  name: 'The chapter 16 task',
  machine,
  fix: {
    network: ['tls-own-ca', 'the network of the club', 'no-certificate-yet'], hosts: ['pc', 'web'],
    chips: ['openssl ecparam -name prime256v1 -genkey -noout -out /ca/ca.key', 'openssl req -x509 -key /ca/ca.key -subj /CN=Club-CA -days 365 -out /ca/ca.crt', 'cat /ca/ca.crt >> /etc/ssl/certs/ca-certificates.crt', 'ls /stick', 'cat /etc/nginx/conf.d/club.conf', 'nginx', 'curl https://www.club.test', 'man x509'],
    checks: ['pc-gets-the-page', 'ca-signed-it', 'sent-with-the-name', 'ca-key-stays', 'web-key-stays'],
    hintChecks: ['ca-has-a-key', 'ca-has-a-certificate', 'a-request-is-there', 'a-certificate-is-there', 'web-has-its-certificate', 'certificate-has-the-name', 'settings-are-there', 'web-listens', 'pc-trusts-the-ca'],
    notYet: 'Not done yet: the pc does not get the page over HTTPS, or something is not right with the certificate or a key.',
    hint(ok) {
      if (!ok['web-key-stays']) return `<p>The key of web is not in its place any more, or a copy of it is on the stick. A key never leaves its host. Choose <strong>Reset network</strong>, and send only the request.</p>`;
      if (!ok['ca-key-stays']) return `<p>The key of the CA is on the stick. Whoever finds the stick can sign any name. Take the file away with <code>rm</code> and its name, or choose <strong>Reset network</strong>.</p>`;
      if (!ok['ca-has-a-key']) return `<p>There is no key in <code>/ca/ca.key</code> on the pc. A CA begins with its key: that is the first command.</p>`;
      if (!ok['ca-has-a-certificate']) return `<p>The CA has a key, but <code>/ca/ca.crt</code> has no certificate for it. Make it with the second command, on the pc.</p>`;
      if (!ok['web-has-its-certificate'] && !ok['a-certificate-is-there'] && !ok['a-request-is-there']) return `<p>The CA is ready. There is no request for the key of web on the stick yet. Make it on web, with <code>/etc/nginx/tls/www.key</code>, and write it to a file in <code>/stick</code>.</p>`;
      if (!ok['web-has-its-certificate'] && !ok['a-certificate-is-there']) return `<p>The request is on the stick. On the pc, let the CA sign it, and write the certificate to the stick.</p>`;
      if (!ok['web-has-its-certificate']) return `<p>The certificate is on the stick. nginx looks for it in <code>/etc/nginx/tls/www.crt</code>. Copy it there, on web.</p>`;
      if (!ok['certificate-has-the-name']) return `<p>The certificate on web does not have the name www.club.test under <em>subjectAltName</em>. The request needs <em>-addext</em> with it, and the CA has to sign with <em>-copy_extensions copy</em>. Then copy the new certificate to web, and let nginx read it.</p>`;
      if (!ok['settings-are-there']) return `<p>The settings of nginx on web have no line with <em>listen</em> any more. Without it, nginx serves nothing. Choose <strong>Reset network</strong>, and change only what the steps say.</p>`;
      if (!ok['web-listens']) return `<p>The certificate is in its place, but no program listens at port 443 of web. Start nginx. If that does not help, choose <strong>Reset network</strong>.</p><pre class="code-block code-form">nginx</pre>`;
      if (!ok['ca-signed-it']) return `<p>web sends a certificate that the CA in <code>/ca</code> has not signed. Perhaps the CA got a new key later, or nginx still has an older file. Sign the request again, copy the certificate to web, and let nginx read it:</p><pre class="code-block code-form">nginx -s reload</pre>`;
      if (!ok['pc-trusts-the-ca']) return `<p>web sends its certificate, but the pc does not trust the CA that signed it. Put the CA on the list of the pc, with the last command.</p>`;
      return `<p>Every file is in its place. nginx may still have an older certificate: let it read its files again. If that does not help, choose <strong>Reset network</strong>, and do the steps in their order.</p><pre class="code-block code-form">nginx -s reload</pre>`;
    },
    answer: `<p>On the pc:</p><pre class="code-block code-form">openssl ecparam -name prime256v1 -genkey -noout -out /ca/ca.key</pre><pre class="code-block code-form">openssl req -x509 -key /ca/ca.key -subj /CN=Club-CA -days 365 -out /ca/ca.crt</pre><p>On web:</p><pre class="code-block code-form">openssl req -new -key /etc/nginx/tls/www.key -subj /CN=www.club.test -addext subjectAltName=DNS:www.club.test -out /stick/www.csr</pre><p>On the pc:</p><pre class="code-block code-form">openssl x509 -req -in /stick/www.csr -CA /ca/ca.crt -CAkey /ca/ca.key -copy_extensions copy -days 90 -out /stick/www.crt</pre><p>On web:</p><pre class="code-block code-form">cp /stick/www.crt /etc/nginx/tls/www.crt</pre><pre class="code-block code-form">nginx</pre><p>On the pc:</p><pre class="code-block code-form">cat /ca/ca.crt &gt;&gt; /etc/ssl/certs/ca-certificates.crt</pre>`,
    word: 'Right.',
    passed: 'The club\'s page comes over HTTPS, with a certificate from its own CA.',
  },
  question: {
    // The option alone, with or without its dash, with a number behind it, or in a whole command.
    accept: /^["'`\u2018\u2019\u201c\u201d(]*(?:the (?:option|word)(?: is)? )?(?:(?:\S+# ?|\$ )?(?:openssl )?x509 (?:.* )?)?[-\u2013\u2014]{0,2}checkend(?:[ =](?:\d+|arg|num|n|seconds))?(?: -\S+(?: [\w./]+)?)*["'`\u2018\u2019\u201c\u201d).,]*$/,
    replies: [
      [/checkend/, `<p><strong>Almost.</strong> The right option is in there. Type it alone.</p>`],
      [/\b(?:enddate|dates|startdate)\b/, `<p><strong>Not this one.</strong> It prints a date, and a program would have to work out the rest. Look for the option that takes a number of seconds.</p>`],
      [/\bdays\b/, `<p><strong>Not this one.</strong> It says how long a new certificate is good. Look among the options that check a certificate.</p>`],
      [/\bcheck(?:host|email|ip)\b/, `<p><strong>Not this one.</strong> It tests a name or an address in the certificate. The right one stands right beside it.</p>`],
      [/\b(?:expires?|seconds?)\b/, `<p><strong>Not this one.</strong> This word is in the explanation. The option stands above it, and begins with a dash.</p>`],
    ],
    other: `<p><strong>Not this one.</strong> The page has a section with options that only check a certificate. The first of them is about time.</p>`,
    answer: '<p>The option is <code>-checkend</code>.</p>',
    right: `<p><strong>Right: -checkend.</strong> A week has 604800 seconds. When part 1 is done, run this on web:</p><pre class="code-block code-form">openssl x509 -noout -checkend 604800 -in /etc/nginx/tls/www.crt</pre><p>One more thing about part 1: on a real Debian, the program <em>update-ca-certificates</em> writes the list of CAs from a folder, and would take your line out again. There you put the certificate into the folder, and run this program.</p>`,
  },
});
