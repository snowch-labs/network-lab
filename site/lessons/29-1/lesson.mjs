// Lesson 29.1 Twelve visitors and three servers. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'load-balancing-1',
  name: 'Lesson 29.1',
  machine,
  right: 'C',
  example: {
    network: ['svc-three-servers', 'the network of the example'], hosts: ['visitors', 'leaf1', 'web1', 'web2', 'web3'], host: 'visitors',
    command: 'curl -K /etc/visitors',
    ran: /^(?=[^]*This is web(\d)[^]*This is web(?!\1)\d)(?:Hello, 10\.0\.9\.\d+\. This is web\d\.\s*){12}$/,
    chips: ['curl -K /etc/visitors', 'ip route', 'ip addr show dev lo', 'cat /etc/bird/leaf1.conf', 'cat /var/log/nginx/access.log'],
  },
  fix: {
    network: ['svc-idle-server', 'the network to fix', 'no-address'], hosts: ['leaf1', 'visitors', 'web1', 'web2', 'web3'],
    chips: ['birdc show protocols', 'birdc show route for 10.7.50.1', 'ip addr show dev lo', 'ip addr add ', 'curl -K /etc/visitors'],
    checks: ['leaf1-has-three-ways', 'web3-has-the-address', 'every-visitor-gets-a-page', 'web1-has-the-address', 'web2-has-the-address', 'web3-eth0-is-as-planned', 'nobody-typed-a-route-on-leaf1', 'leaf1-has-no-service-address', 'visitors-have-no-service-address', 'web1-page-runs', 'web2-page-runs', 'web3-page-runs'],
    hintChecks: ['web3-has-another-prefix', 'web3-has-another-address', 'leaf1-runs-bird', 'web1-runs-bird', 'web2-runs-bird', 'web3-runs-bird'],
    notYet: 'Not fixed yet: leaf1 does not have a way through each of the three servers, or something is not as in the plan.',
    hint(ok, wrong) {
      if (Object.keys(ok).some(name => name.endsWith('-runs-bird') && !ok[name])) return '<p>BIRD does not run on every host any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>. Otherwise count to ten, and choose <strong>Check</strong> again.</p>';
      if (!ok['nobody-typed-a-route-on-leaf1']) return '<p>leaf1 has a route that somebody typed. It would stay when web3 is gone. Choose <strong>Reset network</strong>, and let web3 announce the address itself.</p>';
      if (!ok['leaf1-has-no-service-address'] || !ok['visitors-have-no-service-address']) return '<p>The shared address is on leaf1 or on visitors now. It belongs only to the servers. Choose <strong>Reset network</strong>, and look at the name before the line where you type.</p>';
      if (!ok['web1-has-the-address'] || !ok['web2-has-the-address'] || !ok['web1-page-runs'] || !ok['web2-page-runs'] || !ok['web3-page-runs']) return '<p>An address or a web server has changed that was right. Choose <strong>Reset network</strong>, and change only web3.</p>';
      if (!ok['web3-eth0-is-as-planned']) return '<p>eth0 of web3 does not have just its own address any more. The shared one belongs on <code>lo</code>, because BIRD looks only there. If it is on eth0, take it away there. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['web3-has-another-address']) return '<p>web3 has an address on <code>lo</code> that is not in the plan. It needs no new one: all three servers have the same, 10.7.50.1. Take the other one away with <em>ip addr del</em>.</p>';
      if (ok['web3-has-another-prefix']) return '<p>web3 has the shared address with another number after the slash. In the plan it has /32, and the longest prefix wins. Take the other one away with <em>ip addr del</em>. If web3 does not have the one with /32 yet, add it.</p>';
      if (ok['web3-has-the-address']) return '<p>web3 has the shared address now, and BIRD needs a moment to announce it. Choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>All three servers have a session with leaf1, and only two of them announce something. What do web1 and web2 have on <code>lo</code> that web3 does not have?</p>';
      return '<p>web3 does not have the shared address. All three servers need the same one, 10.7.50.1/32, on <code>lo</code>.</p>';
    },
    answer: '<p>web3 does not have the shared address, so it has nothing to announce. On web3:</p><pre class="code-block code-form">ip addr add 10.7.50.1/32 dev lo</pre>',
    passed: 'web3 announces the shared address, so leaf1 can send visitors to it.',
  },
});
