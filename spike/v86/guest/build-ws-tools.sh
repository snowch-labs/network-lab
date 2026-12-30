# Build site/ws-tools/: lab-ws and lab-live, the small WebSocket client and server of the lessons 16.8 and 16.9, from guest/ws/. They are
# not in the guest's image: only those pages load them, and put them into the running machine (site/programs.mjs).
#
#   cd spike/v86 && ./run386.sh -v $PWD/guest:/src -v $PWD/../../site/ws-tools:/site debian:bookworm sh /src/build-ws-tools.sh
#
# It writes ws-tools.tar.gz, NOTICE.txt and LICENCES.txt, and ws/programs.sha256 with the digests of the sources and of the two programs:
# tests/site_test.py compares them, so a changed source needs a new build. The guest has the C library and OpenSSL's libssl itself.
set -e
sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
apt-get update -qq
export DEBIAN_FRONTEND=noninteractive
apt-get install -y -qq --no-install-recommends gcc libc6-dev libssl-dev >/dev/null
R=/tools; mkdir -p $R/bin; cd /src/ws
for p in lab-ws lab-live; do
  libs=; [ $p = lab-live ] || libs='-lssl -lcrypto'
  gcc -std=gnu11 -Os -Wall -Wextra -Werror -s -Wl,--build-id=none -o $R/bin/$p $p.c $libs
done
{
  echo "# Written by build-ws-tools.sh: the sources, and the programs in site/ws-tools/ws-tools.tar.gz that were made from them."
  sha256sum lab-live.c lab-ws.c ws.h; cd $R/bin; sha256sum lab-live lab-ws
} > programs.sha256
# No entry for a folder, so that unpacking changes none.
(cd $R && find . -type f | sed 's#^\./##' | sort | tar -c --owner=0 --group=0 --numeric-owner --mtime=@0 -T - | gzip -9n) > /site/ws-tools.tar.gz
{
  echo "The software in ws-tools.tar.gz: lab-ws and lab-live, a small WebSocket client and server. They belong to this course, and are"
  echo "made for its labs only. The pages of the lessons 16.8 and 16.9 put them into the emulated machine."
  echo
  echo "Their sources: spike/v86/guest/ws/ in https://github.com/snowch-labs/network-lab, under the MIT licence in LICENCES.txt."
  echo "Built by spike/v86/guest/build-ws-tools.sh with the C compiler of Debian $(cat /etc/debian_version) (i386):"
  echo
  dpkg-query -W -f='  ${Package} ${Version} ${source:Package} ${source:Version}\n' gcc-12 libc6-dev libssl-dev
  echo
  echo "They use the C library and OpenSSL of the machine: see lessons/machine/NOTICE.txt."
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
cp /src/ws/LICENCE.txt /site/LICENCES.txt
ls -la /site $R/bin
