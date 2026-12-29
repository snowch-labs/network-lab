// Lesson 16.1, Two web sites, one address. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'http-tls-1',
  name: 'Lesson 16.1',
  machine,
  right: 'B',
  example: {
    network: ['http-two-sites', 'the network of the example'], hosts: ['pc', 'web'], host: 'pc',
    command: 'curl -v http://www.books.test',
    ran: /> Host: www\.books\.test\n[^]*\nWelcome to the bookshop\.\n/,
    chips: ['curl -v http://www.books.test', 'curl http://www.cafe.test', 'curl http://10.0.1.80', 'curl -H Host:www.books.test http://10.0.1.80', 'cat /etc/nginx/conf.d/sites.conf'],
  },
  fix: {
    network: ['http-wrong-name', 'the network to fix', 'asks-for-another-name'], hosts: ['board', 'web'],
    chips: ['cat /srv/screen.txt', 'cat /etc/board/board.conf', 'cat /etc/nginx/conf.d/sites.conf'],
    checks: ['screen-shows-the-trains', 'display-asks', 'sites-as-they-were'],
    hintChecks: ['file-has-a-page', 'file-has-one-page', 'file-as-it-was', 'file-names-the-trains'],
    notYet: 'Not fixed yet: the display does not show the trains, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['display-asks']) return `<p>The program of the display does not run any more, and at first it did. Choose <strong>Reset network</strong>, and change only the settings of board.</p>`;
      if (!ok['sites-as-they-were']) return `<p>web does not give its sites as it did at first, and other visitors need them. Choose <strong>Reset network</strong>, and change only the settings of board.</p>`;
      if (!ok['file-has-a-page']) return `<p>The settings of board have no page any more. They need one line, with <em>url=http://</em> and the name of a site. If the file is lost, choose <strong>Reset network</strong>.</p>`;
      if (!ok['file-has-one-page']) return `<p>The settings of board have more than one line with <em>url=</em> now. The display reads only the first one, so the right name has to stand there. Change this line, or choose <strong>Reset network</strong>.</p>`;
      if (ok['file-names-the-trains']) return `<p>The settings name the right site now, but the display does not show it yet. Wait a few seconds, and choose <strong>Check</strong> again. If it stays so, choose <strong>Reset network</strong>, and change only this name.</p>`;
      if (ok['file-as-it-was'] && wrong < 3) return `<p>On web, each site has its name after <em>server_name</em>. Is the name in the settings of board one of them?</p>`;
      if (ok['file-as-it-was']) return `<p>No site on web has the name www.station.test. So nginx gives its first site, and that is the canteen. The site with the trains is trains.station.test.</p>`;
      return `<p>The settings of board have changed, but they do not name the site with the trains. On web, this name stands after <em>server_name</em>. On board it stands after <em>http://</em>, and a slash at the end is all that may follow.</p>`;
    },
    answer: `<p>The display asked for www.station.test. No site on web has this name, so nginx gave its first site. On board:</p><pre class="code-block code-form">sed -i s/www.station.test/trains.station.test/ /etc/board/board.conf</pre>`,
    passed: 'The display asks for the right name, and shows the next train.',
  },
});
