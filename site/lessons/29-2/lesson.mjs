// Lesson 29.2 One address in two cities. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'load-balancing-2',
  name: 'Lesson 29.2',
  machine,
  right: 'B',
  example: {
    network: ['svc-two-cities', 'the network of the example'], hosts: ['visitors', 'r1', 'web1', 'r2', 'web2', 'pc'], host: 'visitors',
    command: 'curl -K /etc/visitors',
    ran: /^(?:Hello, 10\.0\.9\.\d+\. This is web1, in Oslo\.\s*){12}$/,
    chips: ['curl -K /etc/visitors', 'birdc show route for 10.0.50.1 all', 'curl http://10.0.50.1', 'pkill bird', 'bird'],
  },
  fix: {
    network: ['svc-far-city', 'the network to fix', 'other-prefix'], hosts: ['visitors', 'r1', 'web1', 'r2', 'web2', 'pc'],
    chips: ['curl -K /etc/visitors', 'ip route', 'ip addr show dev lo', 'ip addr del ', 'ip addr add ', 'curl http://10.7.50.1'],
    checks: ['oslo-answers-oslo', 'r1-still-knows-the-way-to-rome', 'web2-has-the-planned-address', 'rome-answers-rome', 'web1-has-the-planned-address', 'nobody-typed-a-route-on-r1', 'nobody-typed-a-route-on-r2', 'r1-has-no-service-address', 'r2-has-no-service-address', 'visitors-have-no-service-address', 'web1-page-runs', 'web2-page-runs'],
    hintChecks: ['web2-has-the-half', 'web2-has-the-whole', 'r1-runs-bird', 'r2-runs-bird', 'web1-runs-bird', 'web2-runs-bird'],
    notYet: 'Not fixed yet: a city does not get its own server, the servers are not as in the plan, or something has changed that was right.',
    hint(ok, wrong) {
      if (Object.keys(ok).some(name => name.endsWith('-runs-bird') && !ok[name])) return '<p>BIRD does not run on every host any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>. Otherwise count to ten, and choose <strong>Check</strong> again.</p>';
      if (!ok['nobody-typed-a-route-on-r1'] || !ok['nobody-typed-a-route-on-r2']) return '<p>A router has a route that somebody typed. It would stay when a server is gone. Choose <strong>Reset network</strong>, and change only an address on a server.</p>';
      if (!ok['r1-has-no-service-address'] || !ok['r2-has-no-service-address'] || !ok['visitors-have-no-service-address']) return '<p>The shared address is on a router or on visitors now. It belongs only to the servers. Choose <strong>Reset network</strong>, and look at the name before the line where you type.</p>';
      if (!ok['web1-has-the-planned-address'] || !ok['web1-page-runs'] || !ok['web2-page-runs']) return '<p>Something has changed that was right: the address of web1, or a web server. Choose <strong>Reset network</strong>, and change only the address that is not in the plan.</p>';
      if (ok['web2-has-the-half'] && ok['web2-has-the-whole']) return '<p>web2 has the address of the plan now. But it also has the one with /25, and still announces it. Take that one away with <em>ip addr del</em>.</p>';
      if (ok['web2-has-the-planned-address']) return '<p>web2 is right now. The routers need a moment. Count to three, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['web2-has-the-whole']) return '<p>web2 has the address of the plan on <code>lo</code>, and one more that is not in the plan, on <code>lo</code> or on eth0. Take that one away.</p>';
      if (!ok['web2-has-the-half']) return '<p>The address with /25 is gone from web2. Now web2 needs the one of the plan, 10.7.50.1/24, on <code>lo</code>, and no other one.</p>';
      if (wrong < 3) return '<p>On r1, one route for the service leads to web1, and another one to r2. Compare the numbers after the slash. Linux takes the route with the longest prefix that fits, before anybody compares paths. Who announces this one?</p>';
      return '<p>r2 has the route for 10.7.50.0/25 from web2. On web2, the shared address has /25, which is half of the network. In the plan it has /24.</p>';
    },
    answer: '<p>web2 has the shared address with /25, so it announces half of the network, and the longest prefix wins. On web2:</p><pre class="code-block code-form">ip addr del 10.7.50.1/25 dev lo</pre><pre class="code-block code-form">ip addr add 10.7.50.1/24 dev lo</pre>',
    passed: 'Both cities announce the same network, and each visitor gets the nearest server.',
  },
});
