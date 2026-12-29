sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources; apt-get update -qq; cd /tmp; apt-get download gobgpd exabgp python3-exabgp python3.11-minimal libpython3.11-minimal libpython3.11-stdlib >/dev/null 2>&1; ls -l *.deb
mkdir x; dpkg-deb -x gobgpd*.deb x; ls -l $(find x -type f -size +500k); f=$(find x -name gobgpd -size +500k); xz -9e -c $f | wc -c
printf '[global.config]\n  as = 65000\n  router-id = "10.0.0.1"\n  port = 1790\n' > g.toml; timeout 8 $f -f g.toml >/dev/null 2>&1 & sleep 5; p=$(pgrep -x gobgpd); grep -E 'VmRSS|RssAnon' /proc/$p/status
