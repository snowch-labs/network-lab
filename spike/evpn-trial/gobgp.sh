sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources; apt-get update -qq; apt-get install -y -qq --no-install-recommends gobgpd xz-utils procps >/dev/null 2>&1; dpkg -L gobgpd | grep bin/
f=$(command -v gobgpd); xz -9e -c $f | wc -c
printf '[global.config]\n  as = 65000\n  router-id = "10.0.0.1"\n  port = 1790\n' > /g.toml; $f -f /g.toml >/dev/null 2>&1 & sleep 5; grep -E 'VmRSS|RssAnon' /proc/$(pgrep -x gobgpd)/status
