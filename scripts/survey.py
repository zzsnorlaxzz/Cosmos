"""Read-only initial survey. All file-level/private output stays in ignored local/."""
import pathlib, hashlib, json, re, collections, sys
root = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).resolve().parents[1] / 'local'
out.mkdir(exist_ok=True)
files = sorted(root.rglob('*.md'))
hashes = {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
baseline = out / 'vault-before.json'
if not baseline.exists():
    with baseline.open('x', encoding='utf-8') as f:
        json.dump(hashes, f, ensure_ascii=False, indent=2)
fields, headings, marks, grades, folders = (collections.Counter() for _ in range(5))
relations = collections.Counter()
samples = []
for p in files:
    text = p.read_text(encoding='utf-8-sig')
    fm = re.match(r'^---\s*\n(.*?)\n---', text, re.S)
    if fm:
        for k,v in re.findall(r'^([^\s:]+):([^\n]*)', fm[1], re.M):
            fields[k] += 1
            if k == '학년': grades[v.strip()] += 1
    folders[p.relative_to(root).parts[0]] += 1
    section = ''
    for line in text.splitlines():
        h = re.match(r'^#{1,6}\s+(.+)', line)
        if h: section = h[1]; headings[section] += 1
        if '[[' in line:
            relations[section] += len(re.findall(r'\[\[', line))
            marks.update(re.findall(r'\((필수|권장|선택|간접|직접)\)', line))
            if section == '선수' and not re.search(r'\((필수|권장)\)', line): samples.append(line)
print(json.dumps(dict(count=len(files),fields=fields,headings=headings,marks=marks,grades=grades,folders=folders,linksBySection=relations,unmarkedPrerequisites=samples),ensure_ascii=False,indent=2))
