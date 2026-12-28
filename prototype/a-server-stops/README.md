# Trial lesson: A server stops

A working page for lesson 5.1 of the planned course on load balancing ([the plan](../../docs/load-balancing-plan.md)). One
visitor after another comes to an HAProxy balancer with three web servers. The learner guesses what happens when one
stops, watches it, and then corrects the balancer's file. It is here to be tried on a phone: the page measures its own
times, and asks the owner four questions.

It uses Network Lab's steps, terminals and styles, and the shared course editor, all copied unchanged by `build.sh`. New here:

- `strip.mjs`, the row of visitors. `guest/visitors` runs in the guest and writes each result on the serial line, between
  two control characters. `machine.js` takes them out before the terminal sees them.
- `config-file.mjs`, the configuration file in the editor, with **Test the file** (`haproxy -c`) and **Reload**. A file with a
  mistake is not loaded, and the page leads to the line.
- `guest/scene`, which sets up the example or the balancer to fix, and puts everything back.

web2 stops right after its own turn, and the file keeps HAProxy's defaults (a check every 2 s, down after 3 failures). So its
next visitor always gets the error. With faster checks, HAProxy could find out during its retries and pass that visitor on
to another server, and the run showed no error at all.

## Build and test

Needs Docker, Node, Playwright and `.work/shared` (see the main README).

```sh
./build.sh machine      # the guest (about 4 minutes), its saved state and the page, in dist/
./build.sh              # the page only
node test.mjs phone light 1    # or wide, dark, and 2 for a processor half as fast
```

The files of `dist/` are published as a private page. The saved state is JSON there, because that place serves no `.gz`
file: this adds a third to the download.

Not here: the course's header, manuals and offline use, and fresh random numbers after a restore (this lesson makes no keys).
