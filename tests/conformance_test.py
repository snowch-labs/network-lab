"""CONFORMANCE.json, the course's answers to the shared rules: python3 -B tests/conformance_test.py

The check job runs shared's validator on the file. This test holds what the validator cannot see: that
the answers are for the shared commit that the course pins, that CI runs the validator of that commit in
the check job, which every deploy needs, and that the profile is the one that was reviewed. A condition
set to false hides the rules that depend on it."""
import json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import build

VALIDATE = 'python3 -B .work/shared/conformance/validate.py CONFORMANCE.json --rules .work/shared/conformance/rules.json'
PROFILE = {'managed-environment', 'browser-guest', 'snapshot', 'multi-document', 'offline-copy', 'tool-references',
           'teaches-tool', 'terminal', 'several-files', 'part-projects', 'ships-references'}

answers = json.loads((ROOT/'CONFORMANCE.json').read_text())
flow = (ROOT/'.github/workflows/pages.yml').read_text()
fail = []
if answers['shared_revision'] != build.REV:
    fail.append('The shared pin moved. Answer the rules that changed again (README.md, "The answers to the shared rules"), then name the new commit')
pins = set(re.findall(r'repository: snowch-labs/course-and-lab-shared\n\s+ref: (\w+)', flow))
if pins != {build.REV}:
    fail.append(f'pages.yml checks out shared at {pins}, not {build.REV}')
# The step, in the check job, with no condition of its own.
check = flow.split('\n  check:\n', 1)[1].split('\n  manuals:\n', 1)[0]
steps = [step for step in re.split(r'\n      - ', check) if VALIDATE in step]
if len(steps) != 1 or flow.count('conformance/validate.py') != 1:
    fail.append('The check job does not run the shared validator once, as ' + VALIDATE)
elif re.search(r'^\s+(if|continue-on-error):', steps[0], re.M) or re.search(r'^    (if|continue-on-error):', check, re.M):
    fail.append('The check of the answers has a condition')
# The command is the validator and nothing more, so that nothing such as `|| true` can swallow its failure.
elif re.findall(r'^\s+run:(.*)$', steps[0], re.M) != [' ' + VALIDATE]:
    fail.append('The step must run exactly: ' + VALIDATE)
held = {name for name, value in answers['profile'].items() if value}
if held != PROFILE:
    fail.append(f'The profile holds {sorted(held)}, not the reviewed {sorted(PROFILE)}')
print('\n'.join(fail) or 'ok')
sys.exit(1 if fail else 0)
