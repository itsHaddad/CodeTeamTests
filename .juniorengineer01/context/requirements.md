Gridworld Agent Playground (JavaScript MVP)

Goal
Build a minimal browser game to teach AI-agent basics: an agent navigates a grid to collect rewards while avoiding hazards. Everything runs client-side in JavaScript with a clean, extensible architecture.

Summary

Create a deterministic gridworld with a single agent and simple rules. Expose a small “agent API” so later PRs can plug in scripted, heuristic, or LLM-driven agents. Include a pause/step debugger to visualize decisions.

Tech

Vanilla JavaScript (ES modules), HTML, CSS.

No frameworks for MVP. Canvas for rendering.

Deterministic RNG (seedable).

Scope

Gridworld: rectangular map with walls, empty tiles, reward tiles, hazard tiles, agent start.

Agent turn loop: observe → decide → act (N/E/S/W or stay).

Reward function: +1 on reward tile (consumed), −1 on hazard tile, 0 otherwise; episode ends on max steps.

Deterministic seeding for reproducible runs.

UI: canvas render; controls for seed, map size, step, play/pause, speed slider, reset.

Agent API: sense(state) -> observation, decide(observation) -> action, learn?(transition) (no-op for MVP).

Basic scripted agent: random policy.

Telemetry panel: episode step, cumulative reward, last action, tick rate.

Out of Scope

LLM integration, multi-agent, pathfinding, persistence, scoring leaderboard.

Acceptance Criteria

Starting a run with a fixed seed yields identical trajectories across reloads.

Canvas updates at 60 FPS when playing; step-by-step advances exactly one action.

Random agent moves only within legal moves; walls block movement.

Rewards/hazards apply once per visit; collected rewards disappear.

Telemetry displays current step, total reward, and last action.

Map generator supports width/height inputs and produces valid maps (agent reachable area ≥ 50% of free tiles).

Code is modular: separate files for engine/, env/, agent/, ui/.

File Layout
/public/index.html
/src/main.js
/src/engine/gameLoop.js
/src/engine/rng.js
/src/env/gridworld.js
/src/env/maps.js
/src/agent/randomAgent.js
/src/ui/canvasRenderer.js
/src/ui/controls.js
/styles/main.css

Tasks

Project scaffold with ES module bundling via simple dev server (e.g., npm run dev using a minimal setup or no bundler).

Implement rng(seed) and expose setSeed(seed).

Implement Gridworld:

Map representation, spawn, legal moves, tile effects, step logic, episode termination.

Implement GameLoop:

reset(), step(), play(), pause(), speed control.

Implement RandomAgent using the Agent API.

Implement CanvasRenderer with tile sprites (simple colors ok).

Implement Controls (seed, size, play/pause, step, speed, reset) and telemetry panel.

Determinism tests: same seed ⇒ identical action/state sequence for N steps.

Basic unit tests for rng, Gridworld.step, and wall-collision rules.

README with quick start and extension points.

Test Plan

Unit tests (Jest or minimal harness) for RNG determinism and environment rules.

Manual:

Set seed to 1234, size 15×10, play 200 steps; record final reward; repeat after reload → identical.

Step mode: verify single-step action and collision handling.

Rewards are removed after collection; hazards penalize once per entry.

Rollout

Ship as static site in /public.

Keep all “agent API” surfaces documented in code comments for future PRs (heuristics, BFS, RL, LLM tools).