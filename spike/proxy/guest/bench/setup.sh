# Certificates and memory as each program starts. Runs once, on a guest with proxy-lab up.
. /root/pbench/lib.sh
mkdir -p /etc/lab-tls; cd /etc/lab-tls
t cert-ec-p256 7 "openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -subj /CN=shop.example -addext subjectAltName=DNS:shop.example -days 30 -keyout ec.key -out ec.crt"
# measure.mjs puts rsa.pem here, made on the host: an RSA key takes too long in the guest (rsa-key.sh)
cat ec.crt ec.key > ec.pem
for w in 1 2 3; do on web$w "nginx -c /etc/web.conf -s stop"; done; sleep 1
memnow hosts-only
for w in 1 2 3; do on web$w "nginx -c /etc/web.conf"; done
memnow web-servers
on proxy "syslogd -O /var/log/haproxy.log; mkdir -p /var/log/nginx"
t nginx-first-start 1 "on proxy nginx"
memnow web+nginx
on proxy "nginx -s stop"; sleep 1
t haproxy-first-start 1 "on proxy haproxy -f /etc/haproxy/haproxy.cfg"
memnow web+haproxy
on proxy nginx
memnow web+both
for port in 80 81; do req $port; say "first-request $port $CODE $BODY"; done
