-----BEGIN PGP SIGNED MESSAGE-----
Hash: SHA512

Format: 3.0 (quilt)
Source: bird2
Binary: bird2, bird2-doc
Architecture: linux-any all
Version: 2.20.1-1
Maintainer: Marco d'Itri <md@linux.it>
Homepage: https://bird.nic.cz/
Standards-Version: 4.7.4.1
Vcs-Browser: https://salsa.debian.org/md/bird
Vcs-Git: https://salsa.debian.org/md/bird.git -b debian/bird2/unstable
Testsuite: autopkgtest
Testsuite-Triggers: iproute2
Build-Depends: bison, debhelper-compat (= 13), dh-sequence-installsysusers, docbook-xsl, flex, libncurses-dev, libreadline-dev, libssh-dev, m4, xsltproc
Build-Depends-Indep: linuxdoc-tools-latex, opensp, texlive-latex-extra
Package-List:
 bird2 deb net optional arch=linux-any
 bird2-doc deb doc optional arch=all
Checksums-Sha1:
 faf31fd5c1a2cb7f18001f8026bfbc9ebf62f3dd 930896 bird2_2.20.1.orig.tar.xz
 2936f6d2c29e3eff83c3fc2b93fb1bd875fdbfb2 16116 bird2_2.20.1-1.debian.tar.xz
Checksums-Sha256:
 067a5e34cac3f87e8c9c01896c9ee88cc3d93c63dc0d7b90e660667626449d5c 930896 bird2_2.20.1.orig.tar.xz
 00c52f19875ae09bd3252f7580086ebe0a589d5df5c2e55f19e20c3c3a4b5537 16116 bird2_2.20.1-1.debian.tar.xz
Files:
 249f270d8b605d0128693b8e9b2c9f14 930896 bird2_2.20.1.orig.tar.xz
 1c3668571c7b906ad7dd5b5f630b1d2a 16116 bird2_2.20.1-1.debian.tar.xz
Dgit: 40cb7d240a32d8861a44f14d2c62f92aa662ea42 debian archive/debian/2.20.1-1 https://git.dgit.debian.org/bird2
Git-Tag-Info: tag=9010e942a9abec115d94b30da6ed6e1669624366 fp=272945cd836d38dfb7427e86cb3ec33ae1ded781
Git-Tag-Tagger: Marco d'Itri <md@linux.it>

-----BEGIN PGP SIGNATURE-----

iQIzBAEBCgAdFiEEN02M5NuW6cvUwJcqYG0ITkaDwHkFAmsPwVcACgkQYG0ITkaD
wHnsog//bG5aT+NUJ+FaRcryqkVl0avAs6iseB4fU7JJ9XzsyDGkYTvbPyTTTP9M
nojIsFCNMKSb0hKkPZ3ODU88G1+bUyTB1Z8sIB8FMypgd1lqAwKYZSBoc44X/jjE
buViFt2dOp1O9n0kHAmE06DHAQth21dHUPxiqmEjK/UqkRfXY7ANM0BqROb6advP
fcXHXdejLc1e/PtOyX3FJ3RsrrJI2nDR6/O5KDRmKsVkDUgZ7dyKTkzExYojtIEv
yTEs/8OVZ4aaYP9m3LA63e8vQUwT5go0Z73rku6XLDqmLk5A8Z9q0A/8V+j/gBWn
UjVvtHIOTnCXUH5R34VY1IFXVwAVmB3jyvIhEOsjfNHEDAK1olfRpsxiSS8iMWqf
b5v21Tr0hrM0/L4YgEixnceAzubigVcwEffikepwc6ritCBTvIB/3Wk181IQUYxM
uPWKDtRiQIMbZwz2nDEvvcBgQCj1VwZCMGcTrdTWKLxjoBfvaVnqGtSNCAJKrgWA
xvZe86sP9in6y67+AxvCvUrK1ItMQvnvrg7PX7MQYXiYfdmgxMr2n+6jr5Pu6gAC
UoapvCGOs6265accYvMdBhdGFYI31bnqBkMX3lZQ8q81n0vYiDocVMXG+rO1JfyS
qgg4+6QfIAWjkSL57iSzW43WqxTQej30dtr6lveAPuKZAiuqLF0=
=nJ84
-----END PGP SIGNATURE-----
