# Punch Circuit

[Play in your browser](https://aarontlee10.github.io/punch-circuit/)

Pick a robot and race 12 computer-controlled rivals across a floating obstacle course. Time your jumps over sweepers, dodge the pistons, and use the mint boost pads to pull ahead.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Left stick |
| Jump | Space | Jump |
| Dive | Shift | Dive |
| Pause | Esc | Pause button |

Dive in midair for extra distance. Crossing a mint checkpoint line saves your respawn point. Your best time and racer selection are stored in your browser.

## Development

Use Node.js 24 and npm. Run `npm ci` and `npm run dev` for local development.

`npm run build` bundles Three.js, the game, and its fonts into a standalone `dist/index.html`. Open it directly in a WebGL 2 browser for offline play. GitHub Actions builds and publishes that file to GitHub Pages on pushes to `main`.
