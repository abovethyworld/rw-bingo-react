// The GE spam layer: classic yellow chat phrases and item sprites
// behind the page. Most wander the whole screen on their own slow
// paths (placed on a jittered grid so they never clump); a few still
// scroll in lines like the old trade chat. Old chat effects (wave,
// flash, glow, shake) ride along. Sits over the meme collage, under
// all content. Pure decoration: pointer-events none, still under
// reduced motion.
import React from 'react';

const BASE = import.meta.env.BASE_URL + 'items/';
// [file, height px] — the tall renders (gnome child, snakeling) ride lower.
const ITEMS = [
  ['gnome-child.png', 54], ['dragon-scimitar.png', 30], ['twisted-bow.png', 32],
  ['scythe.png', 30], ['tumekens-shadow.png', 30], ['dragon-claws.png', 28],
  ['abyssal-whip.png', 28], ['ags.png', 32], ['dragon-warhammer.png', 30],
  ['elder-maul.png', 32], ['kodai-wand.png', 28], ['bandos-chestplate.png', 30],
  ['dragonfire-shield.png', 32], ['fire-cape.png', 32], ['infernal-cape.png', 32],
  ['max-cape.png', 32], ['blue-partyhat.png', 26], ['santa-hat.png', 26],
  ['red-hween.png', 26], ['rune-platebody.png', 30], ['shark.png', 24],
  ['lobster.png', 24], ['dragon-bones.png', 26], ['coins.png', 26],
  ['beaver.png', 30], ['snakeling.png', 40],
];
// [phrase, effect] — effects: wave, flash1/2/3, glow1/2, shake, plain.
const PHRASES = [
  ['buying gf', 'wave'], ['selling gf 10k', 'plain'], ['press 123 for gf', 'flash1'],
  ['free armour trimming', 'glow1'], ['doubles your money, legit', 'flash2'],
  ['dance for money', 'wave'], ['drop party at my POH', 'glow2'],
  ['follow train, choo choo', 'wave'], ['buying all rune ess 10gp ea', 'plain'],
  ['selling lobbies 250ea', 'plain'], ['lend me 100k pls, just got scammed', 'shake'],
  ['buying dragon bones', 'plain'], ['trim my rune platebody pls', 'glow1'],
  ['buying tbow, no lowballers', 'plain'], ['nice max cape', 'glow2'],
  ['gz!!', 'flash3'], ['99 party at my place', 'wave'],
  ['one more slayer task then bed', 'plain'], ['1 more level then bed', 'plain'],
  ['pk team forming at the ditch', 'flash1'], ['pot tob', 'plain'],
  ['do a flip', 'wave'], ['selling gf, slightly used', 'plain'],
  ['pleae', 'shake'],
  // From the clan-chat spam screenshot Gavin sent (names blacked out there too).
  ['Turn your DDS into a D Long', 'flash2'], ['Onlyfans | ████', 'glow1'],
  ['Find out why Mod ████ Risked it ALL', 'shake'],
  ['Thank You For Your Attention To This Matter!', 'wave'],
  // Iconic lines Gavin approved from the research list (Nov 16).
  ['sell full blk g 400k', 'flash2'], ['fishing level?', 'plain'],
  ['see you in f2p wildy', 'glow1'], ['omg zezima', 'flash3'],
  ['free gem cutting', 'plain'], ['will dance for gp', 'wave'],
  ['looking for gf, must have 99 cooking', 'glow2'],
  ['selling rune scimmy 25k', 'plain'], ['buying whip 2.4m', 'plain'],
  ['selling dds 40k', 'plain'], ['selling santa hat 25m', 'glow1'],
  ['buying all coal 100ea', 'plain'], ['selling swordies 400ea', 'plain'],
  ['buying all yew logs 300ea', 'plain'], ['selling nats 300ea', 'plain'],
  ['selling cowhides 100ea', 'plain'], ['selling trimmed rune (g) 500k', 'flash1'],
  ['selling pin 5m', 'plain'],
  ['quitting sale, everything must go', 'plain'],
  ['selling my main, quitting rs forever', 'shake'],
  ['i got hacked, lost everything', 'shake'], ['free st00f pl0x', 'flash2'],
  ['meet me at the ditch, bring your bank', 'glow1'],
  ['drop party, fally party room', 'wave'],
  ['bank sale, everything must go', 'plain'],
  ['need a phoenix gang partner', 'plain'],
];

// Deterministic PRNG so every load lays out the same chaos.
function rng(seed) {
  let a = (seed * 2654435761) % 4294967296;
  return () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; };
}

// Every 5th phrase rides a scrolling lane instead of wandering.
const LANE_IDX = new Set(PHRASES.map((_, i) => i).filter((i) => i % 5 === 0));
const floatPhrases = PHRASES.map((p, i) => ({ p, i })).filter(({ i }) => !LANE_IDX.has(i));
const lanePhrases = [0, 1, 2].map((lane) => PHRASES.filter((_, i) => LANE_IDX.has(i) && i % 3 === lane));

// Jittered grid: one floater per cell, so coverage is even by
// construction; the wander waypoints (in vw/vh) roam from there.
const COLS = 9;
function wanderStyle(n, total) {
  const r = rng(n * 7 + 3);
  const rows = Math.ceil(total / COLS);
  const col = n % COLS, row = Math.floor(n / COLS) % rows;
  const vx = () => (2 + r() * 6).toFixed(1) * (r() > 0.5 ? 1 : -1) + 'vw';
  const vy = () => (1.5 + r() * 4).toFixed(1) * (r() > 0.5 ? 1 : -1) + 'vh';
  const rot = () => Math.round((r() * 2 - 1) * 7) + 'deg';
  return {
    left: (col * (100 / COLS) + r() * 6).toFixed(1) + '%',
    top: (row * (100 / rows) + r() * 5).toFixed(1) + '%',
    '--x1': vx(), '--y1': vy(), '--x2': vx(), '--y2': vy(), '--x3': vx(), '--y3': vy(),
    '--r0': rot(), '--r1': rot(), '--r2': rot(),
    '--dur': (48 + r() * 48) + 's',
    '--del': (-r() * 45) + 's',
  };
}

function Phrase({ text, fx, seed }) {
  if (fx === 'wave') {
    return (
      <span className="spam-phrase fx-wave" aria-hidden="true">
        {Array.from({ length: Math.ceil(text.length / 3) }, (_, k) => text.slice(k * 3, k * 3 + 3)).map((chunk, i) => (
          <span key={i} className="wv" style={{ animationDelay: ((seed * 7 + i) % 14) * 0.09 + 's' }}>{chunk}</span>
        ))}
      </span>
    );
  }
  return <span className={'spam-phrase fx-' + fx} aria-hidden="true">{text}</span>;
}

export default function BgSpam() {
  const total = floatPhrases.length + ITEMS.length;
  return (
    <div className="bgspam" aria-hidden="true">
      {lanePhrases.map((cells, lane) => (
        <div key={'lane' + lane} className="spam-lane" style={{ top: (10 + lane * 36) + '%' }}>
          <div className={'spam-track' + (lane % 2 ? ' rev' : '')} style={{ animationDuration: (120 + lane * 35) + 's' }}>
            {cells.map(([text, fx], i) => <Phrase key={i} text={text} fx={fx} seed={lane * 9 + i} />)}
            {cells.map(([text, fx], i) => <Phrase key={'d' + i} text={text} fx={fx} seed={lane * 9 + i} />)}
          </div>
        </div>
      ))}
      {floatPhrases.map(({ p, i }, n) => (
        <div key={'p' + i} className="floater" style={wanderStyle(n, total)}>
          <Phrase text={p[0]} fx={p[1]} seed={i} />
        </div>
      ))}
      {ITEMS.map(([file, h], i) => (
        <div key={'i' + i} className="floater" style={wanderStyle(floatPhrases.length + i, total)}>
          <img className="spam-item" src={BASE + file} alt="" style={{ height: h + 'px' }} />
        </div>
      ))}
    </div>
  );
}
