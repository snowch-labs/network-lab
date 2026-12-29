// The practice page of Part 3 (docs/practice/find-the-fault.md): every fault in the guest, for first-network.mjs --steps. The
// firm is built once (before), and every section starts from there. What a section proves: practice.mjs.
import data from "../../../site/practice/find-the-fault-programs/practice-faults.mjs";
import { sectionsOf } from "./practice.mjs";
const OK = "1 received, 0% packet loss", LOST = /1 packets transmitted, 0 received,/, HOST = "Destination Host Unreachable", NET = "Destination Net Unreachable";
const SHOP = "Welcome to the bike shop.", RENTAL = "Rent a bike for a day: 12.00";
const ping = (host, to, want = OK) => [host, `ping -c 1 ${to}`, want], page = (url, want) => ["pc", `timeout 30 curl -v ${url} 2>&1`, want];
const HTTP = ["pc-opens-www", "pc-opens-rental"], PAGES = [...HTTP, "pc-opens-https"], ARRIVE = ["sales-arrive", "door-arrives"], WEB = ["web-gives-www", "web-gives-rental", "web-has-certificate"];
const FAR = ["till-reaches-the-store", "till-finds-names"];
const till = want => ["till", "timeout 20 nc -v -w 3 10.7.1.60 6002 </dev/null 2>&1", want], stock = want => ["store", "ss -ltnp", want], RULES = "nft -a list ruleset";
const NAMES = "/etc/dnsmasq.d/names.conf", SITES = "/etc/nginx/conf.d/sites.conf", again = ["ns", "pkill dnsmasq; sleep 1; dnsmasq"], settle = ["web", "sleep 2"];

const {look, sections: faults} = sectionsOf(data, Object.fromEntries(data.hintChecks.map(name => [name, true])), {
  "office-off": {
    shows: [ping("pc", "10.7.1.1", HOST), ping("pc", "10.7.1.60"), ["r1", "ip link", /eth0@if\d+: <BROADCAST,MULTICAST> /]],
    wrong: [{run: [["r1", "ip link set eth1 down"], ["r1", "ip link set eth1 up"], ["r1", "ip link set eth0 up"]], fails: ["sales-arrive", ...PAGES, ...FAR, "r1-route"]}],
    other: [["r1", "ip link set dev eth0 up"], ["r1", "ip addr replace 10.7.1.1/24 dev eth0"]],
  },
  "store-old-entry": {
    shows: [ping("store", "10.7.1.1", LOST), ping("store", "10.7.1.10"), ["store", "ip neigh", /10\.7\.1\.1 dev eth0 lladdr 5a:10:c4:3e:07:b1 PERMANENT/], ["store", "timeout 20 tcpdump -n -c 1 tcp port 6002 2>/dev/null", /10\.7\.3\.20.*Flags \[S/]],
    wrong: [{run: [["store", "ip route replace default via 10.7.1.53"]], fails: ["sales-arrive", "till-reaches-the-store", "store-route", "store-neighbour"]}],
    other: [["store", "ip link set eth0 down"], ["store", "ip link set eth0 up"], ["store", "ip route add default via 10.7.1.1"]],
  },
  "r1-lost-route": {
    shows: [["pc", "ping -c 1 10.7.3.80", new RegExp(`From 10\\.7\\.1\\.1 icmp_seq=1 ${NET}`)], ["r1", "ip route", /^(?![^]*10\.7\.3\.)/]],
    wrong: [{run: [["r1", "ip route add 10.7.3.80 via 10.7.2.2"]], fails: ["sales-arrive", ...FAR, "r1-route"], slip: 0}],
    other: [["r1", "ip route add default via 10.7.2.2"]],
  },
  "r2-keeps": {
    shows: [ping("pc", "10.7.2.2"), ping("pc", "10.7.3.1"), ping("pc", "10.7.3.80", LOST), ["r2", "sysctl net.ipv4.ip_forward", "net.ipv4.ip_forward = 0"]],
    wrong: [{run: [["r1", "sysctl -w net.ipv4.ip_forward=1"]], fails: [...ARRIVE, ...PAGES, ...FAR, "r2-forwarding"]}],
    other: [["r2", "sysctl -w net.ipv4.conf.all.forwarding=1"]],
  },
  "sales-rule": {
    came: {"r1-rules": false},
    shows: [["pc", "timeout 10 nc -v -w 2 10.7.1.60 6002 </dev/null 2>&1", "succeeded!"], till(/timed out/), stock(/:6002 [^\n]*"stock"/), ["r1", RULES, "udp dport 6002 accept"]],
    wrong: [{run: [["r1", "nft add rule ip shield transit ip saddr 10.7.3.20 accept"]], hints: {"r1-rules": false}, fails: ["books-are-closed"], slip: 0},
      {run: [["r1", "nft delete table ip shield"]], hints: {"r1-rules": false}, fails: ["books-are-closed", "web-gets-no-books", "r1-protects", "r1-lets-answers-in"], slip: 1}],
    other: [["r1", "nft insert rule ip shield transit tcp dport 6002 accept"]],
  },
  "web-refused": {
    came: {"r1-rules": false},
    shows: [page("http://www.bikes.test", "Connection refused"), page("https://www.bikes.test", SHOP), ["till", "curl http://10.7.3.80", SHOP], ["web", "ss -ltnp", /:80 [^\n]*"nginx"/], ["r1", RULES, /policy drop;[^\n]*\n\s*tcp dport 80 reject/]],
    number: ["r1", RULES, "sed -n 's/.*dport 80 reject.* handle //p'"],
    wrong: [{run: [["web", "nginx -s reload"]], hints: {"r1-rules": false}, fails: HTTP}],
    other: [["r1", "nft insert rule ip shield transit tcp dport 80 accept"]],
  },
  "no-record": {
    came: {"names-file-has-rental": false},
    shows: [page("http://rental.bikes.test", "Could not resolve host"), ["pc", "dig rental.bikes.test", "status: NXDOMAIN"], ["ns", `cat ${NAMES}`, /^(?![^]*rental)/]],
    wrong: [{run: [["ns", `echo host-record=rental.bikes.test,10.7.3.80 >> ${NAMES}`]], fails: ["pc-opens-rental", "ns-knows-rental"], slip: 0},
      {run: [["ns", `echo host-record=rental.bikes.test,10.7.3.80 >> ${NAMES}`], ["ns", "pkill dnsmasq"]], hints: {"ns-runs": false}, fails: [...PAGES, "till-finds-names", "ns-listens", "ns-answers-itself"], slip: 1}],
    other: [["ns", `echo address=/rental.bikes.test/10.7.3.80 >> ${NAMES}`], again],
  },
  "web-stopped": {
    came: {"nginx-runs": false},
    shows: [page("http://www.bikes.test", "Connection refused"), ping("pc", "10.7.3.80"), ["web", "ss -ltnp", /^(?![^]*:80 )/]],
    wrong: [{run: [["web", "httpd -h /srv/www"]], hints: {"nginx-runs": false}, fails: ["pc-opens-rental", "pc-opens-https", "web-gives-rental", "web-has-certificate"], slip: 0}],
    other: [["web", "nginx -t"], ["web", "nginx; sleep 1; nginx -s reload"]],
  },
  "names-for-itself": {
    came: {"names-file-has-the-office": false},
    shows: [page("http://www.bikes.test", "Could not resolve host"), ["pc", "dig www.bikes.test", "connection refused"], ["ns", "dig +short www.bikes.test", "10.7.3.80"], ["ns", "ss -lunp", /^(?=[^]*127\.0\.0\.1:53 [^\n]*"dnsmasq")(?![^]*10\.7\.1\.53:53 )/]],
    wrong: [{run: [["ns", `sed -i s/127.0.0.1/127.0.0.1,10.7.1.53/ ${NAMES}`]], fails: [...PAGES, "till-finds-names", "ns-listens"], slip: 0},
      {run: [["ns", `sed -i s/127.0.0.1/10.7.1.53/ ${NAMES}`], again], fails: ["ns-answers-itself"], slip: 2}],
    other: [["ns", `echo listen-address=10.7.1.53 >> ${NAMES}`], again],
  },
  "stock-port": {
    came: {"stock-file-right": false, "stock-at-6002": false},
    shows: [till("Connection refused"), stock(/:6020 [^\n]*"stock"/)],
    wrong: [{run: [["store", "sed -i s/6020/6002/ /etc/stock/stock.conf"]], hints: {"stock-at-6002": false}, fails: ["sales-arrive", "stock-takes-sales"], slip: 0},
      {run: [["r1", "nft add rule ip shield transit tcp dport 6020 accept"]], hints: {"r1-rules": false, "stock-at-6002": false, "stock-file-right": false}, fails: ["sales-arrive", "stock-takes-sales"]}],
    other: [["store", "echo port=6002 > /etc/stock/stock.conf"], ["store", "pkill stock"]],
  },
  "stock-hangs": {
    shows: [till("succeeded!"), ["store", "sleep 3; ss -tanp", /^\S+ +[1-9]\d* +0 +10\.7\.1\.60:6002 [^\n]*"stock"/m]],
    wrong: [{run: [["store", "pkill door"]], fails: ["sales-arrive", "stock-takes-sales"]}],
    other: [["store", "kill $(pgrep -xo stock); pkill stock"]],
  },
  "rental-port": {
    came: {"rental-and-nginx-agree": false},
    shows: [page("http://rental.bikes.test", "502 Bad Gateway"), ["web", "ss -ltnp", /:8001 [^\n]*"rental"/], ["web", `cat ${SITES}`, "proxy_pass http://127.0.0.1:8000;"]],
    wrong: [{run: [["web", "sed -i s/8001/8000/ /etc/rental/rental.conf"]], fails: ["pc-opens-rental", "web-gives-rental"], slip: 0}],
    other: [["web", `sed -i s/:8000/:8001/ ${SITES}`], ["web", "nginx -s reload"], settle],
  },
  "other-site": {
    came: {"sites-name-rental": false},
    shows: [page("http://rental.bikes.test", SHOP), ["web", `cat ${SITES}`, "server_name rentals.bikes.test;"]],
    wrong: [{run: [["web", `sed -i s/rentals.bikes/rental.bikes/ ${SITES}`]], fails: ["pc-opens-rental", "web-gives-rental"], slip: 0},
      {run: [["web", `sed -i s/rentals.bikes.test.// ${SITES}`]], hints: {"nginx-can-read": false, "sites-name-rental": false}, fails: ["pc-opens-rental", "web-gives-rental"], slip: 1}],
    other: [["web", `sed -i s/rentals.bikes.test/rental.bikes.test/ ${SITES}`], ["web", "pkill nginx; sleep 1; nginx"]],
  },
  "test-certificate": {
    came: {"sites-name-www-crt": false},
    shows: [page("https://www.bikes.test", "self-signed certificate"), page("http://www.bikes.test", SHOP), ["web", "ls /etc/nginx/tls", /test\.crt\s+web\.key\s+www\.crt/], ["web", "openssl x509 -noout -subject -issuer -in /etc/nginx/tls/www.crt", /issuer=CN = Harbour Issuing/]],
    wrong: [{run: [["web", `sed -i s/test.crt/www.crt/ ${SITES}`]], fails: ["pc-opens-https", "web-has-certificate"], slip: 0},
      {run: [["pc", "echo insecure > /root/.curlrc"]], hints: {"sites-name-www-crt": false}, fails: ["web-has-certificate"], slip: 1}],
    other: [["web", "cp /etc/nginx/tls/www.crt /etc/nginx/tls/test.crt"], ["web", "nginx -s reload"], settle],
  },
});
export const before = [["lab-up practice-programs", "LAB-UP practice-programs"], ...look()];
export const sections = {
  ...faults,
  // Another fault after the learner has changed much: every host goes back to the plan.
  "back to the plan": [
    ...[["pc", "echo insecure > /root/.curlrc; ip link set eth0 down"], ["store", "pkill httpd; echo port=1 > /etc/stock/stock.conf; pkill stock; ip route del default"], ["r1", "nft flush ruleset; ip addr flush dev eth1"],
      ["till", "echo nameserver 10.7.3.80 > /etc/resolv.conf"], ["web", "pkill nginx; echo x > /etc/nginx/conf.d/more.conf; echo port=9 > /etc/rental/rental.conf"], ["ns", `pkill dnsmasq; echo > ${NAMES}`]].map(([host, command]) => [`on ${host} "${command}"`]),
    ["sh /root/scn/practice-programs/faults/as-planned.apply.sh", "applied"], ...look(), ["on pc ls /root/.curlrc; on web ls /etc/nginx/conf.d", /sites\.conf$/],
  ],
  "rebuild": [["lab-up practice-programs stock-hangs", "LAB-UP practice-programs stock-hangs"], ...look(data.faults.find(({key}) => key === "stock-hangs").bad)],
};
