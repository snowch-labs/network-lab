# Load balancing, part 3: services that are not web pages: Redis, DNS over UDP, and NFS.
. /root/pbench/lib.sh
# lb1 gets two more services, in TCP mode; NFS keeps each visitor on one server
on lb1 "cat >> /etc/haproxy/haproxy.cfg; haproxy -f /etc/haproxy/haproxy.cfg -sf \$(cat /run/haproxy.pid)" <<'C'

listen redis
  bind :6379
  mode tcp
  balance roundrobin
  server web1 10.0.2.11:6379
  server web2 10.0.2.12:6379
  server web3 10.0.2.13:6379

listen nfs
  bind :2049
  mode tcp
  balance source
  timeout client 1h
  timeout server 1h
  server web1 10.0.2.11:2049
  server web2 10.0.2.12:2049
  server web3 10.0.2.13:2049
C
for w in 1 2 3; do on web$w "redis-server --port 6379 --bind 10.0.2.1$w --daemonize yes --save '' --protected-mode no --dir /tmp >/dev/null; sleep 1; redis-cli -h 10.0.2.1$w set name web$w >/dev/null"; done; sleep 3
say "redis, one connection for each command: $(for i in 1 2 3 4 5 6; do on visitor "redis-cli -h $P get name"; done | tr '\n' ' ')"
say "redis, six commands on one connection: $(on visitor "for i in 1 2 3 4 5 6; do echo 'get name'; done | redis-cli -h $P" | tr '\n' ' ')"
memnow with-redis
for w in 1 2 3; do on web$w "echo '10.0.9.$w who.example' > /tmp/h; dnsmasq --no-resolv --no-hosts --addn-hosts=/tmp/h --user=root --pid-file=/run/d.pid"; done
say "dns over udp, ipvs, six questions: $(on lb1 "ipvsadm -A -u $P:53 -s rr && for i in 1 2 3; do ipvsadm -a -u $P:53 -r 10.0.2.1\$i:53 -m; done" 2>&1) $(for i in 1 2 3 4 5 6; do on visitor "busybox nslookup who.example $P" | awk '/^Address/ {a=$NF} END {printf "%s ", a}'; done)"
# NFS version 4, from the kernel, one server in each host's network
for w in 1 2 3; do on web$w "mkdir -p /run/share; echo web$w > /run/share/name; chmod 777 /run/share; mount -t nfsd nfsd /proc/fs/nfsd; echo 10 > /proc/fs/nfsd/nfsv4leasetime; echo 10 > /proc/fs/nfsd/nfsv4gracetime
  echo '/run/share *(rw,fsid=0,no_root_squash,no_subtree_check,insecure)' > /tmp/exports; exportfs -i -o rw,fsid=0,no_root_squash,no_subtree_check,insecure '*:/run/share' ; rpc.mountd -N 2 -N 3; rpc.nfsd -N 3 -H 10.0.2.1$w 1; ss -ltn | grep -c :2049" 2>&1 | tail -3; done
us; a=$REPLY; on visitor "mkdir -p /tmp/m; timeout 30 mount -t nfs4 -o soft,timeo=30,retrans=2 $P:/ /tmp/m 2>&1"; us; say "nfs mount took $(((REPLY - a) / 1000)) ms: $(on visitor 'cat /tmp/m/name' 2>&1)"
s=$(on visitor "cat /tmp/m/name"); on visitor "echo hello > /tmp/m/new"; say "nfs: a file written by the visitor is on: $(for w in 1 2 3; do on web$w "[ -e /run/share/new ] && echo web$w"; done)"
memnow with-nfs
say "nfs: the server of this visitor stops ($s)"; on $s "echo 0 > /proc/fs/nfsd/threads"; us; a=$REPLY
say "nfs read after that: $(on visitor "echo 3 > /proc/sys/vm/drop_caches; timeout 40 cat /tmp/m/name /tmp/m/new 2>&1" | tr '\n' ' ') after $(us; echo $(((REPLY - a) / 1000))) ms"
on visitor "umount -l /tmp/m"
# S3 signs the host name in each request (curl can sign). Here a web server shows what arrives: the name must be the signed one.
on web1 "cat > /tmp/s3.conf; nginx -c /tmp/s3.conf" <<'C'
user www-data; pid /run/s3.pid; error_log /tmp/e; events {} http { access_log off; server { listen 9000; return 200 "arrives with Host: $http_host, $http_authorization\n"; } }
C
on lb1 "cat > /tmp/s3.conf; mkdir -p /var/log/nginx; nginx -c /tmp/s3.conf" <<'C'
user www-data; pid /run/s3.pid; error_log /tmp/e; events {} http { access_log off; server { listen 9001; location / { proxy_pass http://10.0.2.11:9000; } } server { listen 9002; location / { proxy_pass http://10.0.2.11:9000; proxy_set_header Host $http_host; } } }
C
for port in 9001 9002; do say "s3 through nginx, signed for $P:$port: $(on visitor "curl -s --aws-sigv4 aws:amz:us-east-1:s3 --user key:secret http://$P:$port/bucket/file" | cut -c1-230)"; done
