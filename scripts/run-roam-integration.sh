#!/bin/bash
# macOS Bash 3.2. Run only a private copy and the official scripted provider.
set -euo pipefail
umask 077
mode=${1:-}
if [[ $# -gt 1 || ( -n "$mode" && "$mode" != --diagnostics-only && "$mode" != --ui ) ]]; then
  echo "Usage: bash scripts/run-roam-integration.sh [--diagnostics-only|--ui]" >&2
  exit 2
fi
root=$(cd "$(dirname "$0")/.." && pwd -P)
report=$(mktemp /private/tmp/agentcraft-roam-report.XXXXXX)
echo "Report: $report"
work=$(mktemp -d /private/tmp/ac.XXXXXX)
trap 'rm -rf -- "$work"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
run() {
  echo "Started $(date -u +%FT%TZ) $(uname -sm) fd-limit=$(ulimit -n)"
  [[ $(uname -s) == Darwin ]] || { echo "Requires macOS"; exit 2; }
  command -v node >/dev/null || { echo "Missing Node"; exit 2; }
  local desktop="$HOME/Library/Application Support/Pi/runtime"
  local dest="$work/plugins/pi-roam" src="$root/plugins/pi-roam"
  mkdir -p "$dest/test" "$work/home" "$work/tmp" "$work/platforms/pi"
  cd "$work"
  # Re-execute Node with no inherited provider keys, startup hooks or Pi settings.
  local nodebin
  nodebin=$(command -v node)
  clean_node() {
    env -i HOME="$work/home" TMPDIR="$work/tmp" PATH="$(dirname "$nodebin"):/usr/bin:/bin:/usr/sbin:/sbin" \
      LANG=en_US.UTF-8 "$nodebin" "$@"
  }
  clean_node -e 'console.log("Node",process.version); const [a,b,c]=process.versions.node.split(".").map(Number);
    if(a<26 || (a===26 && (b<15 || (b===15 && c<1)))) { console.error("Need Node >=26.15.1");process.exit(2) }'
  clean_node --input-type=module <<'JS'
import fs from "node:fs";
import net from "node:net";
import dns from "node:dns/promises";
import {setTimeout as delay} from "node:timers/promises";
console.log("Open descriptors",fs.readdirSync("/dev/fd").length);
const file = "tmp/marker";
fs.writeFileSync(file,"test");
const fds = [];
try {
  for(let i=0;i<64;i++) fds.push(fs.openSync(file,"r"));
} catch(e) { console.log("open",e.code); }
console.log("Ordinary files opened",fds.length);
fds.forEach(fd=>fs.closeSync(fd));
for(const path of ["tmp",file]){
  let result="no event", w;
  try {
    w=fs.watch(path,()=>{result="event"});
    w.on("error",e=>{result=e.code});
    await delay(100);
    fs.appendFileSync(file,"!");
    await delay(800);
  } catch(e){result=e.code} finally {w?.close()}
  console.log("fs.watch",path,result);
}
for(const address of [process.cwd()+"/probe.sock",{host:"127.0.0.1",port:0}]){
  const server=net.createServer(client=>client.destroy());
  const status=await new Promise(resolve=>{
    server.once("error",e=>resolve(e.code));
    server.listen(address,()=>server.close(()=>resolve("OK")));
  });
  console.log("listen",typeof address==="string"?"unix":"loopback",status);
}
for(const host of ["localhost","registry.npmjs.org","github.com"]){
  try{await dns.lookup(host);console.log("DNS",host,"OK")}
  catch(e){console.log("DNS",host,e.code)}
}
JS
  if [[ "$mode" == --diagnostics-only ]]; then
    echo "Probes completed. No server tests requested."
    return 0
  fi
  local candidates=("$desktop"/*/pi-roam/node_modules/@earendil-works/pi-roam)
  if [[ -n ${ROAM_SDK_DIR:-} ]]; then candidates=("$ROAM_SDK_DIR"); fi
  local sdk version
  for sdk in "${candidates[@]}"; do
    [[ -f "$sdk/package.json" ]] || { echo "Missing desktop SDK. Set ROAM_SDK_DIR to the installed package directory."; exit 2; }
    version=$(clean_node -p 'require(process.argv[1]).version' "$sdk/package.json")
    echo "Roam $version"
  done
  [[ ${#candidates[@]} == 1 ]] || { echo "Multiple installations. Select one with ROAM_SDK_DIR."; exit 2; }
  clean_node - "$sdk/package.json" "$src/package.json" "$src/package-lock.json" <<'JS'
const [sdk,pkg,lock]=process.argv.slice(2).map(p=>require(p));
const name="@earendil-works/pi-roam";
if(sdk.name!==name || [pkg.peerDependencies[name],pkg.devDependencies[name],lock.packages["node_modules/"+name].version].some(v=>v!==sdk.version)){
  console.error("SDK mismatch, target",pkg.devDependencies[name]);process.exit(2);
}
JS
  mkdir -p "$work/tests"
  cp "$root/tests/frontmatter.mjs" "$work/tests/"
  cp -R "$root/agents" "$root/skills" "$root/quality-gates" "$work/"
  cp -R "$root/platforms/pi/agents" "$work/platforms/pi/"
  cp "$src/"{build,catalog,plugin,policy,worker}.ts "$src/"{package,package-lock,plugin,profiles,tsconfig}.json "$src/README.md" "$dest/"
  cp -R "$src/team" "$src/package-team.ts" "$dest/"
  cp "$src/test/"team.*.ts "$dest/test/"
  cp -R "$src/test/ownership" "$dest/test/"
  cp "$src/test/"{package.check,server.integration,worker.integration}.ts "$dest/test/"
  cd "$dest"
  mkdir -p node_modules/@earendil-works
  ln -s "$sdk" node_modules/@earendil-works/pi-roam
  clean_node --input-type=module -e '
    import {testServer,testHarness,testPlugin,TEST_MODEL_PROVIDER} from "@earendil-works/pi-roam/v1/testing";
    import "./worker.ts";
    if(!TEST_MODEL_PROVIDER || ![testServer,testHarness,testPlugin].every(x=>typeof x==="function"))process.exit(2);
    console.log("SDK and scripted provider imports OK. No npm download required.")'
  if [[ "$mode" == --ui ]]; then
    echo "Disposable browser checks with the scripted provider"
    clean_node --test test/team.ui.ts
    return 0
  fi
  echo "R10 package and isolated worker"
  clean_node --test test/package.check.ts test/team.check.ts test/team.test.ts test/team.execution.test.ts
  echo "Four isolated worker watcher cycles"
  clean_node --input-type=module <<'JS'
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import {setTimeout as wait} from 'node:timers/promises';
const watch=fs.watch; let opened=0,closed=0,errors=0;
fs.watch=function(...args){
 const ref=watch(...args);opened++;
 ref.once('close',()=>closed++);ref.once('error',()=>errors++);return ref;
};
syncBuiltinESMExports();
const {testPlugin}=await import('@earendil-works/pi-roam/v1/testing');
const {BACKGROUND_CONTEXT:c}=await import('@earendil-works/pi-roam/v1');
const {packTeam}=await import('./package-team.ts');
const path=process.env.HOME+'/watch-team';
packTeam(path);
for(let n=1;n<=4;n++){
 const host=await testPlugin(path,{kind:'worker',session:'fixture'},c);
 await wait(100);
 await host.close(c);
 await wait(100);
 console.log({n,opened,closed,errors,fd:fs.readdirSync('/dev/fd').length});
}
if(!opened || opened!==closed || errors) throw Error("SDK watcher lifecycle mismatch");
JS
  echo "Build the immutable 1.0.0 rollback fixture"
  mkdir "$work/legacy"
  git -C "$root" archive 3e19f89e5f44cace657b0a550e16a91f3cbbfe84 agents skills platforms/pi plugins/pi-roam | tar -xf - -C "$work/legacy"
  ln -s "$dest/node_modules" "$work/legacy/plugins/pi-roam/node_modules"
  clean_node "$work/legacy/plugins/pi-roam/package-team.ts" "$dest/legacy-team"
  echo "Disposable server integration"
  clean_node --test --test-concurrency=1 test/server.integration.ts test/worker.integration.ts test/team.integration.ts test/team.rollback.ts
}
set +e
( set -e; run ) 2>&1 | tee "$report"
codes=("${PIPESTATUS[@]}")
status=${codes[0]}
if [[ ${codes[1]} != 0 ]]; then status=1; fi
echo "Exit $status — report $report" | tee -a "$report" || exit 1
exit "$status"
