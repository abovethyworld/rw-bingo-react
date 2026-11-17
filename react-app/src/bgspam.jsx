// The GE spam layer: classic yellow chat phrases drifting behind the
// page in lanes, with the old chat effects (wave, flash, glow, shake)
// and item sprites floating between them. Sits over the meme collage,
// under all content. Pure decoration: pointer-events none, and the
// global reduced-motion rule stills it.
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
  ['pk team forming at the ditch', 'flash1'], ['lf raids team, need +1', 'plain'],
  ['buying all unids', 'plain'], ['report the botter', 'shake'],
  ['w2 GE is popping off', 'glow1'], ['show inventory', 'flash2'],
  ['do a flip', 'wave'], ['selling gf, slightly used', 'plain'],
];

function Phrase({ text, fx, seed }) {
  if (fx === 'wave') {
    return (
      <span className="spam-phrase fx-wave" aria-hidden="true">
        {text.split('').map((ch, i) => (
          <span key={i} className="wv" style={{ animationDelay: ((seed * 7 + i) % 14) * 0.09 + 's' }}>{ch === ' ' ? ' ' : ch}</span>
        ))}
      </span>
    );
  }
  return <span className={'spam-phrase fx-' + fx} aria-hidden="true">{text}</span>;
}

// Six lanes; each lane mixes phrases and sprites, duplicated for the loop.
const LANES = [0, 1, 2, 3, 4, 5].map((lane) => {
  const cells = [];
  const phrases = PHRASES.filter((_, i) => i % 6 === lane);
  const items = ITEMS.filter((_, i) => i % 6 === lane);
  const n = Math.max(phrases.length, items.length);
  for (let i = 0; i < n; i++) {
    if (phrases[i]) cells.push(<Phrase key={'p' + i} text={phrases[i][0]} fx={phrases[i][1]} seed={lane * 5 + i} />);
    if (items[i]) cells.push(<img key={'i' + i} className="spam-item" src={BASE + items[i][0]} alt="" style={{ height: items[i][1] + 'px' }} />);
  }
  return cells;
});

export default function BgSpam() {
  return (
    <div className="bgspam" aria-hidden="true">
      {LANES.map((cells, lane) => (
        <div key={lane} className="spam-lane" style={{ top: (4 + lane * 16.5) + '%' }}>
          <div className={'spam-track' + (lane % 2 ? ' rev' : '')} style={{ animationDuration: (150 + lane * 26) + 's' }}>{cells}{cells}</div>
        </div>
      ))}
    </div>
  );
}
