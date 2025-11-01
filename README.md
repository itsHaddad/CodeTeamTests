# Gridworld Agent Playground (MVP Scaffold)

This repository hosts the JavaScript MVP for the Gridworld Agent Playground: a
browser-based environment for experimenting with deterministic agents, seeded
map generation, and step-by-step debugging.

## Getting Started

The project uses vanilla ES modules with a lightweight Node-powered dev server.
No third-party npm dependencies are required for the scaffold.

1. Ensure you have Node.js 18+ installed.
2. Install project dependencies (currently none, but this generates `package-lock.json`):

   ```bash
   npm install
   ```

3. Start the development server and open http://localhost:5173:

   ```bash
   npm run dev
   ```

4. Build static assets into `dist/`:

   ```bash
   npm run build
   ```

5. Run the (future) unit test suite with Node’s built-in test runner:

   ```bash
   npm test
   ```

## Project Layout

```
public/index.html             # Root HTML shell that wires canvas, controls, telemetry
src/main.js                   # Bootstrap entry point composing the game systems
src/engine/gameLoop.js        # Placeholder tick scheduler with play/pause/step shims
src/engine/rng.js             # Deterministic linear congruential generator utilities
src/env/maps.js               # Map factory stub (width/height, agent spawn, tiles)
src/env/gridworld.js          # Environment stub tracking agent state and transitions
src/agent/randomAgent.js      # Random agent stub implementing the Agent API contract
src/ui/canvasRenderer.js      # Canvas renderer scaffold
src/ui/controls.js            # Form controls + event emitter wiring
styles/main.css               # Basic layout/visual styles
scripts/devServer.js          # Minimal static file dev server (npm run dev)
scripts/build.js              # Static copy build pipeline (npm run build)
```

Each module exports a concrete function so subsequent feature work can import
cleanly. The current implementations act as shims and will be replaced with the
full Gridworld logic in follow-up tasks.

## Next Steps

- Flesh out the Gridworld environment rules (walls, rewards, hazards).
- Implement deterministic map generation with reachability checks.
- Wire the game loop to agent decisions and UI telemetry updates.
- Introduce Jest/Vitest-based unit tests once core logic is implemented.
