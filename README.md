# RAFI REAL DRIVE (TRADER RAFI)

One small Node.js server. It serves the game and runs public multiplayer rooms (8 players each).

## Put it online with Render (free plan)
1. Unzip this package on your phone or computer.
2. Create a repository on github.com and upload ALL the files (no folders are needed).
3. On render.com choose New > Web Service and pick that repository.
4. Build command: `npm install`   Start command: `npm start`   Instance type: Free.
5. When the deploy finishes, open the https://....onrender.com address in Chrome on Android and share it with friends.
6. Chrome menu > "Add to Home screen" installs it like an app.

A free Render server sleeps after 15 minutes without traffic and takes about a minute to wake.

## Run on your own computer
    npm install
    npm start
Then open http://localhost:3000

## Controls
Keyboard: arrows/WASD drive, Space handbrake, Shift nitro, E/Q gears, C camera, H horn,
Z/X indicators, V hazards, L headlights, R reset, Esc pause.

## Good to know
- Player positions are trusted as sent, so there is no anti-cheat.
- There is no chat filter because there is no chat; player names are not moderated.
- Game progress is saved in each player's browser.
- Cars and brands in the game are invented.
