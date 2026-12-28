# The trial lesson on a Lenovo Legion, 2026-12-28

The owner's device, in the Claude Android app. The browser reports a tablet, with a page of 640 x 1136. Seconds, as the page
measured them, in two visits. This is not a phone: the narrow screen and a phone's processor are not tried yet.

| | First visit | Second visit |
|---|---|---|
| Download (about 45 MB as JSON) | 12.7 | 1.2 (probably from the browser's cache) |
| From the download to the first visitor | 0.9 | 0.5 |
| HAProxy marks web2 DOWN | 6.4 | |
| The visitor with the error waited | 3.1 | |
| Set up the balancer to fix | | 3.7 |
| Test the file | | 0.5, 0.4 |
| Reload, with the test | | 0.7 |
| Check | | 0.2, 0.3, 4.8 |

The first two checks were too short to have looked at the visitors, so they ended with a hint. The third was long enough to pass.
