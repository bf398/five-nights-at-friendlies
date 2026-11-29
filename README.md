# Snuggle Shift

A night-shift survival game where everything that creeps toward you is adorable.
Hackathon theme "Out of sync": the format is horror (dark office, cameras, doors, a power meter, hold out until 6 AM),
but the content is wholesome. The mascots aren't hunting you, they just really want to give you cake.

## Run

    npm install
    npm run dev

Open the URL it prints (http://localhost:5173).

## How to play

- Survive from 12 AM to 6 AM (about 4.5 minutes).
- **Q / E**: left / right door light. If a mascot is standing there, shut that door.
- **A / D**: left / right door. Closed doors send mascots home, but they drain power.
- **Space**: cameras. Click a camera (or press 1-6) to see where everyone is.
- Run out of power and everyone comes in for a group hug.

## The mascots

- **Biscuit the Bunny** brings cake. Comes via the West Hall to the left door.
- **Mochi the Cat** brings hugs. Comes via the Ball Pit and East Hall to the right door.
- **Pip the Penguin** brings balloons. Shy: freezes while you watch him on camera. Picks either door. Joins from night 2.

All art is inline SVG and all sound is synthesised with WebAudio, so there are no asset files.
Testing hook: `?night=3` starts on night 3.

## Party mode (1 to 5 players)

Open the game from its shared Claude link, press **Play with friends**, and everyone types the same room code.
Pick any role; empty mascot roles are played by the computer.

- **Night Guard**: the normal game (doors, lights, cameras). Starts the night. Wins at 6 AM.
- **Power Tech** (optional): cranks the generator for extra power (watch the heat) and fixes tripped breakers.
- **Biscuit, Mochi, Pip**: click a highlighted room to sneak closer, then GO IN FOR A HUG at a door.
  If the door is shut you get sent home. TRIP A BREAKER knocks out one of the guard's systems until the tech fixes it.
  Pip can't move while the guard is watching him on camera.
  GIGGLE plays a sound the guard hears from your side of the building, and WAVE makes you wave on the guard's camera.

Party mode works two ways:

- **On your own network:** run `npm run dev`. It prints a `Network:` address (like `http://192.168.1.20:5173`).
  Everyone on the same Wi-Fi opens that address and joins with the same room code. The dev server relays the game
  (see `vite.config.js`), so keep it running while you play.
- **From the shared Claude link:** uses the artifact `room` capability, so it works for anyone you share it with.
