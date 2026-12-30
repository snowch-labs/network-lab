// Lesson 16.9, The live page goes quiet. The steps and the hosts are in lesson-form.mjs, and lab-ws and lab-live in ../../ws-tools/.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'http-tls-9',
  name: 'Lesson 16.9',
  machine: {...machine, tools: programs('ws-tools', 'the programs for WebSocket')},
  right: 'B',
  example: {
    network: ['ws-half-time', 'the network of the example'], hosts: ['pc', 'proxy', 'web'], host: 'pc',
    command: 'lab-ws wss://www.match.test/live',
    ran: /^ +\d+ s  Half-time\. 1:1\nlab-ws: the connection was cut after \d+ s, without a goodbye\n/,
    chips: ['lab-ws wss://www.match.test/live', 'curl http://www.match.test', 'curl https://www.match.test', 'lab-ws -v ws://www.match.test/live', 'lab-ws -v -p 4 -c 2 wss://www.match.test/live'],
  },
  fix: {
    network: ['ws-auction', 'the network to fix', 'no-pings'], hosts: ['pc', 'gate', 'proxy', 'web'],
    chips: ['lab-ws wss://www.auction.test/live', 'lab-ws -c 2 wss://www.auction.test/live', 'cat /etc/tinyproxy/tinyproxy.conf', 'cat /etc/nginx/conf.d/proxy.conf', 'cat /etc/live/live.conf', 'nginx -s reload'],
    checks: ['pc-hears-the-next-bid', 'ping-leaves-room', 'gate-as-it-was', 'pc-as-it-was', 'auction-as-it-was', 'proxy-names-web'],
    hintChecks: ['pc-gets-the-page', 'web-sends-pings', 'proxy-is-patient'],
    notYet: 'Not fixed yet: the bidder does not get the next bid safely, or something changed that has to stay.',
    hint(ok, wrong) {
      if (!ok['gate-as-it-was']) return `<p>gate has other settings than at first, or its program does not run. It belongs to the company, and the auction house cannot change it. Choose <strong>Reset network</strong>, and mend it on proxy or web.</p>`;
      if (!ok['pc-as-it-was']) return `<p>The settings on the pc have changed. The auction house cannot do that for its bidders. Choose <strong>Reset network</strong>, and mend it on proxy or web.</p>`;
      if (!ok['auction-as-it-was']) return `<p>The bids, or the time between them, are not as at first. The auction is right, and the silence belongs to it. Choose <strong>Reset network</strong>. The line with <em>pause</em> has to stay.</p>`;
      if (!ok['proxy-names-web']) return `<p>The settings of proxy have lost the address of web. Choose <strong>Reset network</strong>, and change only times.</p>`;
      if (!ok['pc-gets-the-page']) return `<p>The pc does not even get the page of the auction house now, and at first it did. Choose <strong>Reset network</strong>, and change only times in the settings.</p>`;
      if (!ok['web-sends-pings'] && ok['proxy-is-patient']) return `<p>The settings of your proxy have a longer limit now. But there is a second proxy on the way, gate, and its limit is still 10 seconds. You cannot change that one. What could web do, so that neither of them sees silence?</p>`;
      if (!ok['web-sends-pings'] && wrong < 3) return `<p>The connection ends after 10 seconds. On the way to web there are two proxies. What is the limit of each? And which of the two can you change?</p>`;
      if (!ok['web-sends-pings']) return `<p>gate ends a connection that is silent for 10 seconds, and gate is not yours. So something has to move before that. web can send a ping, and its settings have none now: the line has to be <em>ping=</em> and a number of seconds.</p>`;
      if (!ok['ping-leaves-room']) return `<p>web sends pings now, but not often enough. gate ends a connection after 10 seconds of silence. A ping has to come well before that, also when a network is slow: every 8 seconds or more often.</p>`;
      return `<p>web sends pings often enough now, and the second line still does not come. Something else changed. Choose <strong>Reset network</strong>, and change only the line with <em>ping</em> on web.</p>`;
    },
    answer: `<p>Two proxies end a connection that is silent for 10 seconds, and gate belongs to somebody else. If you have changed a file already, choose <strong>Reset network</strong> first. On web:</p><pre class="code-block code-form">sed -i s/ping=0/ping=3/ /etc/live/live.conf</pre>`,
    passed: 'A ping keeps bytes moving through every proxy on the way. A longer limit helps only at a proxy that you can change, and here gate was not yours.',
  },
});
