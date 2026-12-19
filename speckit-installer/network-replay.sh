#!/usr/bin/env bash
set -euo pipefail
root="$1"
input="$2"
work="$3"
installer="$(realpath "$(dirname "$0")/installer.py")"
uid="$(id -u)"
gid="$(id -g)"
test "$uid" != 0
export LD_LIBRARY_PATH="$root/lib"
export PATH="$root/bin:/usr/bin:/bin"
unset PYTHONHOME PYTHONPATH
python="$root/bin/python3.12"
mkdir "$work"
# A local listener proves the endpoint is reachable before isolation.
"$python" -I -u -c 'import socket,time,sys;s=socket.socket();s.bind(("127.0.0.1",0));s.listen();print(s.getsockname()[1],flush=True);time.sleep(300)' >"$work/port" &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for i in $(seq 1 50); do test -s "$work/port" && break; sleep .1; done
port="$(cat "$work/port")"
"$python" -I -c 'import socket,sys;socket.create_connection(("127.0.0.1",int(sys.argv[1])),2).close();print("HOST_CONNECTIVITY_PASS")' "$port"
parent="$(readlink /proc/self/ns/net)"
# Privilege is used only to create the namespace; drop all capabilities and
# return to the original uid/gid before executing any installer code.
isolated() {
 sudo -n unshare --net -- setpriv --reuid "$uid" --regid "$gid" --clear-groups --no-new-privs --bounding-set=-all --inh-caps=-all --ambient-caps=-all env "LD_LIBRARY_PATH=$LD_LIBRARY_PATH" "PATH=$PATH" bash -c 'exec "$@"' bash "$python" -I -c 'import os,socket,sys,json,subprocess
status=dict(line.split(":",1) for line in open("/proc/self/status") if ":" in line)
interfaces=[name for _,name in socket.if_nameindex()]
observed=dict(uid=os.getuid(),gid=os.getgid(),namespace=os.readlink("/proc/self/ns/net"),interfaces=interfaces,cap_eff=status["CapEff"].strip(),cap_bnd=status["CapBnd"].strip(),no_new_privs=status["NoNewPrivs"].strip())
print(json.dumps(observed),flush=True)
assert os.getuid()==int(sys.argv[1])!=0,"uid mismatch"
assert os.getgid()==int(sys.argv[4]),"gid mismatch"
assert observed["namespace"]!=sys.argv[2],"namespace unchanged"
assert set(interfaces)=={"lo"},"unexpected interfaces"
assert int(observed["cap_eff"],16)==0 and int(observed["cap_bnd"],16)==0,"capabilities retained"
assert observed["no_new_privs"]=="1","privilege escalation enabled"
routes4=json.loads(subprocess.check_output(["/usr/sbin/ip","-j","-4","route","show","table","all"],text=True))
routes6=json.loads(subprocess.check_output(["/usr/sbin/ip","-j","-6","route","show","table","all"],text=True))
print(json.dumps(dict(ipv4_routes=routes4,ipv6_routes=routes6,proc_ipv4=open("/proc/net/route").read())),flush=True)
assert not routes4 and not routes6,"unexpected namespace routes"
try: socket.create_connection(("127.0.0.1",int(sys.argv[3])),2)
except OSError: print("NETWORK_ISOLATION_PASS")
else: raise SystemExit("Unexpected connectivity")
print("ISOLATED_EXEC",sys.argv[5:],flush=True)
os.execv(sys.argv[5],sys.argv[5:])' "$uid" "$parent" "$port" "$gid" "$@"
}
snapshot() {
 (cd "$input"; find source wheelhouse -type f -print0 | sort -z | xargs -0 sha256sum)
}
snapshot > "$work/input-before"
isolated "$python" -I "$installer" replay "$input" --output "$work/a"
isolated "$python" -I "$installer" replay "$input" --output "$work/b"
cmp "$work"/a/built/*.whl "$work"/b/built/*.whl
echo '8a8be831777e3e02f16cfb5b676033d23b19f19a65eb4d2d61a592379405470b  '"$(find "$work/a/built" -name '*.whl' -print -quit)" | sha256sum -c -
for kind in corrupt missing; do
 mkdir "$work/$kind"
 cp -a "$input/source" "$input/wheelhouse" "$work/$kind/"
 target="$(find "$work/$kind/wheelhouse" -name 'click-*.whl' -print -quit)"
 test -n "$target"
 if test "$kind" = corrupt; then printf tamper >> "$target"; else rm "$target"; fi
 if isolated "$python" -I "$installer" replay "$work/$kind" --output "$work/$kind-out" > "$work/$kind.log" 2>&1; then
  echo "Unexpected $kind success"; exit 1
 fi
 if test "$kind" = corrupt; then grep -i 'do not match the hashes' "$work/$kind.log"; else grep -i 'No matching distribution found for click' "$work/$kind.log"; fi
 echo "ISOLATED_${kind^^}_REJECTED"
done
snapshot > "$work/input-after"
cmp "$work/input-before" "$work/input-after"
echo "INPUT_PRESERVATION_PASS"
echo "NETWORK_REPLAY_PASS"
isolated "$work/a/env/bin/python" -I "$(dirname "$installer")/native-registration.py" "$work/a"
