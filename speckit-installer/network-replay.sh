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
"$python" -I -m http.server 0 --bind 127.0.0.1 --directory "$work" >"$work/server.log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
# Use a separate deterministic listener with a published port.
kill "$server"
wait "$server" || true
"$python" -I -u -c 'import socket,time,sys;s=socket.socket();s.bind(("127.0.0.1",0));s.listen();print(s.getsockname()[1],flush=True);time.sleep(300)' >"$work/port" &
server=$!
for i in $(seq 1 50); do test -s "$work/port" && break; sleep .1; done
port="$(cat "$work/port")"
"$python" -I -c 'import socket,sys;socket.create_connection(("127.0.0.1",int(sys.argv[1])),2).close();print("HOST_CONNECTIVITY_PASS")' "$port"
parent="$(readlink /proc/self/ns/net)"
# Privilege is used only to create the namespace; drop all capabilities and
# return to the original uid/gid before executing any installer code.
isolated() {
 sudo -n unshare --net -- setpriv --reuid "$uid" --regid "$gid" --clear-groups --no-new-privs --bounding-set=-all --inh-caps=-all --ambient-caps=-all env "LD_LIBRARY_PATH=$LD_LIBRARY_PATH" "PATH=$PATH" "$@"
}
isolated "$python" -I -c 'import os,socket,sys;assert os.getuid()==int(sys.argv[1])!=0;assert os.readlink("/proc/self/ns/net")!=sys.argv[2];assert set(os.listdir("/sys/class/net"))=={"lo"};status=open("/proc/self/status").read();assert "CapEff:\t0000000000000000" in status;assert "NoNewPrivs:\t1" in status
try: socket.create_connection(("127.0.0.1",int(sys.argv[3])),2)
except OSError: print("NETWORK_ISOLATION_PASS")
else: raise SystemExit("Unexpected connectivity")' "$uid" "$parent" "$port"
isolated "$python" -I "$installer" replay "$input" --output "$work/a"
isolated "$python" -I "$installer" replay "$input" --output "$work/b"
cmp "$work"/a/built/*.whl "$work"/b/built/*.whl
echo "NETWORK_REPLAY_PASS"
