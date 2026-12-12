# Punch Circuit

[Play in your browser](https://aarontlee10.github.io/punch-circuit/)

Pick a robot and race 12 computer-controlled rivals across a floating obstacle course. Time your jumps over sweepers, dodge the pistons, and use the mint boost pads to pull ahead.

## Controls

| Action | Keyboard | Touch | Standard controller |
| --- | --- | --- | --- |
| Move | WASD or arrow keys | Left stick | Left stick or D-pad |
| Jump | Space | Jump | Bottom face button (A / ×) |
| Dive | Shift | Dive | Left or right face button (X / □ or B / ○) |
| Pause or resume | Esc | Pause button | Start / Options |

Pair a Bluetooth controller in your device settings, focus the game in your browser, and press a button. In menus, use left and right to pick a racer, up and down to highlight a choice, the bottom face button to confirm, and the right face button to go back. A disconnected active controller pauses the race. Button names vary by device. The game uses the browser's standard Gamepad mapping.

Dive in midair for extra distance. Crossing a mint checkpoint line saves your respawn point. Your best time and racer selection are stored in your browser.

## Development

Use Node.js 24 and npm. Run `npm ci` and `npm run dev` for local development.

`npm run build` bundles Three.js, the game, and its fonts into a standalone `dist/index.html`. Open it directly in a WebGL 2 browser for offline play. GitHub Actions builds and publishes that file to GitHub Pages on pushes to `main`.
