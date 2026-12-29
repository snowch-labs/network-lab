// The sections of a practice page's steps file, such as find-the-fault-steps.mjs, made from the page's own data: one section for each fault, for first-network.mjs --steps. Each begins on the network without a fault, and proves
//   - the fault: which checks it makes fail, and that all others pass (came: what the hint checks say, where it is not the usual;
//     either: checks that can pass or fail by chance while the fault is there)
//   - what the page says about how to find it (shows: [host, command, what it prints])
//   - wrong mends ({run: [[host, command]...], fails, hints, slip, either}): the checks after it, and which hint of the page fits (its
//     place in the slips of the fault, then of the page; none without slip)
//   - the page's mend, with what stands in the place of NUMBER, and another one: every check passes
// After each of them the network goes back to the plan, and gets the fault again, as on the page (site/practice.mjs). With rebuild: true
// in the page's data, it is built from nothing each time.
export function sectionsOf(data, usually, cases) {
  const {hostLayers = data.layers.map(layer => layer.key), first = [], hintChecks = [], slips: common = []} = data;
  const works = Object.keys(data.works), plan = Object.assign({}, ...data.layers.map(layer => layer.plan)), names = Object.keys(plan);
  const hostOf = name => data.hosts.find(host => hostLayers.some(layer => name === `${host}-${layer}`)), rest = names.filter(name => !hostOf(name));
  const planned = data.hosts.filter(host => names.some(name => hostOf(name) === host));
  const lane = checks => `LAB_TIMEOUT_SCALE=2 lab-check ${checks.join(" ")}`;
  const wait = first.length ? `( ${first.map(name => lane([name])).join(" & ")} & wait ) >/dev/null; ` : "";
  // The checks as Check on the page runs them: first those that wait, then its lanes side by side, and then the hints.
  function look(fails = [], hints, either = []) {
    for (const name of fails) if (![...works, ...names].includes(name)) throw new Error(`No check ${name}`);
    const ok = name => !fails.includes(name) && !fails.some(fail => name === hostOf(fail) + "-plan");
    const lanes = [...data.lanes, [...planned.map(host => host + "-plan"), ...rest]], all = [`${wait}r=$( ( ${lanes.map(lane).join(" & ")} & wait ) ); echo "$r"; for c in ${lanes.flat().filter(name => ok(name) && !either.includes(name)).join(" ")}; do case "$r" in *" $c=fail"*) ${lane(["$c"])};; esac; done`, lanes];
    const last = [...names.filter(hostOf), ...hintChecks], more = last.length && (hints || fails.some(hostOf)) ? [lane(last), [last]] : null;
    const seen = {...usually, ...hints};
    const line = checks => checks.map(name => `${name}=${hintChecks.includes(name) ? name in seen ? seen[name] ? "pass" : "fail" : "(pass|fail)" : either.includes(name) || ok(name) ? "(pass|fail)" : "fail"}`).join(" ");
    // What should pass and does not gets a second look alone, as on the page.
    const passes = checks => checks.filter(name => ok(name) && !either.includes(name) && !hintChecks.includes(name)).map(name => `(?=[^]*[ ]${name}=pass)`).join("");
    return [all, more].filter(Boolean).map(([command, lines]) => [command, new RegExp("^" + passes(lines.flat()) + lines.map(checks => `(?=[^]*LAB-CHECK ${line(checks)}(\\n|$))`).join(""))]);
  }
  const fault = key => data.rebuild ? [`lab-up ${data.scenario}${key === "as-planned" ? "" : ` ${key}`}`, "LAB-UP"] : [`sh /root/scn/${data.scenario}/faults/${key}.apply.sh`, `fault '${key}' applied`];
  const type = ([host, command, want]) => [`: ${host} - ${command.replace(/[^\w ./:=-]/g, " ")}; on ${host} "$(echo ${Buffer.from(command).toString("base64")} | base64 -d)"`, want];
  // Whether a condition of a slip holds, when these checks fail and the hint checks say this.
  const fits = (seen, fails) => name => { const plain = name.replace("!", ""); return (plain in seen ? seen[plain] : !fails.includes(plain)) !== name.startsWith("!"); };
  // An emulator is very slow in its first seconds after a restore, so the first look counts for nothing.
  const warm = [look()[0][0]], sections = {};
  for (const {key, bad, slips: own, mend} of data.faults) {
    const slips = [...own, ...common];
    const {came = {}, shows, number, wrong, other, either: loose} = cases[key], back = [fault("as-planned"), fault(key)];
    // What the page would say to a learner who has mended nothing must not be a hint for a wrong mend: it would tell where the fault is.
    const early = slips.find(([when]) => when.every(fits({...usually, ...came}, bad)));
    if (early) throw new Error(`${key}: a hint for a wrong mend fits before any mend: ${early[1]}`);
    const list = [warm, fault(key), ...look(bad, came, loose), ...shows.map(type)];
    for (const {run, fails, hints = {}, slip = -1, either} of wrong) {
      const chosen = slips.indexOf([...common, ...own].find(([when]) => when.every(fits({...usually, ...hints}, fails))));
      if (chosen !== slip) throw new Error(`${key}: the page gives hint ${chosen} and not ${slip} after ${run.at(-1)[1]}`);
      list.push(...run.map(type), ...look(fails, hints, either), ...back);
    }
    const right = number ? [[number[0], number[1]], ...mend.filter(([, command]) => command.includes("NUMBER")).map(([host, command]) => [host, command.replace("NUMBER", `$(${number[1]} | ${number[2]})`)])] : mend;
    list.push(...right.map(type), ...look(), ...back, ...other.map(type), ...look(), fault("as-planned"), ...look());
    sections[key] = list;
  }
  if (Object.keys(cases).length !== data.faults.length) throw new Error("A case without a fault");
  return {look, warm, fault, type, sections};
}
