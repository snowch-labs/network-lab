// Every command that lessons 16.8 and 16.9 of docs/chapters/http-tls.md quote, and each state that their hints name. The other lessons of
// the chapter are in http-tls-steps.mjs. This file is its own, because only these pages load lab-ws and lab-live (site/ws-tools):
//   node bench/first-network.mjs --steps ./websocket-steps.mjs
export const tools = "ws-tools";
const CONF = "/etc/nginx/conf.d/proxy.conf", LIVE = "/etc/live/live.conf";
const all = names => "lab-check " + names;
// The result of a Check: the names that must fail, and all others pass.
const fails = (...names) => new RegExp(`^${names.map(name => `(?=.* ${name}=fail)`).join("")}LAB-CHECK(?: (?:${names.map(name => `${name}=fail`).concat("[a-z0-9-]+=pass").join("|")}))+$`);
const FERRY = all("visitor-gets-the-times visitor-gets-the-page web-as-it-was settings-are-right settings-are-there proxy-listens file-has-upgrade file-has-connection file-has-version");
const BIDS = all("pc-hears-the-next-bid ping-leaves-room gate-as-it-was pc-as-it-was auction-as-it-was proxy-names-web pc-gets-the-page web-sends-pings proxy-is-patient");
const RELOAD = "nginx -s reload; sleep 1", ferry = fault => [`lab-up ws-behind-a-proxy${fault ? " no-switch" : ""}`, "LAB-UP"], auction = ["lab-up ws-auction no-pings", "LAB-UP"];
const OFF = ["visitor-gets-the-times", "file-has-upgrade", "file-has-connection", "file-has-version"];
const PROXY = "on proxy", set = (from, to) => [`${PROXY} 'sed -i s/${from}/${to}/ ${CONF}; ${RELOAD}'`, "signal process started"];
const NEXT = /^ +0 s  The old clock\. Who bids 40\?\n +(19|2\d) s  40 from the lady in red\.$/m;
export const sections = {
  "16.8-ex": [["lab-up ws-live-score", "LAB-UP"],
    ["on pc 'lab-ws -v -c 3 ws://www.match.test/live'", /^\* Connected to www\.match\.test, port 80\n> GET \/live HTTP\/1\.1\n> Host: www\.match\.test\n> Upgrade: websocket\n> Connection: Upgrade\n> Sec-WebSocket-Key: \S{24}\n> Sec-WebSocket-Version: 13\n> \n< HTTP\/1\.1 101 Switching Protocols\n< Upgrade: websocket\n< Connection: Upgrade\n< Sec-WebSocket-Accept: \S{28}\n< \n +0 s  Kick-off\. 0:0\n +2 s  Goal! 1:0\n +4 s  Goal! 1:1\n\* 3 messages: lab-ws says goodbye$/],
    ["on pc 'curl http://www.match.test'", "Aberdeen against Dundee. The score is at /live."],
    ["on pc 'curl -v http://www.match.test/live'", /< HTTP\/1\.1 426 Upgrade Required\n[^]*Only WebSocket here, and this request does not ask for one\./],
    ["on pc 'lab-ws -v -s Hello -c 4 ws://www.match.test/live'", /> message: Hello\n +0 s  Kick-off[^]*\n +6 s  A visitor says: Hello\n\* 4 messages/],
    ["on web 'cat /srv/site/live.txt'", /Goal! 1:1\nA visitor says: Hello$/],
    // The answer to the key of RFC 6455, section 1.3, and requests that are not whole.
    ["on pc 'curl -s -i -m 2 -H Upgrade:websocket -H Connection:Upgrade -H Sec-WebSocket-Version:13 -H Sec-WebSocket-Key:dGhlIHNhbXBsZSBub25jZQ== http://www.match.test/live | head -n 5'", "Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo="],
    ["on pc 'curl -s -i -H Upgrade:websocket -H Connection:Upgrade -H Sec-WebSocket-Version:8 -H Sec-WebSocket-Key:dGhlIHNhbXBsZSBub25jZQ== http://www.match.test/live'", "426 Upgrade Required"],
    ["on pc 'curl -s -i -H Upgrade:websocket -H Connection:Upgrade -H Sec-WebSocket-Version:13 http://www.match.test/live'", "400 Bad Request"],
    ["on pc 'curl -s -i http://www.match.test/prices'", "404 Not Found"],
    ["on pc 'lab-ws ws://www.match.test/prices'", "The answer is not 101, but 404 Not Found"],
    // A message longer than 125 bytes has another header.
    [`on pc 'lab-ws -s ${"x".repeat(180)} -c 5 ws://www.match.test/live'`, `A visitor says: ${"x".repeat(180)}`],
    ["on pc 'lab-ws -v -c 3 ws://www.match.test/live'", "Goal! 1:1\n* 3 messages"],
    ["on web 'pkill lab-live'"], ["on pc 'lab-ws ws://www.match.test/live'", "lab-ws: no connection to www.match.test, port 80: Connection refused"]],
  "16.8-fix": [ferry(), [FERRY, fails()], ferry(1), [FERRY, fails(...OFF)],
    ["on visitor 'curl http://www.ferry.test'", "Ferries to the islands. The next ones are at /live."],
    ["on visitor 'lab-ws -v ws://www.ferry.test/live'", /> Upgrade: websocket\n[^]*< HTTP\/1\.1 426 Upgrade Required\n< Server: nginx[^]*lab-ws: no WebSocket\. The answer is not 101, but 426 Upgrade Required\nOnly WebSocket here, and this request does not ask for one\.$/],
    ["on web 'cat /srv/site/request.txt'", /^GET \/live HTTP\/1\.0\nHost: www\.ferry\.test\nConnection: close\nSec-WebSocket-Key: \S+\nSec-WebSocket-Version: 13$/],
    [`${PROXY} 'cat ${CONF}'`, /#proxy_buffering off;\n +#client_max_body_size 5m;\n +#proxy_http_version 1\.1;\n +#proxy_set_header Upgrade \$http_upgrade;\n +#proxy_set_header Connection upgrade;/],
    // Commands of the example mend nothing.
    ["on visitor 'lab-ws -v -s Hello -c 4 ws://www.ferry.test/live'", "426"], [FERRY, fails(...OFF)],
    // Line by line, with the hint for each state.
    set("#proxy_http", "proxy_http"), [FERRY, fails("visitor-gets-the-times", "file-has-upgrade", "file-has-connection")], ["on visitor 'lab-ws ws://www.ferry.test/live'", "426 Upgrade Required"],
    set("#proxy_set_header.Upgrade", "proxy_set_header\\ Upgrade"), [FERRY, fails("visitor-gets-the-times", "file-has-connection")], ["on visitor 'lab-ws -v ws://www.ferry.test/live'", /400 Bad Request[^]*The line Connection of the request does not say Upgrade\./], ["on web 'cat /srv/site/request.txt'", "Connection: close"],
    set("#proxy_set", "proxy_set"), [FERRY, fails()], ["on visitor 'lab-ws -c 2 ws://www.ferry.test/live'", /^ +0 s  09:10 to Skye, on time\n +2 s  09:25 to Mull, 5 minutes late$/],
    ["on web 'cat /srv/site/request.txt'", /^GET \/live HTTP\/1\.1\n[^]*Upgrade: websocket\nConnection: upgrade\n/]],
  "16.8-other": [ferry(1), set("#proxy_set", "proxy_set"), [FERRY, fails("visitor-gets-the-times", "file-has-version")], ["on visitor 'lab-ws -v ws://www.ferry.test/live'", /400 Bad Request[^]*A WebSocket needs HTTP\/1\.1/],
    // The other lines alone, and the version with Connection.
    ferry(1), set("#proxy_set_header.Upgrade", "proxy_set_header\\ Upgrade"), [FERRY, fails("visitor-gets-the-times", "file-has-connection", "file-has-version")],
    ferry(1), set("#proxy_set_header.Connection", "proxy_set_header\\ Connection"), [FERRY, fails("visitor-gets-the-times", "file-has-upgrade", "file-has-version")],
    set("#proxy_http", "proxy_http"), [FERRY, fails("visitor-gets-the-times", "file-has-upgrade")]],
  "16.8-wrong": [
    // Everything on, and a file that nginx has not read yet.
    ferry(1), [`${PROXY} 'sed -i s/#// ${CONF}'`], [FERRY, fails("visitor-gets-the-times")], [`${PROXY} '${RELOAD}'`], [FERRY, fails()],
    // Wrong mends.
    ferry(1), [`${PROXY} 'sed -i s/#proxy/xproxy/ ${CONF}'`], [FERRY, fails(...OFF, "settings-are-right")], [`${PROXY} 'nginx -t'`, "unknown directive"],
    ferry(1), [`${PROXY} 'sed -i /proxy_pass/d ${CONF}; ${RELOAD}'`], [FERRY, fails(...OFF, "settings-are-there", "visitor-gets-the-page")],
    ferry(1), [`${PROXY} 'pkill nginx; sleep 1'`], [FERRY, fails(...OFF, "proxy-listens", "visitor-gets-the-page")], [`${PROXY} nginx`], [FERRY, fails(...OFF)],
    ferry(1), ["on web 'pkill lab-live'"], [FERRY, fails(...OFF, "web-as-it-was", "visitor-gets-the-page")]],
  "16.9-ex": [["lab-up ws-half-time", "LAB-UP"], ["on pc 'lab-ws wss://www.match.test/live'", /^ +0 s  Half-time\. 1:1\nlab-ws: the connection was cut after (9|10|11) s, without a goodbye$/],
    ["on pc 'curl http://www.match.test'", "Aberdeen against Dundee."], ["on pc 'curl https://www.match.test'", "Aberdeen against Dundee."], ["on pc 'curl -v https://www.match.test 2>&1 | grep CONNECT'", "> CONNECT www.match.test:443 HTTP/1.1"],
    ["on pc 'lab-ws -v ws://www.match.test/live'", /> CONNECT www\.match\.test:80 HTTP\/1\.1\n[^]*< HTTP\/1\.1 403 Access violation\n[^]*lab-ws: the proxy opens no tunnel to port 80: 403 Access violation$/],
    ["on pc 'lab-ws -v -p 4 -c 2 wss://www.match.test/live'", /> CONNECT www\.match\.test:443 HTTP\/1\.1\n[^]*< HTTP\/1\.0 200 Connection established\n[^]*\* TLS: the certificate is good for www\.match\.test\n[^]*> ping, after 4 s\n< pong, after 4 s\n[^]*\n +(29|3\d) s  The second half begins\.\n/]],
  // A client that sends its request to the proxy like one for a page, as curl does here: the proxy leaves out Upgrade. And a certificate that is not good.
  "16.9-more": [["lab-up ws-half-time", "LAB-UP"], ["on pc 'curl -s -i -m 5 -H Upgrade:websocket -H Connection:Upgrade -H Sec-WebSocket-Version:13 -H Sec-WebSocket-Key:dGhlIHNhbXBsZSBub25jZQ== http://www.match.test/live'", "426 Upgrade Required"],
    ["on web 'cat /srv/site/request.txt'", /^(?![^]*Upgrade: websocket)GET \/live/], ["on proxy 'cat /etc/tinyproxy/tinyproxy.conf'", /^Port 8080\nConnectPort 443\nTimeout 10\n/],
    ["on pc 'cp /etc/ssl/certs/ca-certificates.crt /tmp/list; : > /etc/ssl/certs/ca-certificates.crt; lab-ws wss://www.match.test/live; cat /tmp/list > /etc/ssl/certs/ca-certificates.crt'", "lab-ws: the certificate is not good:"],
    ["free -m"]],
  "16.9-fix": [auction, [BIDS, fails("pc-hears-the-next-bid", "ping-leaves-room", "web-sends-pings", "proxy-is-patient")], ["on pc 'lab-ws wss://www.auction.test/live'", /^ +0 s  The old clock\. Who bids 40\?\nlab-ws: the connection was cut after (9|10|11) s, without a goodbye$/],
    [`on web 'cat ${LIVE}'`, /^pause=20\nping=0$/], [`${PROXY} 'cat ${CONF}'`, "proxy_read_timeout 10s;"],
    [`on web 'sed -i s/ping=0/ping=3/ ${LIVE}'`], ["on pc 'lab-ws -c 2 wss://www.auction.test/live'", NEXT], [BIDS, fails("proxy-is-patient")]],
  "16.9-limit": [auction, set("10s", "1h"), ["on pc 'lab-ws wss://www.auction.test/live'", /cut after (9|10|11) s/], [BIDS, fails("pc-hears-the-next-bid", "ping-leaves-room", "web-sends-pings")],
    [`on web 'sed -i s/ping=0/ping=15/ ${LIVE}'`], [BIDS, fails("pc-hears-the-next-bid", "ping-leaves-room")], [`on web 'sed -i s/ping=15/ping=8/ ${LIVE}'`], [BIDS, fails()]],
  "16.9-other": [auction, ["on gate 'sed -i s/Timeout.10/Timeout\\ 60/ /etc/tinyproxy/tinyproxy.conf; pkill tinyproxy; sleep 1; tinyproxy -c /etc/tinyproxy/tinyproxy.conf'"], [BIDS, fails("pc-hears-the-next-bid", "ping-leaves-room", "web-sends-pings", "proxy-is-patient", "gate-as-it-was")],
    // One more line on gate, and a longer limit on proxy: the bid comes, and Check does not take it.
    auction, ["on gate 'echo Timeout 60 >> /etc/tinyproxy/tinyproxy.conf; pkill tinyproxy; sleep 1; tinyproxy -c /etc/tinyproxy/tinyproxy.conf'"], set("10s", "1h"), [BIDS, fails("ping-leaves-room", "web-sends-pings", "gate-as-it-was")]],
  "16.9-faster": [
    // The auction goes faster: the second line comes, and Check does not take it.
    auction, [`on web 'sed -i s/pause=20/pause=2/ ${LIVE}'`], [BIDS, fails("ping-leaves-room", "web-sends-pings", "proxy-is-patient", "auction-as-it-was")],
    auction, [`on web 'echo pause=2 >> ${LIVE}; sed -i s/ping=0/ping=3/ ${LIVE}'`], [BIDS, fails("proxy-is-patient", "auction-as-it-was")],
    // The address of web changed with the time, and nginx still has the old one.
    auction, [`${PROXY} 'sed -i s/10/60/ ${CONF}'`], [`on web 'sed -i s/ping=0/ping=3/ ${LIVE}'`], [BIDS, fails("proxy-names-web")],
    auction, [`${PROXY} 'pkill nginx'`], [BIDS, fails("pc-hears-the-next-bid", "ping-leaves-room", "web-sends-pings", "proxy-is-patient", "pc-gets-the-page")]],
};
