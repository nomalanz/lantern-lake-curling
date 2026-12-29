// The two clubs of Lantern Lake and their colours: the Loons (gold handles, the player's side by
// default) and the Ravens (crimson handles, the AI's). Everything that paints a team reads here.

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

export const RINK = Object.freeze({
  name: 'LANTERN LAKE',
  tagline: 'Midnight Bonspiel',
  cup: 'the Lantern Cup',
});
