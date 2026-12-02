// Alien writing. Every letter always becomes the same mark, so each alien's lines
// look like a real script, but each alien writes in a different hand:
//   angular  sharp strokes between points          (the eye)
//   tally    dots and short bars, like counting    (the crystal)
//   curl     loops and curves                      (the bloom)

const GRID = [4, 12, 20].flatMap(y => [4, 12, 20].map(x => [x, y]));
const cache = {};

// A small repeatable random number source, so a letter's mark never changes.
function dice(ch, salt) {
  let seed = ((ch.charCodeAt(0) + salt * 131) * 2654435761) % 4294967296;
  return n => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return Math.floor((seed / 4294967296) * n);
  };
}

const STYLES = {
  angular(ch) {
    const roll = dice(ch, 1);
    let at = roll(9), d = `M${GRID[at].join(" ")}`;
    const strokes = 3 + roll(2);
    for (let i = 0; i < strokes; i++) {
      let to = roll(9);
      if (to === at) to = (to + 4) % 9;
      d += `${i === 2 && roll(2) ? " M" : " L"}${GRID[to].join(" ")}`;
      at = to;
    }
    const dot = GRID[roll(9)];
    return `<path d="${d}"/><circle class="solid" cx="${dot[0]}" cy="${dot[1]}" r="1.6"/>`;
  },

  tally(ch) {
    const roll = dice(ch, 2);
    let out = "";
    const used = new Set();
    for (let i = 0, n = 2 + roll(3); i < n; i++) {
      const p = roll(9);
      if (used.has(p)) continue;
      used.add(p);
      out += `<circle class="solid" cx="${GRID[p][0]}" cy="${GRID[p][1]}" r="2.3"/>`;
    }
    for (let i = 0, n = 1 + roll(2); i < n; i++) {
      const row = roll(3), col = roll(2), upright = roll(2);
      const a = upright ? GRID[col * 3 + row] : GRID[row * 3 + col];
      const b = upright ? GRID[(col + 1) * 3 + row] : GRID[row * 3 + col + 1];
      out += `<path d="M${a.join(" ")} L${b.join(" ")}"/>`;
    }
    return out;
  },

  curl(ch) {
    const roll = dice(ch, 3);
    let at = roll(9), d = `M${GRID[at].join(" ")}`;
    for (let i = 0, n = 2 + roll(2); i < n; i++) {
      let to = roll(9);
      if (to === at) to = (to + 5) % 9;
      const bend = GRID[roll(9)];
      d += ` Q${bend.join(" ")} ${GRID[to].join(" ")}`;
      at = to;
    }
    const eye = GRID[roll(9)];
    return `<path d="${d}"/><circle cx="${eye[0]}" cy="${eye[1]}" r="2.6"/>`;
  },
};

// Returns the HTML for a line of alien writing, and how many marks it has.
export function glyphs(text, style = "angular") {
  let count = 0;
  const html = text.toUpperCase().split(" ").map(word => {
    const letters = [...word.replace(/[^A-Z]/g, "")].map(ch => {
      const mark = (cache[style + ch] ??= STYLES[style](ch));
      return `<svg class="glyph ${style}" style="--i:${count++}" viewBox="0 0 24 24" aria-hidden="true">${mark}</svg>`;
    }).join("");
    return `<span class="word">${letters}</span>`;
  }).join("");
  return { html, count };
}
