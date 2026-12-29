sh /f/hdown.sh; mkdir -p /sw-frr; mount -t squashfs -o loop,ro /out/frr-full.sqfs /sw-frr; sh /sw-frr/install.sh; sh /f/lab.sh up 2>&1 | tail -1; sh /f/check.sh 2>&1; ln -sf /usr/bin/vtysh /bin/vtysh 2>/dev/null
sed 's/^for r in leaf1 leaf2 leaf3; do echo.*//' /f/birdmove.sh > /tmp/m.sh; sh /tmp/m.sh $1
vtysh -N leaf1 -c "show bgp l2vpn evpn route type macip" | grep -A3 '00:02\]'; vtysh -N leaf3 -c "show evpn mac vni 10 mac 02:00:00:00:00:02"; vtysh -N leaf2 -c "show evpn mac vni 10 mac 02:00:00:00:00:02"
