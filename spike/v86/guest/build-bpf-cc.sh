# Build site/bpf-cc/: three programs of this course's own (guest/bpf-cc/), for the page of the project "Count unwanted traffic, then drop it":
# bpf-cc, a small compiler for BPF programs, clock, which tells the time over UDP, and old-device, which sends four short messages a second. They are not in the guest's image: only that page loads them, and
# puts them into the running machine (site/programs.mjs).
#
#   cd spike/v86 && ./run386.sh -v $PWD/guest:/src -v $PWD/../../site/bpf-cc:/site debian:bookworm sh /src/build-bpf-cc.sh
#
# It writes bpf-cc.tar.gz and NOTICE.txt. LICENSE.txt there is a copy of the site's. Clang makes BPF programs on every other computer, and it does not fit into the guest: its packages have
# more than 100 MB, and the guest has 128 MB of memory.
set -e
sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
apt-get update -qq
export DEBIAN_FRONTEND=noninteractive
apt-get install -y -qq --no-install-recommends gcc libc6-dev >/dev/null
R=/tools; mkdir -p $R/usr/bin /tmp/bpf-cc; cp /src/bpf-cc/bpf-cc.c /tmp/bpf-cc/; cd /tmp/bpf-cc
# The headers become one text inside the program.
sed 's/\\/\\\\/g; s/"/\\"/g; s/.*/"&\\n"/' /src/bpf-cc/headers.h > headers.inc
gcc -Os -s -Wall -Werror -D_FILE_OFFSET_BITS=64 -D_TIME_BITS=64 -o $R/usr/bin/bpf-cc bpf-cc.c
gcc -Os -s -Wall -Werror -o $R/usr/bin/clock /src/bpf-cc/clock.c
gcc -Os -s -Wall -Werror -o $R/usr/bin/old-device /src/bpf-cc/old-device.c
# Which sources the programs were made from. tests/site_test.py compares them.
(cd $R/usr/bin && sha256sum bpf-cc clock old-device; cd /src/bpf-cc && sha256sum bpf-cc.c headers.h clock.c old-device.c) > /src/bpf-cc/build.sha256
# In the guest, /usr leads to /. No entry for a folder, so that unpacking changes none.
(cd $R && find . -type f | sed 's#^\./##' | sort | tar -c --owner=0 --group=0 --numeric-owner --mtime=@0 -T - | gzip -9n) > /site/bpf-cc.tar.gz
{
  echo "bpf-cc.tar.gz has three programs: bpf-cc, a small compiler that makes BPF programs from a small part of C, clock, which"
  echo "tells the time over UDP, and old-device, which sends four short messages a second. The page of the project \"Count unwanted traffic, then drop it\" puts them into the emulated machine."
  echo
  echo "They are this course's own work, under the MIT licence (LICENSE.txt in this folder). Their source is in spike/v86/guest/bpf-cc/ in"
  echo "https://github.com/snowch-labs/network-lab"
  echo
  echo "Built by spike/v86/guest/build-bpf-cc.sh, with $(gcc --version | head -n 1), from Debian $(cat /etc/debian_version) (i386)."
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
ls -la /site $R/usr/bin
