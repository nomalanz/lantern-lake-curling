// The two clubs of Lantern Lake: their colours (the Loons in gold, the player's side by default;
// the Ravens in crimson, the AI's), and the four curlers of each rink, each with a name and their
// own toque, scarf and pom-pom so they can be told apart on the ice. Everything that paints a team
// or names a curler reads here.

export const TEAMS = Object.freeze([
  Object.freeze({
    name: 'Loons',
    longName: 'Lantern Lake Loons',
    handle: '#f4c542',
    handleDark: '#a87a12',
    handleLight: '#fff1b8',
    jacket: '#e9b23a',
    jacketDark: '#8a5f12',
    toque: '#2d3f8f',
    text: '#ffd866',
  }),
  Object.freeze({
    name: 'Ravens',
    longName: 'Ridgeback Ravens',
    handle: '#e0384f',
    handleDark: '#8c1527',
    handleLight: '#ffb3bd',
    jacket: '#c92f45',
    jacketDark: '#6e1020',
    toque: '#1d1d2b',
    text: '#ff7a8a',
  }),
]);

/** Positions in throwing order: the lead throws stones 1-2, the second 3-4, the third 5-6, the skip 7-8. */
export const POSITIONS = Object.freeze(['Lead', 'Second', 'Third', 'Skip']);

const curler = (name, toque, scarf, pom) => Object.freeze({ name, short: name.split(' ')[0], toque, scarf, pom });

/** Each club's lead, second, third and skip. The Ravens' skip is whichever AI skip was chosen (see skip-styles). */
export const ROSTERS = Object.freeze([
  Object.freeze([
    curler('Maren Voss', '#2d3f8f', '#7fd3ff', '#ffffff'),
    curler('Tobi Okafor', '#1f7a5c', '#ffe066', '#ff9f43'),
    curler('Ines Larkin', '#7a2d8f', '#ff8fb1', '#ffe066'),
    curler('Oda Strand', '#f2f0e6', '#2d3f8f', '#e9b23a'),
  ]),
  Object.freeze([
    curler('Juno Pike', '#3a3a4a', '#ffd0d6', '#ffffff'),
    curler('Bram Kettle', '#0f5f6e', '#f2f0e6', '#ff7a8a'),
    curler('Lise Marrow', '#5a4632', '#ffb35c', '#2b2b38'),
    curler('Wren Adair', '#1d1d2b', '#e0384f', '#f2f0e6'),
  ]),
]);

/**
 * Who does what for `team`'s stone number `n` (1-8): the thrower by the rotation, the curler
 * holding the broom (the skip, or the third when the skip throws), and the two sweepers.
 * `skip` replaces the roster's skip (the chosen AI skip for the Ravens).
 */
export function crewForStone(team, n, skip = null) {
  const players = ROSTERS[team].map((player, i) => (i === 3 && skip ? skip : player));
  const slot = Math.min(3, Math.max(0, Math.floor((n - 1) / 2)));
  const holder = slot === 3 ? 2 : 3;
  const sweepers = [0, 1, 2, 3].filter((i) => i !== slot && i !== holder).map((i) => players[i]);
  return { thrower: players[slot], position: POSITIONS[slot], holder: players[holder], sweepers };
}

export const RINK = Object.freeze({
  name: 'LANTERN LAKE',
  tagline: 'Midnight Bonspiel',
  cup: 'the Lantern Cup',
});
