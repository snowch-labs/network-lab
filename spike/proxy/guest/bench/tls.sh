# TLS: full handshakes per second (TLS 1.3, no session reuse), and one HTTPS request with curl.
. /root/pbench/lib.sh
for rep in 1 2 3; do for x in nginx-ec:443 nginx-rsa:8443 haproxy-ec:444 haproxy-rsa:8444; do
  say "handshake ${x%:*} $(on visitor "openssl s_time -connect $P:${x#*:} -new -time 4" 2>&1 | awk '/real seconds/ {print $1/$4*1" per second ("$1" in "$4" s)"}')"
done; done
for x in nginx-ec:443 nginx-rsa:8443 haproxy-ec:444 haproxy-rsa:8444; do t curl-https-${x%:*} 7 "on visitor curl -sk https://$P:${x#*:}/local"
  say "curl-handshake-ms ${x%:*} $(for i in 1 2 3 4 5; do on visitor "curl -sk -o /dev/null -w '%{time_connect} %{time_appconnect}' https://$P:${x#*:}/local"; echo; done | awk '{printf "%d ", ($2-$1)*1000}')"
done
say "speed $(openssl speed -seconds 2 rsa2048 ecdsap256 2>/dev/null | tail -4 | tr -s ' \n' ' ')"
