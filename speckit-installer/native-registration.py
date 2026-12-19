"""Synthetic native registration qualification; no agent dispatch."""
import pathlib
import subprocess
import sys
import yaml

EVENTS = ("before_specify", "after_specify", "before_plan", "after_plan",
          "after_tasks", "before_implement", "after_implement", "after_analyze")
ID = "synthetic-governance"

def fixture(root, invalid=False):
    root.mkdir()
    (root / "commands").mkdir()
    commands, hooks = [], {}
    for event in EVENTS:
        name = f"speckit.{ID}.{event.replace('_','-')}"
        file = f"commands/{event}.md"
        (root / file).write_text("---\ndescription: Synthetic qualification only\n---\nNo execution authority.\n")
        commands.append(dict(name=name,file=file,description="Synthetic qualification"))
        hooks[event] = dict(command=name,optional=False,description="Synthetic checkpoint")
    manifest = dict(schema_version="1.0",extension=dict(id=ID,name="Synthetic governance",version="0.1.0",description="Offline registration fixture",author="Qualification",repository="https://github.com/chrisjones77/skills",license="MIT"),requires=dict(speckit_version=">=1.3.0"),provides=dict(commands=commands),hooks=hooks)
    if invalid:
        manifest["extension"].pop("id")
    (root / "extension.yml").write_text(yaml.safe_dump(manifest))
    return manifest

def main():
    output = pathlib.Path(sys.argv[1]).resolve()
    cli = output / "env/bin/specify"
    project = output / "fixture"
    ext = output / "synthetic-extension"
    expected = fixture(ext)
    subprocess.run([cli,"extension","add","--dev",ext],cwd=project,check=True)
    config = yaml.safe_load((project / ".specify/extensions.yml").read_text())
    assert ID in config["installed"]
    installed = yaml.safe_load((project / ".specify/extensions" / ID / "extension.yml").read_text())
    assert installed == expected
    for event in EVENTS:
        matches = [h for h in config["hooks"][event] if h["extension"] == ID]
        assert len(matches)==1,event
        h=matches[0]
        assert h["command"]==expected["hooks"][event]["command"],event
        assert h["enabled"] is True and h["optional"] is False,event
        print("NATIVE_MANDATORY_HOOK",event,flush=True)
    before = (project / ".specify/extensions.yml").read_bytes()
    bad = output / "invalid-extension"
    fixture(bad,True)
    result = subprocess.run([cli,"extension","add","--dev",bad],cwd=project,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    print(result.stdout)
    assert result.returncode != 0,"Invalid manifest accepted"
    assert (project / ".specify/extensions.yml").read_bytes()==before,"Registry changed"
    print("INVALID_MANIFEST_REJECTED")
    print("NATIVE_REGISTRATION_PASS execution_authorized=false")

if __name__=="__main__":
    main()
