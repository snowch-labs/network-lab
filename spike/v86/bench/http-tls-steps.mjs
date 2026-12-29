// The commands that chapter 16 (docs/chapters/http-tls.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the network must still be broken (issue #20).
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const all = (names, result = true) => Object.fromEntries(names.map(n => [n, result]));
const but = (state, ...names) => ({...state, ...Object.fromEntries(names.map(n => [n, !state[n]]))});   // the same, with these the other way round
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 4 sh -c "${c}"'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/;
const on = (host, command, want) => [`on ${host} '${command}'`, want];
const exactly = text => new RegExp(`^${esc(text)}$`), first = text => new RegExp(`^${esc(text)}(?:\\n|$)`);
const NOTICE = "signal process started";
// The old nginx worker may answer for a moment after a reload, so wait a second, as a learner who types does.
const reload = host => [`on ${host} nginx -s reload; sleep 1`, NOTICE];
const start = host => on(host, "nginx", NONE), kill = host => [`on ${host} pkill nginx; sleep 1`, NONE];
const sed = (host, from, to, f) => on(host, `sed -i s/${from}/${to}/ ${f}`, NONE);
const empty = (host, f) => on(host, `echo > ${f}`, NONE);
const curl = (host, url, want) => on(host, `curl ${url}`, exactly(want));
const SELF = first("curl: (60) SSL certificate problem: self-signed certificate"), LATE = first("curl: (60) SSL certificate problem: certificate has expired");
const NAME = name => first(`curl: (60) SSL: no alternative certificate subject name matches target host name '${name}'`);
const FAILED = (at, port) => new RegExp(`^curl: \\(7\\) Failed to connect to ${esc(at)} port ${port} after \\d+ ms: Couldn't connect to server$`);
const TLS = "/etc/nginx/tls", CONF = "/etc/nginx/conf.d", BOARD = "/etc/board/board.conf", RC = "/root/.curlrc";
const request = (host, key, names, out) => on(host, `openssl req -new -key ${TLS}/${key}.key -subj /CN=${names[0]} -addext subjectAltName=${names.map(n => "DNS:" + n).join(",")} -out ${out}`, NONE);
const signs = (host, from, to, name, more = "-copy_extensions copy -days 90") => on(host, `openssl x509 -req -in ${from} -CA /ca/ca.crt -CAkey /ca/ca.key ${more} -out ${to}`, exactly(`Certificate request self-signature ok\nsubject=CN = ${name}`));
const WEB = "dst port 80 and greater 60";

const OLD1 = {"screen-shows-the-trains": false, "display-asks": true, "sites-as-they-were": true, "file-has-a-page": true, "file-has-one-page": true, "file-as-it-was": true, "file-names-the-trains": false};
const OK1 = but(OLD1, "screen-shows-the-trains", "file-as-it-was", "file-names-the-trains");
const OLD2 = {"pc-gets-the-page": false, "pc-reaches-web": true, "web-listens-at-80": false, "a-web-server-runs": true, "file-has-80": false, "file-is-right": true, "settings-are-there": true};
const OK2 = all(Object.keys(OLD2));
const OLD3 = {"pc-gets-the-page": false, "pc-trusts-only-the-ca": true, "web-listens": true, "settings-are-there": true, "settings-are-right": true, "file-names-test": true, "test-signs-itself": true, "file-names-mail": false, "file-names-www": false};
const OK3 = but(OLD3, "pc-gets-the-page", "file-names-test", "file-names-www");
const OLD4 = {"pc-gets-the-page": false, "pc-trusts-only-the-ca": true, "web-listens": true, "file-is-a-certificate": true, "file-has-days-left": false, "file-has-the-name": true, "file-is-signed": true, "settings-are-there": true, "request-is-there": true, "sent-with-the-name": true, "settings-name-the-file": true, "clock-is-right": true};
const OK4 = all(Object.keys(OLD4));
const OLD5 = {"every-request-is-answered": false, "both-share-the-work": false, "proxy-names-both": true, "proxy-listens": true, "web-1-answers": true, "web-2-answers": false};
const OK5 = all(Object.keys(OLD5));
const OLD6 = {"pc-gets-the-files": false, "pc-asks-files-itself": false, "pc-gets-the-weather": true, "file-names-the-proxy": true, "file-has-an-exception": false, "proxy-runs": true, "files-listens": true};
const OK6 = all(Object.keys(OLD6));
const OLD7 = {"visitor-gets-the-tickets": false, "start-page-sends-on": true, "r1-as-it-was": true, "visitor-as-it-was": true, "web-answers": true, "a-web-server-runs": true, "settings-are-there": true, "settings-are-right": true, "sends-to-the-inside": true, "file-names-the-inside": true, "sends-to-r1": false, "sends-to-port-8080": false};
const OK7 = but(OLD7, "visitor-gets-the-tickets", "sends-to-the-inside", "file-names-the-inside", "sends-to-r1", "sends-to-port-8080");
const OLD8 = {"pc-gets-the-page": false, "ca-signed-it": false, "ca-key-stays": true, "web-key-stays": true, "ca-has-a-key": false, "ca-has-a-certificate": false, "a-request-is-there": false, "a-certificate-is-there": false, "web-has-its-certificate": false, "certificate-has-the-name": false, "sent-with-the-name": false, "settings-are-there": true, "web-listens": false, "pc-trusts-the-ca": false};
const OK8 = all(Object.keys(OLD8));
const MUSEUM = `${CONF}/museum.conf`, SHOP = `${CONF}/shop.conf`, SCHOOL = `${CONF}/school.conf`;
const cakey = on("pc", "openssl ecparam -name prime256v1 -genkey -noout -out /ca/ca.key", NONE), cacert = on("pc", "openssl req -x509 -key /ca/ca.key -subj /CN=Club-CA -days 365 -out /ca/ca.crt", NONE);
const trust = on("pc", "cat /ca/ca.crt >> /etc/ssl/certs/ca-certificates.crt", NONE), stick = [request("web", "www", ["www.club.test"], "/stick/www.csr"), signs("pc", "/stick/www.csr", "/stick/www.crt", "www.club.test")];
const brings = on("web", `cp /stick/www.crt ${TLS}/www.crt`, NONE);

export const sections = {
  "16.1": [
    up("http-two-sites"),
    on("pc", "curl -v http://www.books.test", /^\*   Trying 10\.0\.1\.80:80\.\.\.\n\* Connected to www\.books\.test \(10\.0\.1\.80\) port 80 \(#0\)\n> GET \/ HTTP\/1\.1\n> Host: www\.books\.test\n> User-Agent: curl\/7\.88\.1\n> Accept: \*\/\*\n> \n< HTTP\/1\.1 200 OK\n< Server: nginx\/1\.22\.1\n< Date: [^\n]* GMT\n< Content-Type: text\/html\n< Content-Length: 25\n< Last-Modified: [^\n]* GMT\n< Connection: keep-alive\n< Accept-Ranges: bytes\n< \nWelcome to the bookshop\.\n\* Connection #0 to host www\.books\.test left intact$/),
    curl("pc", "http://www.cafe.test", "Welcome to the cafe."), curl("pc", "http://10.0.1.80", "Welcome to the cafe."), curl("pc", "-H Host:www.books.test http://10.0.1.80", "Welcome to the bookshop."),
    on("pc", "curl -v http://www.books.test/prices.html", /> GET \/prices\.html HTTP\/1\.1\n[^]*< HTTP\/1\.1 404 Not Found\n[^]*<title>404 Not Found/),
    on("web", `cat ${CONF}/sites.conf`, exactly("server {\n  listen 80;\n  server_name www.cafe.test;\n  root /srv/cafe;\n}\nserver {\n  listen 80;\n  server_name www.books.test;\n  root /srv/books;\n}")),
  ],
  "16.1-fix": [
    up("http-wrong-name", "asks-for-another-name"), checks(OLD1), on("board", "cat /srv/screen.txt", exactly("Today in the canteen: pea soup.")), on("board", `cat ${BOARD}`, exactly("# The page that the display shows\nurl=http://www.station.test/")),
    ...everywhere(["board", "web"], ["curl -v http://www.books.test", "curl http://www.cafe.test", "curl http://10.0.1.80", "curl -H Host:www.books.test http://10.0.1.80"]), checks(OLD1),
    sed("board", "www.station.test", "trains.station.test", BOARD), checks(OK1), sed("board", "trains", "lost", BOARD), checks(but(OLD1, "file-as-it-was")), sed("board", "lost", "trains", BOARD), checks(OK1), on("board", "cat /srv/screen.txt", exactly("10:15 Aberdeen, platform 3")),
  ],
  "16.1-more": [
    // Another site, a name that nobody knows, the address, no page at all, a name with a port, a changed web, and the display stopped.
    up("http-wrong-name", "asks-for-another-name"), on("board", `echo url=http://trains.station.test/ >> ${BOARD}`, NONE), checks(but(OLD1, "file-has-one-page")), on("board", `sed -i /trains/d ${BOARD}`, NONE), sed("board", "www.station", "lost.station", BOARD), checks(but(OLD1, "file-as-it-was")), sed("board", "lost.station", "train.station", BOARD), checks(but(OLD1, "file-as-it-was")), on("board", "sleep 3; cat /srv/screen.txt", exactly("No page.")),
    sed("board", "train.station.test", "10.7.1.80", BOARD), checks(but(OLD1, "file-as-it-was")), sed("board", "http", "https", BOARD), checks(but(OLD1, "file-as-it-was", "file-has-a-page")),
    on("board", `echo url=http://trains.station.test:80/index.html > ${BOARD}`, NONE), checks(OK1), sed("web", "canteen.station.test", "www.station.test", `${CONF}/sites.conf`), reload("web"), checks(OK1),
    sed("web", "trains.station.test", "x.station.test", `${CONF}/sites.conf`), reload("web"), checks(but(OK1, "screen-shows-the-trains", "sites-as-they-were")), on("board", "kill $(cat /run/screen.pid)", NONE), checks(but(OK1, "screen-shows-the-trains", "sites-as-they-were", "display-asks")),
  ],
  "16.2": [
    up("http-four-layers"),
    on("web", `tcpdump -n -e -c 1 ${WEB}`, /[0-9a-f:]{17} > [0-9a-f:]{17}, ethertype IPv4 \(0x0800\), length 131: 10\.0\.1\.10\.\d+ > 10\.0\.2\.80\.80: Flags \[P\.\], seq \d+:\d+, ack \d+, win 64240, length 77: HTTP: GET \/ HTTP\/1\.1\n/),
    on("web", `tcpdump -n -A -c 1 ${WEB}`, /GET \/ HTTP\/1\.1\nHost: www\.shop\.test\nUser-Agent: curl\/7\.88\.1\nAccept: \*\/\*/),
    on("r1", `tcpdump -n -e -i eth0 -c 1 ${WEB}`, /length 131: 10\.0\.1\.10\.\d+ > 10\.0\.2\.80\.80: /), on("r1", `tcpdump -n -e -i eth1 -c 1 ${WEB}`, /length 131: 10\.0\.1\.10\.\d+ > 10\.0\.2\.80\.80: /), on("pc", "ip neigh", /^10\.0\.1\.1 dev eth0 lladdr [0-9a-f:]{17} \w+ *$/),
    // The sender's hardware address in web's frames is r1's.
    ["a=$(on r1 cat /sys/class/net/eth1/address); on web timeout 9 tcpdump -n -e -c 1 dst port 80 and greater 60 2>/dev/null | grep -c \"$a >\"", /^1$/],
  ],
  "16.2-fix": [
    up("http-page-not-loading", "listens-at-8080"), checks(OLD2), on("pc", "ping -c 1 www.school.test", "1 received"), on("pc", "ip neigh", /10\.7\.1\.1 dev eth0 lladdr/), on("pc", "curl http://www.school.test", FAILED("www.school.test", 80)),
    on("web", "ss -ltn", /LISTEN +0 +\d+ +0\.0\.0\.0:8080 +0\.0\.0\.0:\* *$/), on("web", `cat ${SCHOOL}`, exactly("server {\n  listen 8080;\n  server_name www.school.test;\n  root /srv/www;\n}")),
    ...everywhere(["pc", "r1", "web"], [`tcpdump -n -e -c 1 ${WEB}`, `tcpdump -n -A -c 1 ${WEB}`, `tcpdump -n -e -i eth0 -c 1 ${WEB}`, `tcpdump -n -e -i eth1 -c 1 ${WEB}`, "ip neigh"]), checks(OLD2),
    sed("web", "8080", "80", SCHOOL), checks(but(OLD2, "file-has-80")), reload("web"), checks(OK2), curl("pc", "http://www.school.test", "Welcome to the school."),
  ],
  "16.2-more": [
    // Only for web itself, a word that is no port, nginx stopped, two ports, and a reload with broken settings.
    up("http-page-not-loading", "listens-at-8080"), sed("web", "8080", "127.0.0.1:80", SCHOOL), reload("web"), checks(OLD2), sed("web", "127.0.0.1:80", "eighty", SCHOOL), checks(but(OLD2, "file-is-right")), on("web", "nginx -t", /\[emerg\].*school\.conf:2/),
    sed("web", "eighty", "80", SCHOOL), kill("web"), checks(but(OLD2, "file-has-80", "a-web-server-runs")), start("web"), checks(OK2),
    // The settings emptied: nginx runs, and listens nowhere.
    empty("web", SCHOOL), reload("web"), checks(but(OK2, "pc-gets-the-page", "web-listens-at-80", "file-has-80", "settings-are-there")),
  ],
  "16.3": [
    up("tls-impostor"), on("pc", "curl https://www.bank.test", SELF), curl("pc", "-k https://www.bank.test", "Welcome to the bank. Please send us your password."), on("pc", "echo nameserver 10.0.1.53 > /etc/resolv.conf", NONE), curl("pc", "https://www.bank.test", "Welcome to the bank."),
    on("pc", "echo | openssl s_client -connect www.bank.test:443", /\nCertificate chain\n 0 s:CN = www\.bank\.test\n   i:CN = Harbour Issuing\n[^]*\n 1 s:CN = Harbour Issuing\n   i:CN = Harbour Root\n[^]*Verify return code: 0 \(ok\)/),
    on("pc", "curl -v https://www.bank.test 2>&1 | grep -E \"^\\*  ?(subj|start|exp|iss|SSL cert)\"", /^\*  subject: CN=www\.bank\.test\n\*  start date: .*\n\*  expire date: .*\n\*  subjectAltName: host .* matched cert's .*\n\*  issuer: CN=Harbour Issuing\n\*  SSL certificate verify ok\.$/),
    on("thief", `openssl x509 -noout -subject -issuer -in ${TLS}/mine.crt`, exactly("subject=CN = www.bank.test\nissuer=CN = www.bank.test")),
  ],
  "16.3-fix": [
    up("tls-wrong-certificate", "sends-the-test-certificate"), checks(OLD3), on("pc", "curl https://www.shop.test", SELF), on("web", `ls ${TLS}`, /^mail\.crt +shop\.key +test\.crt +www\.crt$/), on("web", `openssl x509 -noout -subject -issuer -in ${TLS}/test.crt`, exactly("subject=CN = www.shop.test\nissuer=CN = www.shop.test")),
    on("web", `openssl x509 -noout -subject -issuer -in ${TLS}/www.crt`, exactly("subject=CN = www.shop.test\nissuer=CN = Harbour Issuing")), on("web", `openssl x509 -noout -subject -issuer -in ${TLS}/mail.crt`, exactly("subject=CN = mail.shop.test\nissuer=CN = Harbour Issuing")),
    ...everywhere(["pc", "web"], ["curl https://www.bank.test", "curl -k https://www.bank.test", "echo nameserver 10.0.1.53 > /etc/resolv.conf", "echo | openssl s_client -connect www.bank.test:443"]), checks(OLD3),
    sed("web", "test.crt", "www.crt", SHOP), checks(but(OLD3, "file-names-test", "file-names-www")), reload("web"), checks(OK3), curl("pc", "https://www.shop.test", "Welcome to the shop."),
  ],
  "16.3-more": [
    // The certificate for mail, a file that is not there, test.crt on the pc's list, nginx stopped.
    up("tls-wrong-certificate", "sends-the-test-certificate"), sed("web", "test.crt", "mail.crt", SHOP), reload("web"), checks(but(OLD3, "file-names-test", "file-names-mail")), on("pc", "curl https://www.shop.test", NAME("www.shop.test")),
    sed("web", "mail.crt", "wwww.crt", SHOP), checks(but(OLD3, "file-names-test", "settings-are-right")), on("web", "nginx -t", /cannot load certificate "\/etc\/nginx\/tls\/wwww\.crt"/), sed("web", "wwww.crt", "www.crt", SHOP), kill("web"), checks(but(OK3, "pc-gets-the-page", "web-listens")), start("web"), checks(OK3),
    up("tls-wrong-certificate", "sends-the-test-certificate"), on("web", `cp ${TLS}/www.crt ${TLS}/test.crt`, NONE), checks(but(OLD3, "test-signs-itself")), reload("web"), checks(but(OLD3, "pc-gets-the-page", "test-signs-itself")), sed("web", "test.crt", "www.crt", SHOP), reload("web"), checks(but(OK3, "test-signs-itself")),
    on("pc", "echo x >> /etc/ssl/certs/ca-certificates.crt", NONE), checks(but(OK3, "pc-trusts-only-the-ca", "test-signs-itself")), empty("web", SHOP), reload("web"), checks(but(OK3, "test-signs-itself", "pc-gets-the-page", "pc-trusts-only-the-ca", "web-listens", "settings-are-there", "file-names-www")),
  ],
  "16.4": [
    up("tls-other-name"), on("pc", "curl https://museum.test", NAME("museum.test")), curl("pc", "https://www.museum.test", "Welcome to the museum."), request("web", "web", ["museum.test", "www.museum.test"], `${TLS}/web.csr`), signs("web", `${TLS}/web.csr`, `${TLS}/web.crt`, "museum.test"), reload("web"),
    curl("pc", "https://museum.test", "Welcome to the museum."), curl("pc", "https://www.museum.test", "Welcome to the museum."), on("web", `openssl x509 -noout -ext subjectAltName,basicConstraints -in ${TLS}/web.crt`, /DNS:museum\.test, DNS:www\.museum\.test/),
    // The chain without the CA between: the other error for a signature.
    on("pc", "cp /etc/ssl/certs/ca-certificates.crt /tmp/keep; cat /var/lib/lab-ca/issuing.crt > /tmp/other; curl --cacert /tmp/other --capath /tmp https://museum.test", first("curl: (60) SSL certificate problem: unable to get local issuer certificate")),
  ],
  "16.4-fix": [
    up("tls-ended", "certificate-has-ended"), checks(OLD4), on("pc", "curl https://tickets.zoo.test", LATE), on("web", `openssl x509 -noout -subject -issuer -dates -in ${TLS}/tickets.crt`, exactly("subject=CN = tickets.zoo.test\nissuer=CN = Harbour Root\nnotBefore=Jan  1 00:00:00 2025 GMT\nnotAfter=Apr  1 00:00:00 2025 GMT")), on("web", "date", /UTC 20\d\d$/),
    ...everywhere(["pc", "web"], ["curl https://museum.test", `openssl req -new -key ${TLS}/web.key -subj /CN=museum.test -addext subjectAltName=DNS:museum.test,DNS:www.museum.test -out ${TLS}/web.csr`, `openssl x509 -req -in ${TLS}/web.csr -CA /ca/ca.crt -CAkey /ca/ca.key -copy_extensions copy -days 90 -out ${TLS}/web.crt`, "nginx -s reload"]), checks(OLD4),
    signs("web", `${TLS}/tickets.csr`, `${TLS}/tickets.crt`, "tickets.zoo.test"), checks(but(OLD4, "file-has-days-left")), reload("web"), checks(OK4), curl("pc", "https://tickets.zoo.test", "Two tickets for the zoo?"),
  ],
  "16.4-more": [
    // No names, another name, a certificate that signs itself, no certificate, nginx stopped.
    up("tls-ended", "certificate-has-ended"), signs("web", `${TLS}/tickets.csr`, `${TLS}/tickets.crt`, "tickets.zoo.test", "-days 90"), checks(but(OLD4, "file-has-days-left", "file-has-the-name")), reload("web"), checks(but(OK4, "file-has-the-name", "sent-with-the-name")),
    // Then a good file that nginx has not read yet: the page comes, and what web sends has no name.
    signs("web", `${TLS}/tickets.csr`, `${TLS}/tickets.crt`, "tickets.zoo.test"), curl("pc", "https://tickets.zoo.test", "Two tickets for the zoo?"), checks(but(OK4, "sent-with-the-name")), reload("web"), checks(OK4),
    request("web", "tickets", ["zoo.test"], "/run/zoo.csr"), signs("web", "/run/zoo.csr", `${TLS}/tickets.crt`, "zoo.test"), reload("web"), checks(but(OLD4, "file-has-days-left", "file-has-the-name", "sent-with-the-name")),
    on("web", `openssl req -x509 -key ${TLS}/tickets.key -subj /CN=tickets.zoo.test -addext subjectAltName=DNS:tickets.zoo.test -days 90 -out ${TLS}/tickets.crt`, NONE), reload("web"), checks(but(OK4, "pc-gets-the-page", "file-is-signed")),
    on("web", `cat ${TLS}/tickets.csr > ${TLS}/tickets.crt`, NONE), checks(but(OK4, "pc-gets-the-page", "file-is-a-certificate", "file-has-days-left", "file-has-the-name", "file-is-signed")), signs("web", `${TLS}/tickets.csr`, `${TLS}/tickets.crt`, "tickets.zoo.test"), kill("web"), checks(but(OK4, "pc-gets-the-page", "web-listens", "sent-with-the-name")), start("web"), checks(OK4),
    // The request overwritten with the certificate.
    up("tls-ended", "certificate-has-ended"), signs("web", `${TLS}/tickets.csr`, `${TLS}/tickets.csr`, "tickets.zoo.test"), checks(but(OLD4, "request-is-there")),
    // A new request without the name, the key overwritten, another file in the settings, and the clock.
    up("tls-ended", "certificate-has-ended"), on("web", `openssl req -new -key ${TLS}/tickets.key -subj /CN=tickets.zoo.test -out ${TLS}/tickets.csr`, NONE), signs("web", `${TLS}/tickets.csr`, `${TLS}/tickets.crt`, "tickets.zoo.test"), reload("web"), checks(but(OK4, "file-has-the-name", "sent-with-the-name", "request-is-there")),
    up("tls-ended", "certificate-has-ended"), signs("web", `${TLS}/tickets.csr`, `${TLS}/new.crt`, "tickets.zoo.test"), sed("web", "tickets.crt", "new.crt", `${CONF}/tickets.conf`), checks(but(OLD4, "settings-name-the-file")), reload("web"), checks(but(OLD4, "pc-gets-the-page", "settings-name-the-file")),
    on("web", `cp ${TLS}/tickets.crt ${TLS}/tickets.key`, NONE), checks(but(OLD4, "pc-gets-the-page", "settings-name-the-file", "request-is-there", "file-is-a-certificate")),
    ["t=$(date +%s); on web date -s 2025-03-01 >/dev/null; on pc curl https://tickets.zoo.test; LAB_TIMEOUT_SCALE=2 lab-check clock-is-right; date -s @$t >/dev/null; LAB_TIMEOUT_SCALE=2 lab-check clock-is-right", /certificate is not yet valid[^]*clock-is-right=fail\nLAB-CHECK clock-is-right=pass/],
  ],
  "16.5": [
    up("proxy-two-servers"), curl("visitor", "http://www.shop.test", "Hello, 10.0.1.1. This is web-1."), curl("visitor", "http://www.shop.test", "Hello, 10.0.1.1. This is web-2."), curl("visitor", "http://www.shop.test", "Hello, 10.0.1.1. This is web-1."),
    on("web-1", "cat /var/log/nginx/access.log", exactly("10.0.1.1 \"GET / HTTP/1.0\" 200\n10.0.1.1 \"GET / HTTP/1.0\" 200")), on("proxy", "cat /var/log/nginx/access.log", exactly(Array(3).fill("203.0.113.50 \"GET / HTTP/1.1\" 200").join("\n"))),
    on("proxy", `cat ${CONF}/proxy.conf`, exactly("upstream shop {\n  server 10.0.1.81 max_fails=0;\n  server 10.0.1.82 max_fails=0;\n}\nserver {\n  listen 80;\n  server_name www.shop.test;\n  location / {\n    proxy_pass http://shop;\n    proxy_next_upstream off;\n    proxy_set_header Host $host;\n    proxy_set_header X-Forwarded-For $remote_addr;\n  }\n}")),
    [`(sleep 1; for i in 1 2; do on visitor curl -s http://www.shop.test; done >/dev/null) & on web-1 timeout 9 tcpdump -n -A -c 1 dst port 80 and greater 100`, /GET \/ HTTP\/1\.0\nHost: www\.shop\.test\nX-Forwarded-For: 203\.0\.113\.50\nConnection: close\nUser-Agent: curl\/7\.88\.1\nAccept: \*\/\*/],
  ],
  "16.5-fix": [
    up("proxy-every-second", "one-server-is-off"), checks(OLD5), curl("visitor", "http://www.tickets.test", "Tickets for tonight, from web-1."), on("visitor", "curl http://www.tickets.test", /<title>502 Bad Gateway<\/title>[^]*nginx\/1\.22\.1/), curl("proxy", "http://10.7.1.81", "Tickets for tonight, from web-1."), on("proxy", "curl http://10.7.1.82", FAILED("10.7.1.82", 80)), on("web-2", "ss -ltn", /^State[^\n]*$/),
    ...everywhere(["visitor", "proxy", "web-1", "web-2"], ["curl http://www.shop.test", "cat /var/log/nginx/access.log", "cat /etc/nginx/conf.d/proxy.conf"]), checks(OLD5), start("web-2"), checks(OK5),
  ],
  "16.5-more": [
    // web-2 left out of the list, the proxy stopped, web-1 stopped.
    up("proxy-every-second", "one-server-is-off"), on("proxy", `sed -i /10.7.1.82/d ${CONF}/proxy.conf`, NONE), reload("proxy"), checks(but(OLD5, "every-request-is-answered", "proxy-names-both")),
    up("proxy-every-second", "one-server-is-off"), kill("proxy"), checks(but(OLD5, "proxy-listens")), start("proxy"), start("web-2"), checks(OK5), kill("web-1"), checks(but(OK5, "every-request-is-answered", "both-share-the-work", "web-1-answers")),
  ],
  "16.6": [
    up("proxy-only-way-out"), on("pc", "ping -c 1 203.0.113.80", exactly("ping: connect: Network is unreachable")), curl("pc", "http://www.news.test", "News: the bridge is open again."), on("pc", `cat ${RC}`, exactly("proxy = http://10.0.1.3:8080")),
    on("pc", "curl -v http://www.news.test", /\* Connected to 10\.0\.1\.3 \(10\.0\.1\.3\) port 8080 \(#0\)\n> GET http:\/\/www\.news\.test\/ HTTP\/1\.1\n> Host: www\.news\.test\n[^]*< Via: 1\.1 proxy \(tinyproxy\/1\.11\.1\)\n/), on("pc", "ip route", /^10\.0\.1\.0\/24 dev eth0 [^\n]*$/),
    on("web", "cat /var/log/nginx/access.log", exactly("203.0.113.3 \"GET / HTTP/1.1\" 200\n203.0.113.3 \"GET / HTTP/1.1\" 200")), curl("pc", "https://www.news.test", "News: the bridge is open again."),
    on("pc", "curl -v https://www.news.test", /> CONNECT www\.news\.test:443 HTTP\/1\.1\n[^]*< HTTP\/1\.0 200 Connection established\n[^]*issuer: CN=Harbour Issuing/), on("pc", "env https_proxy=http://10.0.1.3:8080 curl -q https://www.news.test", exactly("News: the bridge is open again.")),
  ],
  "16.6-fix": [
    up("proxy-for-everything", "no-exception"), checks(OLD6), curl("pc", "http://files.office.test", "500 Unable to connect. Tinyproxy was unable to connect to the remote web server.\nThis answer is from tinyproxy, and not from a web server."), on("pc", "curl -v http://files.office.test", /Connected to 10\.7\.1\.3 [^]*< HTTP\/1\.1 500 Unable to connect\n< Server: tinyproxy\/1\.11\.1\n/),
    on("pc", `cat ${RC}`, exactly("proxy = http://10.7.1.3:8080")), on("pc", "ping -c 1 files.office.test", "1 received"), curl("pc", "http://www.weather.test", "Tomorrow: rain."),
    ...everywhere(["pc", "files", "proxy", "web"], ["ping -c 1 203.0.113.80", "curl http://www.news.test", "curl -v http://www.news.test", "ip route", "cat /var/log/nginx/access.log"]), checks(OLD6),
    on("pc", `echo noproxy = files.office.test >> ${RC}`, NONE), checks(OK6), curl("pc", "http://files.office.test", "The files of the office."),
  ],
  "16.6-more": [
    // The proxy's line lost, everything without the proxy, another name, a name with a dot in front, and a mend on the proxy.
    up("proxy-for-everything", "no-exception"), on("pc", `echo noproxy = files.office.test > ${RC}`, NONE), checks(but(OK6, "pc-gets-the-weather", "file-names-the-proxy")), on("pc", `echo proxy = http://10.7.1.3:8080 > ${RC}; echo "noproxy = *" >> ${RC}`, NONE), checks(but(OK6, "pc-gets-the-weather")),
    on("pc", `echo proxy = http://10.7.1.3:8080 > ${RC}; echo noproxy = files >> ${RC}`, NONE), checks(but(OLD6, "file-has-an-exception")), on("pc", `echo proxy = http://10.7.1.3:8080 > ${RC}; echo noproxy = .office.test >> ${RC}`, NONE), checks(OK6),
    on("pc", `echo proxy = http://10.7.1.3:8080 > ${RC}`, NONE), on("proxy", "echo 10.7.1.80 files.office.test >> /etc/hosts", NONE), checks(but(OLD6, "pc-gets-the-files")), on("proxy", "pkill tinyproxy; sleep 1", NONE), checks(but(OLD6, "pc-gets-the-weather", "proxy-runs")),
  ],
  "16.7": [
    up("redirect-inside-address"), on("visitor", "curl -L http://203.0.113.2:8080", FAILED("10.0.1.80", 80)), on("visitor", "curl -v http://203.0.113.2:8080", /> GET \/ HTTP\/1\.1\n> Host: 203\.0\.113\.2:8080\n[^]*< HTTP\/1\.1 301 Moved Permanently\n[^]*< Location: http:\/\/10\.0\.1\.80\/flowers\/\n/),
    curl("visitor", "http://203.0.113.2:8080/flowers/", "Today: tulips."), on("r1", "nft list ruleset", "iifname \"eth1\" tcp dport 8080 dnat to 10.0.1.80:80"), on("web", `cat ${SHOP}`, "    return 301 http://10.0.1.80/flowers/;"), curl("web", "-L http://10.0.1.80", "Today: tulips."),
  ],
  "16.7-fix": [
    up("redirect-to-inside", "names-its-own-address"), checks(OLD7), on("visitor", "curl -L http://203.0.113.7:8080", FAILED("10.7.1.80", 80)), on("visitor", "curl -v http://203.0.113.7:8080", "< Location: http://10.7.1.80/tickets/"), on("web", `cat ${MUSEUM}`, "    return 301 http://10.7.1.80/tickets/;"),
    ...everywhere(["visitor", "r1", "web"], ["curl -L http://203.0.113.2:8080", "curl -v http://203.0.113.2:8080", "curl http://203.0.113.2:8080/flowers/", "nft list ruleset"]), checks(OLD7),
    sed("web", "10.7.1.80", "203.0.113.7:8080", MUSEUM), checks(but(OLD7, "file-names-the-inside")), reload("web"), checks(OK7), curl("visitor", "-L http://203.0.113.7:8080", "Tickets for the museum: 6 euros."),
  ],
  "16.7-more": [
    // nginx at another port, no port, another router's address, a path only, no redirect, a route on the visitor, a second forward.
    up("redirect-to-inside", "names-its-own-address"), sed("web", "80", "8080", MUSEUM), reload("web"), checks(but(OLD7, "start-page-sends-on", "web-answers", "sends-to-the-inside")),
    up("redirect-to-inside", "names-its-own-address"), sed("web", "10.7.1.80", "203.0.113.7", MUSEUM), reload("web"), checks(but(OK7, "visitor-gets-the-tickets", "sends-to-port-8080")), on("visitor", "curl -L http://203.0.113.7:8080", FAILED("203.0.113.7", 80)),
    sed("web", "203.0.113.7", "203.0.113.2:8080", MUSEUM), reload("web"), checks(but(OK7, "visitor-gets-the-tickets", "sends-to-r1", "sends-to-port-8080")), sed("web", "http:..203.0.113.2:8080", "", MUSEUM), reload("web"), checks(but(OK7, "visitor-gets-the-tickets", "sends-to-port-8080")),
    [`on web "sed -i 's/301.*/404;/' ${MUSEUM}"`, NONE], reload("web"), checks(but(OK7, "visitor-gets-the-tickets", "start-page-sends-on", "sends-to-r1", "sends-to-port-8080")),
    up("redirect-to-inside", "names-its-own-address"), on("visitor", "ip route add 10.7.1.0/24 via 203.0.113.7", NONE), checks(but(OLD7, "visitor-gets-the-tickets", "visitor-as-it-was")), kill("web"), checks(but(OLD7, "visitor-as-it-was", "start-page-sends-on", "web-answers", "a-web-server-runs", "sends-to-the-inside")), start("web"),
    on("visitor", "ip route del 10.7.1.0/24", NONE), on("r1", "nft add rule ip nat prerouting iifname eth1 tcp dport 80 dnat to 10.7.1.80:80", NONE), checks(but(OLD7, "r1-as-it-was")), empty("web", MUSEUM), reload("web"), checks(but(OLD7, "r1-as-it-was", "start-page-sends-on", "web-answers", "settings-are-there", "sends-to-the-inside", "file-names-the-inside")),
  ],
  "16-task": [
    up("tls-own-ca", "no-certificate-yet"), checks(OLD8), on("pc", "curl https://www.club.test", FAILED("www.club.test", 443)), on("web", "nginx", /cannot load certificate "\/etc\/nginx\/tls\/www\.crt"/),
    cakey, checks(but(OLD8, "ca-has-a-key")), cacert, checks(but(OLD8, "ca-has-a-key", "ca-has-a-certificate")), stick[0], checks(but(OLD8, "ca-has-a-key", "ca-has-a-certificate", "a-request-is-there")), stick[1],
    checks(but(OLD8, "ca-has-a-key", "ca-has-a-certificate", "a-request-is-there", "a-certificate-is-there")), brings, checks(but(OK8, "pc-gets-the-page", "ca-signed-it", "sent-with-the-name", "web-listens", "pc-trusts-the-ca")), start("web"), checks(but(OK8, "pc-gets-the-page", "pc-trusts-the-ca")), trust, checks(OK8),
    curl("pc", "https://www.club.test", "Welcome to the chess club."), on("web", `openssl x509 -noout -checkend 604800 -in ${TLS}/www.crt`, exactly("Certificate will not expire")),
  ],
  "16-task-more": [
    // A key on the stick, the web's key away, a new CA key later, a certificate that signs itself, names left out.
    up("tls-own-ca", "no-certificate-yet"), cakey, cacert, on("pc", "cp /ca/ca.key /stick/ca.key", NONE), checks(but(OLD8, "ca-key-stays", "ca-has-a-key", "ca-has-a-certificate")), on("pc", "rm /stick/ca.key", NONE),
    ...stick, brings, start("web"), trust, checks(OK8), cakey, checks(but(OK8, "ca-has-a-certificate")),
    on("web", `openssl req -x509 -key ${TLS}/www.key -subj /CN=www.club.test -addext subjectAltName=DNS:www.club.test -days 90 -out ${TLS}/www.crt`, NONE), reload("web"), on("web", `cp ${TLS}/www.crt /stick/self.crt`, NONE), on("pc", "cat /stick/self.crt >> /etc/ssl/certs/ca-certificates.crt", NONE), cacert, checks(but(OK8, "ca-signed-it", "pc-trusts-the-ca")),
    on("web", `mv ${TLS}/www.key /stick/www.key`, NONE), checks({...all(Object.keys(OLD8), false), "pc-gets-the-page": true, "ca-key-stays": true, "ca-has-a-key": true, "ca-has-a-certificate": true, "certificate-has-the-name": true, "sent-with-the-name": true, "settings-are-there": true, "web-listens": true}),
    // A certificate without the name, then a good one that nginx has not read.
    up("tls-own-ca", "no-certificate-yet"), cakey, cacert, trust, on("web", `openssl req -new -key ${TLS}/www.key -subj /CN=www.club.test -out /stick/www.csr`, NONE), stick[1], brings, start("web"), curl("pc", "https://www.club.test", "Welcome to the chess club."), checks(but(OK8, "certificate-has-the-name", "sent-with-the-name")),
    ...stick, brings, checks(but(OK8, "sent-with-the-name")), reload("web"), checks(OK8),
  ],
};
