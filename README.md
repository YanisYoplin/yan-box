# Yan Box

A sandbox world simulator that runs in the browser. Shape a world, drop in a few peoples (or just two villagers), and watch thousands of years of lives, families, realms, wars, elections, plots, books, inventions and disasters unfold.

## Run it

No build step. Serve the folder with any static web server and open `index.html`, for example:

```
python -m http.server 8000
```

then visit http://localhost:8000.

## What's inside

- `index.html` – layout and styles
- `js/` – plain browser scripts, loaded in order:
  - `util.js`, `data.js`, `names.js`, `lore.js` – helpers, game data, names and text pools
  - `world.js` – map generation, terrain, weather and nature
  - `civ.js` – settlements, realms, governments, diplomacy and war
  - `agents.js` – villagers, creatures, monsters and combat
  - `lives.js`, `minds.js`, `society.js`, `stories.js` – personalities, relationships, learning, life events, news, elections, monarchs, gold, books and inventions
  - `fx.js`, `powers.js` – effects and god powers
  - `render.js`, `ui.js`, `ui2.js`, `main.js` – drawing, interface and the main loop

## Controls

- Click to use the selected power, or inspect anything with the Inspect tool
- Right-drag or Space+drag to pan, wheel or pinch to zoom
- 1–5 change speed, Space pauses
- C Chronicle, N news, Y ancestry, K world rules, T track the selected villager
- Ctrl-click (Cmd on Mac) to select several villagers at once
