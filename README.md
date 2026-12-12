# Punch Circuit

[Play in your browser](https://aarontlee10.github.io/punch-circuit/)

Race up a 3,072-meter spiral tower with two to four players on one screen, or take on 12 computer-controlled rivals solo. The 16 turns span eight stages with moving platforms, split bridges, fans, sliding gates, hurdles, bumpers, pistons, and spinning bars. A clean run takes roughly five minutes.

## Controls

| Action | Keyboard | Touch | Standard controller |
| --- | --- | --- | --- |
| Move | WASD or arrow keys | Left stick | Left stick or D-pad |
| Jump | Space | Jump | Bottom face button (A / ×) |
| Dive | Shift | Dive | Left or right face button (X / □ or B / ○) |
| Pause or resume | Esc | Pause button | Start / Options |

Pair a Bluetooth controller in your device settings, focus the game in your browser, and press a button. In menus, use left and right to pick a racer, up and down to highlight a choice, the bottom face button to confirm, and the right face button to go back. A disconnected active controller pauses the race. Button names vary by device. The game uses the browser's standard Gamepad mapping.

Dive in midair for extra distance and run over mint arrows to accelerate. If you fall, steer toward the track below. You can land on an earlier turn, miss it and drop farther, or catch the wide return ramp beneath the start. Your tower best time and racer selection are stored in your browser.

## Play with phones

1. Open [Punch Circuit](https://aarontlee10.github.io/punch-circuit/) on the shared display and choose **Play with phones**.
2. Scan the same QR code on each phone. For manual pairing, open the game on the phone, tap the phone icon, choose **Enter a code on this device** and type the eight characters shown on the shared display.
3. Use the arrows on each phone to choose a robot. Check the player number and color on the shared display.
4. Choose **Start race** on the shared display or Player 1’s phone. A single phone starts a solo race with bots. Two to four phones start a split-screen race against one another.

Drag the stick to steer and tap **Jump** or **Dive**. Keep the phone page open. Anyone can pause or resume. Player 1 or the shared display can restart or return to the menu. Each pane follows its own racer. With three players the fourth pane shows live standings. The results appear after everyone finishes.

If a controller disconnects, the race pauses. Reconnect from the same phone tab with the original code to recover your racer. If the group resumes without you, the computer drives your racer until you rejoin. Return to the main menu to add or remove players.

Pairing uses PeerJS Cloud for signaling and WebRTC data channels for controls. Everyone needs internet access for pairing. Try the same Wi-Fi network if a direct connection fails.

## Development

Use Node.js 24 and npm. Run `npm ci` and `npm run dev` for local development. Run `npm test` to check the lobby, controller input and race results.

`npm run build` bundles Three.js, the game, and its fonts into a standalone `dist/index.html`. Open it directly in a WebGL 2 browser for offline play. GitHub Actions builds and publishes that file to GitHub Pages on pushes to `main`.
