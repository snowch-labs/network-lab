// The chapter 5 task, Route three networks: a network to set up, and a word to find in the
// manual (lesson-form.mjs). The task is done when both parts are.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;

mountTask({
  id: 'routers-task',
  name: 'The chapter 5 task',
  machine,
  fix: {
    network: ['two-routers', 'the network to set up', 'only-addresses'], hosts: ['left', 'r1', 'r2', 'right'],
    chips: ['ip route', 'ping -c 1 10.0.7.10', 'ping -c 1 10.0.5.10', 'traceroute -n -q 1 -w 1 -m 4 10.0.7.10', 'sysctl net.ipv4.ip_forward', 'man ip-route'],
    checks: ['left-reaches-right', 'right-reaches-left'],
    hintChecks: ['left-has-gateway', 'right-has-gateway', 'r1-has-route', 'r2-has-route', 'r1-forwards', 'r2-forwards'],
    notYet: 'Not done yet: left and right do not both get a reply.',
    hint(ok) {
      if (!ok['r1-forwards']) return `<p>r1 was passing packets on, and now it is not. On r1, run this:</p>${block('sysctl -w net.ipv4.ip_forward=1')}`;
      if (!ok['left-has-gateway']) return `<p>Begin at left. Run this there. Does any line lead to <code>10.0.7.10</code> through r1?</p>${block('ip route')}`;
      if (!ok['r1-has-route']) return `<p>left is ready. On r1, run this. Which of the three networks is not there yet, or does not go through r2?</p>${block('ip route')}`;
      if (!ok['right-has-gateway']) return `<p>r1 is ready too. right has to reply, so run this on right. Does any line lead to <code>10.0.5.10</code> through r2?</p>${block('ip route')}`;
      if (!ok['r2-has-route']) return `<p>The replies go back through r2. Run this on r2. Which network do they go to, and does r2 have a route to it through r1?</p>${block('ip route')}`;
      if (!ok['r2-forwards']) return `<p>Every route is there now. On left, run this. Which router is the first <code>*</code>, and what could stop it from passing packets on?</p>${block('traceroute -n -q 1 -w 1 -m 4 10.0.7.10')}`;
      return '<p>The routes and the forwarding are right now. Something else changed on the way. Choose <strong>Reset network</strong>, and set up the hosts and routers again, one at a time.</p>';
    },
    answer: `<p>On left:</p>${block('ip route add default via 10.0.5.1')}<p>On right:</p>${block('ip route add default via 10.0.7.1')}<p>On r1:</p>${block('ip route add 10.0.7.0/24 via 10.0.6.2')}<p>On r2:</p>${block('ip route add 10.0.5.0/24 via 10.0.6.1\nsysctl -w net.ipv4.ip_forward=1')}`,
    passed: 'left and right reach each other: a gateway on each host, a route on each router in both directions, and forwarding.',
  },
  question: {
    accept: /^(ip route )?get$/,
    replies: [[/^(ip route )?(show|list)$/, '<p><strong>Not this one.</strong> It prints all the routes, or all that match. Look for the one that gives a single route.</p>']],
    other: '<p><strong>Not this one.</strong> In the manual, look at the lines that begin with <em>ip route</em> and one word. The line below each says what it does.</p>',
    answer: '<p>The word is <code>get</code>.</p>',
    right: `<p><strong>Right: get.</strong> On r1, ask for right's address:</p>${block('ip route get 10.0.7.10')}<p>When part 1 is done, it prints this:</p><pre class="output output-fixed">10.0.7.10 via 10.0.6.2 dev eth1 src 10.0.6.1 uid 0 \n    cache</pre><p>For <code>10.0.7.10</code>, r1 would send to <code>10.0.6.2</code>, through <code>eth1</code>, from its own address <code>10.0.6.1</code>. The rest you can leave out: <code>uid</code> 0 is the user who asked, and <code>cache</code> is about how Linux stores the answer.</p>`,
  },
});
