# Build site/c-tools/: a C compiler (tcc), the headers of the C library and strace, for the pages of chapter 26. They are
# not in the guest's image: only those pages load them, and put them into the running machine (site/programs.mjs).
#
#   cd spike/v86 && ./run386.sh -v $PWD/guest:/src -v $PWD/../../site/c-tools:/site debian:bookworm sh /src/build-c-tools.sh
#
# It writes c-tools.tar.gz, NOTICE.txt and LICENCES.txt. The guest has the C library itself, libm and the loader. The two small
# libraries here are parts of the same Debian package (libc6), and tcc asks for them by name.
set -e
sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
apt-get update -qq
export DEBIAN_FRONTEND=noninteractive
apt-get install -y -qq --no-install-recommends tcc strace libc6-dev >/dev/null
L=/usr/lib/i386-linux-gnu; R=/tools; mkdir -p $R
# The headers that a small network program can ask for. tcc -vv names every file that they lead to.
for h in stdio stdlib string strings unistd errno fcntl ctype limits stdint stdbool stddef stdarg signal time poll netdb ifaddrs assert \
  sys/types sys/socket sys/un sys/time sys/select sys/stat sys/wait sys/uio sys/ioctl sys/epoll netinet/in netinet/ip netinet/tcp netinet/udp arpa/inet net/if; do
  echo "#include <$h.h>"
done > /tmp/all.c
echo 'int main(void) { return 0; }' >> /tmp/all.c
tcc -vv -o /tmp/all /tmp/all.c > /tmp/all.txt
{
  grep -o '/usr/[^ ]*\.h$' /tmp/all.txt
  for f in crt1.o crti.o crtn.o libc.so libc_nonshared.a tcc/libtcc1.a; do echo $L/$f; done
  printf '/usr/bin/tcc\n/usr/bin/strace\n/lib/i386-linux-gnu/libdl.so.2\n/lib/i386-linux-gnu/libpthread.so.0\n'
} | sort -u > /tmp/list
while read f; do cp -L --parents "$f" $R; done < /tmp/list
# In the guest, /usr leads to /, and /lib/i386-linux-gnu is a folder. No entry for a folder, so that unpacking changes none.
(cd $R && find . -type f | sed 's#^\./##' | sort | tar -c --owner=0 --group=0 --numeric-owner --mtime=@0 -T - | gzip -9n) > /site/c-tools.tar.gz
while read f; do dpkg -S "$f" 2>/dev/null || dpkg -S "${f#/usr}" 2>/dev/null || dpkg -S "/usr$f"; done < /tmp/list | cut -d: -f1 | sort -u > /tmp/packages
grep -q . /tmp/packages && [ "$(wc -l < /tmp/list)" -gt 100 ]
{
  echo "Third-party software in c-tools.tar.gz: a C compiler, the headers of the C library, and strace. The pages of"
  echo "chapter 26 put it into the emulated machine. Every file in it is Debian's, unchanged."
  echo
  echo "tcc, the Tiny C Compiler: GNU LGPL version 2.1 or later, and parts of it version 2 or later. Its small library"
  echo "libtcc1.a: GNU GPL version 2 or later."
  echo "strace: GNU LGPL version 2.1 or later."
  echo "The headers, start files and small libraries of the GNU C Library: GNU LGPL version 2.1 or later."
  echo "The headers of the Linux kernel: GNU GPL version 2, with the exception for programs that use its system calls."
  echo "The copyright file of each package and the licence texts that they name are in LICENCES.txt in this folder."
  echo
  echo "Built by spike/v86/guest/build-c-tools.sh in https://github.com/snowch-labs/network-lab, at $(date -u +%Y%m%dT%H%M%SZ), from"
  echo "the archive of Debian $(cat /etc/debian_version) (i386). Each line: binary package, its version, its source package, the source version."
  echo
  xargs dpkg-query -W -f='  ${Package} ${Version} ${source:Package} ${source:Version}\n' < /tmp/packages
  echo
  echo "To fetch the source of a package, open https://snapshot.debian.org/package/SOURCE/VERSION/ with its source package"
  echo "and source version. The same sources are at https://sources.debian.org/"
  echo
  echo "The source of each package above, unchanged, is also on this course's release source-2026-12-30, each file with its size"
  echo "and SHA-256 in SOURCE.txt in this folder: https://github.com/snowch-labs/network-lab/releases/tag/source-2026-12-30"
  echo
  echo 'To report a missing source or a licence problem:'
  echo '  - Report a concern or missing source, in private, by the route that shared'"'"'s licence policy gives:'
  echo '    https://github.com/snowch-labs/course-and-lab-shared/blob/main/docs/licence-compliance-and-remediation.md'
  echo '  - or, also in private, with GitHub'"'"'s form "Report a vulnerability" on this repository'"'"'s Security tab. Only'
  echo '    you and the course'"'"'s maintainers can read the report, and it needs a GitHub account:'
  echo '    https://github.com/snowch-labs/network-lab/security/advisories/new'
  echo '  - for a problem that is not sensitive, such as a broken link, open an issue (issues are public):'
  echo '    https://github.com/snowch-labs/network-lab/issues/new'
} > /site/NOTICE.txt
{
  echo "The copyright files of the Debian packages in c-tools.tar.gz, and the licence texts that they name."
  while read p; do
    printf '\n\n==================== %s ====================\n\n' "$p"; cat "$(readlink -f /usr/share/doc/$p/copyright)"
  done < /tmp/packages
  for f in GPL-2 GPL-3 LGPL-2 LGPL-2.1 LGPL-3; do
    printf '\n\n==================== The text of %s ====================\n\n' "$f"; cat /usr/share/common-licenses/$f
  done
} > /site/LICENCES.txt
wc -l < /tmp/list; du -sh $R; ls -la /site
