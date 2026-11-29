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
