# AgentCraft Profiles

This worker supplies role instructions and on-demand skills to two named
subagents for regression testing. The team product has a separate build.

## AgentCraft Team Management

Use Node 26.15.1 or later and Pi Roam SDK 1.12.0. In this directory run
`npm ci`, `npm run check` and `npm run team:build`. The output is **dist-team/**.
Use `node package-team.ts /absolute/new/path` for another build. Output must
be vacant. From the repository root run `bash scripts/run-roam-integration.sh`
on macOS to install a fresh build into a disposable server, apply and restart
it, exercise the scripted provider and close it. This path uses the installed
SDK directly and requires no npm download. See the [operator guide](team/README.md)
and [verification status](../../docs/phase-1-verification.md). The check command
also checks a newly packaged Team in a temporary directory. Run
`bash scripts/run-roam-integration.sh --ui` from the repository root for the
separate headless Chrome dialog tests on macOS. Set `ROAM_SDK_DIR` to the
absolute path of the pinned npm SDK to use it for either script run. For manual UI
inspection place only the generated folder under the disposable server user
plugin root as agentcraft-team, apply plugins and reopen the test session.

## Profiles regression fixture

Experimental Pi Roam 1.12.0 worker for a **trusted-parent demonstration only**.
Business Analyst (ac-analyst) and Backend Developer (ac-developer) share one session
and working directory. Start a fresh native conversation for each. The parent chooses
names and grants. Knowing a name provides no authentication.

## Build from the repository

Use Node 26.15.1 or later in plugins/pi-roam. The checked-in catalog.ts is a demo.
The build selects two roles from profiles.json (schemaVersion 1, validated with the
SDK schema in build.ts), reads contracts from agents, assignments from platforms/pi/agents
and Markdown from skills. It creates a new private directory and refuses to replace
an existing directory. Supply a vacant path to build another copy.

```sh
npm ci --ignore-scripts
npm run check
npm run catalog
pi-roam plugin check ./dist
npm run integration
```

The generated directory contains the complete skill bodies. Keep it private and out
of native skill search paths. It needs only the matching Roam host at runtime.
The development commands above apply to the source directory. Use disposable
instances only. Never install this experiment in an active instance.

## Demo smoke test

Open a fresh session with Code Mode and Subagents enabled. Send the following prompt to the main agent.

> Use the native subagent spawn tool twice in parallel. Give both the current working folder, context fresh, wait true and exactly tools ["agentcraft_load_skill"]. Do not use any other tool or read files. Name the first ac-analyst and ask it to propose acceptance criteria for subscription cancellation. Name the second ac-developer and ask it to diagnose partial Spring writes after an exception. Ask both to list the AgentCraft skill names they see, load the matching skill and report its marker. After both finish, use send to ask each to try the other agent's skill by name and report the loader's response.

The analyst should see acceptance-examples and return BA-413. The developer should see transaction-review and return DEV-726. Cross-role requests should return allowed=false. If the main agent cannot see the loader, check plugin status first. Existing conversations retain earlier messages.

## Scope and trust

The worker reads SessionSettings for each conversation on each request. The main conversation and agents without an explicit agentcraft_load_skill tool assignment get no profile. An exact ac- role name selects the profile on that row. The same worker checks membership again on each tool call. Names and assignments are controlled by the parent. This is a trusted-team convention, not authentication. Any authorized parent can request any bundled role. The loader is registered across the installation. Use a private test instance.

The plugin scopes only its own catalog. Existing workspace instructions, native skills, @ mentions, other tools, sibling messages, conversation history and filesystem permissions are unchanged. Conversations can share results. A role contract does not grant file access. Use fresh conversations for role changes and explicitly grant any other required tools. Roam may add messaging to nonempty tool lists.

## Verification

From the repository root on macOS, run `bash scripts/run-roam-integration.sh`
with the desktop SDK installed. The runner needs no API keys or npm download.
Use `--diagnostics-only` for socket, watcher and resolver controls. The private
report path is printed on exit. The runner copies test inputs and uses only
disposable servers. The ownership fixture lives under test/ownership and is
excluded from the production package.

The unit suite uses a simulated registry. The package check uses the official
testPlugin host. The server tests use testServer, testHarness and only the scripted
provider. They require local socket access. A native mention probe intentionally
places a separate test skill under the disposable working directory. Its body
appearing in model input demonstrates a channel outside the loader.
See the repository PoC report for observed results. There is no workflow runner.
