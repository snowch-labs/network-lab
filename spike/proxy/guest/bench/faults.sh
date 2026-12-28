# Can the faults that the plan names be made in the guest, and does each show what the plan says?
. /root/pbench/lib.sh
conf() { on proxy "cat > /etc/nginx/nginx.conf; nginx -t 2>&1 | tail -1; nginx -s reload 2>/dev/null"; sleep 2; }
head='user www-data; pid /run/nginx.pid; error_log /var/log/nginx/error.log; events {} http { access_log off;'
code() { on visitor "curl -sk -o /dev/null -w '%{http_code}' $*"; }
# 1 a wrong file: the old configuration goes on
on proxy "cp /etc/nginx/nginx.conf /tmp/good; sed -i 's/listen 80;/listen 80/' /etc/nginx/nginx.conf"
say "broken file: $(on proxy 'nginx -t 2>&1 | head -1; nginx -s reload 2>&1 | tail -1' | tr '\n' ' ') then a visitor gets $(code http://$P/)"
# 2 names, the default site
echo "$head server { listen 80; server_name a.example; return 200 a; } server { listen 80; server_name b.example; return 200 b; } }" | conf
say "sites: a=$(on visitor "curl -s -H 'Host: a.example' $P") b=$(on visitor "curl -s -H 'Host: b.example' $P") unknown=$(on visitor "curl -s -H 'Host: c.example' $P")"
# 3 rate limit   4 cache   5 same server for one visitor
echo "$head limit_req_zone \$binary_remote_addr zone=z:1m rate=1r/s; proxy_cache_path /tmp/cache keys_zone=c:1m; upstream h { ip_hash; server 10.0.2.11; server 10.0.2.12; server 10.0.2.13; }
 server { listen 80; location /limit { limit_req zone=z; return 200 x; } location /limit2 { limit_req zone=z; proxy_pass http://h/; }
 location /cache { proxy_cache c; proxy_cache_valid 200 10s; add_header X-Cache \$upstream_cache_status; proxy_pass http://h/; } location /hash { proxy_pass http://h/; } } }" | conf
say "rate limit: $(for i in 1 2 3; do code http://$P/limit2; echo -n ' '; done)"
say "cache: $(for i in 1 2 3; do on visitor "curl -si http://$P/cache" | tr -d '\r' | awk '/^X-Cache/ {printf "%s ", $2}'; done)"
say "ip_hash: $(for i in 1 2 3 4 5; do on visitor "curl -s http://$P/hash" | awk '{printf "%s ", $3}'; done)"
# 6 a redirect loop: TLS ends at HAProxy, and nginx behind it redirects all plain requests to https
echo "$head server { listen 80; if (\$http_x_forwarded_proto != https) { return 301 https://\$host:444/; } return 200 ok; } }" | conf
on proxy "sed -i '/server web/d; s/option httpchk.*//; s/balance roundrobin/server self 127.0.0.1:80/' /etc/haproxy/haproxy.cfg; haproxy -f /etc/haproxy/haproxy.cfg -sf \$(cat /run/haproxy.pid)"; sleep 1
say "redirect loop: $(on visitor "curl -skL --max-redirs 5 https://shop.example:444/ -w '%{http_code}' 2>&1; echo exit \$?" | tail -1) $(on visitor "curl -sSkL --max-redirs 5 -o /dev/null https://shop.example:444/ 2>&1")"
on proxy "sed -i 's/server self/http-request set-header X-Forwarded-Proto https\n  &/' /etc/haproxy/haproxy.cfg; haproxy -f /etc/haproxy/haproxy.cfg -sf \$(cat /run/haproxy.pid)"; sleep 1
say "redirect loop mended: $(on visitor "curl -skL https://shop.example:444/")"
# 7 a certificate that has expired, from a certificate authority of our own; then a renewed one
cd /tmp; ec="ec -pkeyopt ec_paramgen_curve:P-256 -nodes"
openssl req -x509 -newkey $ec -subj /CN=LabCA -days 3650 -keyout ca.key -out ca.crt 2>/dev/null
openssl req -newkey $ec -subj /CN=shop.example -keyout s.key -out s.csr 2>/dev/null; echo subjectAltName=DNS:shop.example > ext
issue() { openssl x509 -req -in s.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days $1 -extfile ext -out s.crt 2>&1 | tail -1; cat s.crt s.key > /etc/lab-tls/shop.pem; }
cp ca.crt /etc/lab-tls/ca.crt; echo "issue -1: $(issue -1)"
echo "$head server { listen 443 ssl; ssl_certificate /etc/lab-tls/shop.pem; ssl_certificate_key /etc/lab-tls/shop.pem; return 200 ok; } }" | conf
get() { on visitor "curl -sS --cacert /etc/lab-tls/ca.crt https://shop.example/ 2>&1" | head -1; }
say "expired: $(get)"; issue 30 >/dev/null; say "renewed, not reloaded: $(get)"; on proxy "nginx -s reload"; sleep 2; say "renewed and reloaded: $(get)"
say "guest clock: $(date)"
