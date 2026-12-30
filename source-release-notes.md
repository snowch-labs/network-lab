The source of the programs that https://snowch-labs.github.io/network-lab/ serves: every Debian package in them,
SeaBIOS, v86 and the course's own build scripts. That covers every part whose licence asks for its source (GPL, LGPL,
MPL and the like). The few parts that sources.json lists with no file here are under licences that do not ask for it.

Each file is pinned by its SHA-256 and size in sources.json in this repository, which says, for each binary the site
serves, each part's licence, which of these files is its source, and how that source was verified. A SOURCE.txt beside
the binaries on the site lists the same files. Each debian-source_*.tar holds one Debian source package, unchanged, in one
folder: unpack it and run dpkg-source -x on its .dsc, which checks its files.

The files of this release are never replaced or deleted (shared's licence compliance policy).
This is engineering towards the shared licensing policy, not a legal opinion.

To report a missing source or a licence problem:
  - Report a concern or missing source, in private, by the route that shared's licence policy gives:
    https://github.com/snowch-labs/course-and-lab-shared/blob/main/docs/licence-compliance-and-remediation.md
  - or, also in private, with GitHub's form "Report a vulnerability" on this repository's Security tab. Only
    you and the course's maintainers can read the report, and it needs a GitHub account:
    https://github.com/snowch-labs/network-lab/security/advisories/new
  - for a problem that is not sensitive, such as a broken link, open an issue (issues are public):
    https://github.com/snowch-labs/network-lab/issues/new
