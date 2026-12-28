// Lesson 5.4, Why can't r1 reach r4? The steps and the routers are in lesson-form.mjs. The page
// opens on the shared machine and builds the example's network, r2-not-forwarding, at once.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'routers-4',
  name: 'Lesson 5.4',
  machine,
  nouns: ['routers', 'router'],
  right: 'C',
  example: {
    network: ['r2-not-forwarding', 'the network of the example'], hosts: ['r1', 'r2', 'r3'], host: 'r1',
    command: 'ping -c 3 10.0.23.2',
    ran: /^PING 10\.0\.23\.2 [^]*3 packets transmitted, 3 received/,
    chips: ['ping -c 3 -W 1 10.0.23.3', 'sysctl net.ipv4.ip_forward', 'sysctl -w net.ipv4.ip_forward=1', 'traceroute -n -q 1 -w 1 -m 4 10.0.23.3', 'ip route', 'ip -br addr'],
  },
  fix: {
    network: ['r1-to-r4', 'the network to fix', 'r3-not-forwarding'], hosts: ['r1', 'r2', 'r3', 'r4'],
    chips: ['ping -c 1 -W 1 10.0.34.4', 'traceroute -n -q 1 -w 1 -m 4 10.0.34.4', 'ip route', 'ip -br addr', 'sysctl net.ipv4.ip_forward'],
    checks: ['reaches-r4', 'r1-route-unchanged', 'r3-forwards', 'r2-forwards'],
    notYet: 'Not fixed yet: r1 still cannot reach r4.',
    // The first wrong Check, with r3 still not forwarding, gives the traceroute that finds it.
    hint(ok, wrong) {
      if (!ok['r1-route-unchanged']) return '<p>r1\'s route changed. The fault is not on r1: choose Reset network and look at the routers between r1 and r4.</p>';
      if (!ok['r2-forwards']) return '<p>r2 was forwarding, and now it is not. Run <code>sysctl -w net.ipv4.ip_forward=1</code> on r2 to put it back, then look further along the line.</p>';
      if (ok['r3-forwards'] && !ok['reaches-r4']) return '<p>r3 forwards now. Something else changed on the way: choose Reset network and change only one setting.</p>';
      if (!ok['r3-forwards'] && wrong === 1) return '<p>Run <code>traceroute -n -q 1 -w 1 -m 4 10.0.34.4</code> on r1. The first <code>*</code> is the router that drops the packet.</p>';
      return '<p>One router between r1 and r4 is not passing packets on. Which one answers for itself, but not for others?</p>';
    },
    answer: '<p>On r3: <code>sysctl -w net.ipv4.ip_forward=1</code>. traceroute from r1 lists r2 and then a <code>*</code>, so r3 is the router that drops the packets. r3 has the routes, but forwarding was off.</p>',
    passed: 'r3 forwards again, so r1\'s ping crosses r2 and r3 to reach r4.',
  },
});
