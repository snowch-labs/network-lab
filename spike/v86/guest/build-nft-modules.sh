# Build site/nft-modules/: two kernel modules of nftables, for the page of the project "One address, many programs". They are not in the
# guest's image: only that page loads them, and puts them into the running machine (site/programs.mjs).
#
#   cd spike/v86 && ./run386.sh -v $PWD/guest:/src -v $PWD/../../site/nft-modules:/site debian:bookworm sh /src/build-nft-modules.sh
#
# It writes nft-modules.tar.gz, NOTICE.txt and LICENCES.txt. nft_numgen counts or draws a number (numgen), and nft_hash makes one from
# an address (jhash, symhash). A module fits one kernel only, so they come from the package that packages.txt names: a new
# machine with another kernel needs them again, and tests/site_test.py says so.
# A page has them with tools: programs('nft-modules', 'two parts of nftables'), and a host of its scenario loads them with insmod.
set -e
sed -i "s#http://#https://#g" /etc/apt/sources.list.d/debian.sources
apt-get update -qq
export DEBIAN_FRONTEND=noninteractive
PACKAGE=$(awk '/^linux-image-/ {print $1 "=" $2}' /src/packages.txt)
cd /tmp; apt-get download -qq "$PACKAGE" 2>/dev/null; dpkg-deb -x linux-image-*.deb /tmp/kernel
R=/tools; mkdir -p $R/lib/modules/nft
for m in nft_numgen nft_hash; do
  f=$(find /tmp/kernel/lib/modules -name $m.ko); cp "$f" $R/lib/modules/nft/; chmod 644 $R/lib/modules/nft/$m.ko
done
# No entry for a folder, so that unpacking changes none.
(cd $R && find . -type f | sed 's#^\./##' | sort | tar -c --owner=0 --group=0 --numeric-owner --mtime=@0 -T - | gzip -9n) > /site/nft-modules.tar.gz
{
  echo "Third-party software in nft-modules.tar.gz: nft_numgen.ko and nft_hash.ko, two modules of the Linux kernel. They are"
  echo "Debian's files, unchanged. The page of the project \"One address, many programs\" puts them into the emulated machine."
  echo
  echo "Linux: GNU GPL version 2. Its copyright file and the licence text are in LICENCES.txt."
  echo
  echo "Taken by spike/v86/guest/build-nft-modules.sh in https://github.com/snowch-labs/network-lab, at $(date -u +%Y%m%dT%H%M%SZ), from"
  echo "the archive of Debian 12 (i386). The line: binary package, its version, its source package, the source version."
  echo
  grep '^linux-image-' /src/packages.txt | sed 's/^/  /'
  echo
  echo "To fetch the source of the package, open https://snapshot.debian.org/package/SOURCE/VERSION/ with its source package"
  echo "and source version. The same source is at https://sources.debian.org/"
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
  echo "The copyright file of the Debian package ${PACKAGE%=*}, and the licence text that it names."
  printf '\n\n==================== %s ====================\n\n' "${PACKAGE%=*}"; cat /tmp/kernel/usr/share/doc/linux-image-*/copyright
  printf '\n\n==================== The text of GPL-2 ====================\n\n'; cat /usr/share/common-licenses/GPL-2
} > /site/LICENCES.txt
ls -la /site $R/lib/modules/nft
