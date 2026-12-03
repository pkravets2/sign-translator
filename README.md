# GBDA 414, Group 4: Alien Intelligence — Lost in Translation

A first-contact installation. An alien speaks to you in writing nobody can read, watches you through the camera, and decides what you mean from how you move. It sees what you do. It does not understand you.

## How to use it

1. Press **Start**, read the three-step briefing, press **Continue** and allow the camera.
2. The alien speaks. Nothing it says is translated.
3. When the screen says **RESPOND NOW!**, answer with your hands or your face: wave, show an open hand, smile, frown, and so on. The pictures under the camera show everything it can see.
4. Watch it react, then get its verdict. One last screen shows what it saw and what it thought.

No camera? Press **Start Without Camera** and pick the pictures by hand. **Briefing** in the top corner brings the briefing back at any time.

## The aliens

There are three kinds, and each visit meets a different one. They see the same nine behaviours but read them differently.

- **The Watcher** learned about Earth by watching predators.
- **The Counter** only knows how to count and measure.
- **The Gardener** learned about living things from plants.

Add `?alien=watcher`, `?alien=counter` or `?alien=gardener` to the address to pick one. Their rules and lines are in `js/story.js`.

## Run it on your own computer

Install [Node.js](https://nodejs.org), then:

```bash
node serve.js
```

Open http://localhost:8771 in Chrome or Edge.

## Credits

- Movement tracking: Google MediaPipe. 3D: three.js.
- What an alien decides about you is fiction. Nothing is recorded.

Files left over from the group's earlier project, The Goblet of Fire, are not used by this one.
