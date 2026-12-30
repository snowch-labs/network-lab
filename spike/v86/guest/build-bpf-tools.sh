# Build site/bpf-tools/: bpftool and this repository's own BPF programs (guest/bpf/), for the pages of chapters 30 and 31. They are not in the
# guest's image: only those pages load them, and put them into the running machine (site/programs.mjs).
#
#   cd spike/v86 && ./run386.sh -v $PWD/guest:/src -v $PWD/../../site/bpf-tools:/site debian:bookworm sh /src/build-bpf-tools.sh
#
# It writes bpf-tools.tar.gz, NOTICE.txt and LICENCES.txt. The guest has bpftool's libraries already. Clang makes the programs:
# nothing in the guest can. They need no types of the kernel (BTF), which Debian's i386 kernel does not have.
set -e
sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
apt-get update -qq
export DEBIAN_FRONTEND=noninteractive
apt-get install -y -qq --no-install-recommends bpftool clang llvm libbpf-dev linux-libc-dev >/dev/null
R=/tools; mkdir -p $R/srv $R/usr/sbin
cp -L /usr/sbin/bpftool $R/usr/sbin/
for f in /src/bpf/*.c; do
  n=$(basename $f .c)
  # -g keeps the names of a map's fields, which bpftool prints. llvm-strip then takes out what only a debugger reads.
  clang -target bpf -mcpu=v2 -O2 -g -Wall -Werror -I/usr/include/i386-linux-gnu -c $f -o $R/srv/$n.o
  llvm-strip -g $R/srv/$n.o
  cp $f $R/srv/; chmod 644 $R/srv/$n.*
done
# Which source each object was made from. tests/site_test.py checks both files in the archive against this list.
{
  echo "# Written by build-bpf-tools.sh, with $(clang --version | head -n 1), from: clang -target bpf -mcpu=v2 -O2 -g, and then llvm-strip -g."
  (cd $R/srv && sha256sum *.c *.o)
} > /src/bpf/programs.sha256
# In the guest, /usr leads to /. No entry for a folder, so that unpacking changes none.
(cd $R && find . -type f | sed 's#^\./##' | sort | tar -c --owner=0 --group=0 --numeric-owner --mtime=@0 -T - | gzip -9n) > /site/bpf-tools.tar.gz
{
  echo "Third-party software in bpf-tools.tar.gz: bpftool, Debian's file, unchanged. The pages of chapters 30 and 31 put it"
  echo "into the emulated machine."
  echo
  echo "bpftool: GNU GPL version 2, or the BSD 2-Clause licence. Its copyright file and the licence text are in LICENCES.txt."
  echo
  echo "The BPF programs in srv/ are this course's own: MIT licence, or GNU GPL version 2. Each has its source beside it. Clang"
  echo "compiled them with the headers of the Linux kernel, and of libbpf (GNU LGPL version 2.1, or BSD 2-Clause)."
  echo
  echo "Built by spike/v86/guest/build-bpf-tools.sh in https://github.com/snowch-labs/network-lab, at $(date -u +%Y%m%dT%H%M%SZ), from"
  echo "the archive of Debian $(cat /etc/debian_version) (i386). Each line: binary package, its version, its source package, the source version."
  echo
  dpkg-query -W -f='  ${Package} ${Version} ${source:Package} ${source:Version}\n' bpftool clang-14 libbpf-dev linux-libc-dev
  echo
  echo "To fetch the source of a package, open https://snapshot.debian.org/package/SOURCE/VERSION/ with its source package"
  echo "and source version. The same sources are at https://sources.debian.org/"
  echo
  echo "The source of each package above except clang-14, unchanged, is also on this course's release source-2026-12-30, each"
  echo "file with its size and SHA-256 in SOURCE.txt in this folder: https://github.com/snowch-labs/network-lab/releases/tag/source-2026-12-30"
  echo "clang-14 only compiled the programs in srv/. No file of it is in the bundle, and its licence (Apache-2.0 with the LLVM"
  echo "exception) does not ask for its source, so the release does not have it."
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
  echo "The copyright file of the Debian package bpftool, and the licence texts that it names."
  printf '\n\n==================== bpftool ====================\n\n'; cat "$(readlink -f /usr/share/doc/bpftool/copyright)"
  for f in GPL-2 LGPL-2.1; do
    printf '\n\n==================== The text of %s ====================\n\n' "$f"; cat /usr/share/common-licenses/$f
  done
} > /site/LICENCES.txt
ls -la /site $R/srv
