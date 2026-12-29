#!/bin/sh
# Run as /sw-frr/install.sh, after the image is mounted at /sw-frr: links, users, folders.
D=${0%/*}
for f in $D/bin/*; do ln -sf $f /bin/${f##*/}; done
for f in $D/lib/*; do n=${f##*/}; [ -e /lib/$n ] || ln -s $f /lib/$n; [ -e /lib/i386-linux-gnu/$n ] || ln -s ../$n /lib/i386-linux-gnu/$n; done
mkdir -p /usr/share; [ -e /usr/share/yang ] || ln -s $D/share/yang /usr/share/yang
grep -q '^frr:' /etc/passwd || {
  echo 'frr:x:110:110::/nonexistent:/usr/sbin/nologin' >> /etc/passwd
  printf 'frrvty:x:111:frr\nfrr:x:110:\n' >> /etc/group; }
mkdir -p /etc/frr /var/log/frr; : > /etc/frr/vtysh.conf
install -d -o frr -g frr /var/run/frr 2>/dev/null || { mkdir -p /var/run/frr; chown frr:frr /var/run/frr; }
mkdir -p /etc/pam.d; [ -e $D/pam-frr ] && cp $D/pam-frr /etc/pam.d/frr
[ -e /lib/i386-linux-gnu/security ] || ln -s $D/security /lib/i386-linux-gnu/security
