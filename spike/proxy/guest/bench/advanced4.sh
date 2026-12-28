# A server that answers with errors, HTTP/2, and replacing one connection's server.
. /root/pbench/adv.sh
page="$webhead server { listen 80; return 200 \"hello from \$hostname\\n\"; } server { listen 8080 http2; return 200 \"hello from \$hostname\\n\"; } }"
webconf "$page"
on web2 "cat > /etc/web.conf; nginx -c /etc/web.conf -s reload" <<< "$webhead server { listen 80; return 500; } server { listen 8080 http2; return 200 \"hello from \$hostname\\n\"; } }" 2>/dev/null; sleep 1
haconf <<C
listen tcpcheck
  bind :80
$S3
listen asks
  bind :81
  option httpchk GET /
$S3
listen watched
  bind :82
  default-server observe layer7 error-limit 3 on-error mark-down inter 10s
$S3
C
sleep 7
for x in only-connects:80 asks-for-a-page:81 watches-answers:82; do say "web2 answers 500, the check ${x%:*}: $(for i in $(seq 21); do req ${x#*:}; [ $CODE = 200 ] && echo ${BODY##* } || echo $CODE; done | tally)"; done
mkdir -p /etc/lab-tls; cd /etc/lab-tls; openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -subj /CN=shop.example -days 30 -keyout k -out c 2>/dev/null; cat c k > p.pem
webconf "$webhead server { listen 80; listen 8443 ssl http2; ssl_certificate /etc/lab-tls/p.pem; ssl_certificate_key /etc/lab-tls/p.pem; return 200 \"hello from \$hostname\\n\"; } }"
haconf <<C
listen h2bytes
  bind :90
  mode tcp
  server web1 10.0.2.11:8443
  server web2 10.0.2.12:8443
  server web3 10.0.2.13:8443
listen h2requests
  bind :91 ssl crt /etc/lab-tls/p.pem alpn h2,http/1.1
$S3
C
for x in passes-on-bytes:90 reads-requests:91; do u=https://$P:${x#*:}; for k in 1 2; do
  say "http/2, six requests, ${x%:*}: $(on visitor "curl -skS -w '%{http_version}/%{num_connects} ' $u/1 $u/2 $u/3 $u/4 $u/5 $u/6 2>&1" | tr '\n' ' ')"; done; done
