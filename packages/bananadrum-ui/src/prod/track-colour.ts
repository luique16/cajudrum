import type { TrackView } from 'bananadrum-core/types';


const colourCount = {blue:0, purple:0, green:0, orange:0, yellow:0};
const trackColourMap:{[trackId:number]:string} = {};


// Return a hsl() colour value
export function getTrackColour(track:TrackView): string {
  if (!trackColourMap[track.id]) {
    const colourGroup = track.instrument.colourGroup;
    trackColourMap[track.id] = allColours[colourGroup][colourCount[colourGroup] % allColours[colourGroup].length];
    colourCount[colourGroup]++;
  }

  return trackColourMap[track.id];
}


// The representative colour of a colour group, for places that only
// know an instrument's group (e.g. the mini-preview in Meus beats,
// where there is no live Track to ask getTrackColour about).
export function getColourGroupColour(colourGroup:string): string {
  return allColours[colourGroup]?.[0] ?? 'hsl(0, 0%, 45%)';
}


// We have certain color categories that instruments fall into
// And an inverted colour for selections
const allColours: {[colourName:string]:string[]} = {
  // kitchen, cymbols
  yellow: [
    'hsl(8, 70%, 55%)',
    'hsl(12, 75%, 58%)',
    'hsl(16, 80%, 62%)',
    'hsl(20, 85%, 66%)',
    'hsl(24, 90%, 70%)',
    'hsl(28, 95%, 74%)'
  ],
  // High-mids: tamborims, repaniques
  orange: [
    'hsl(25, 80%, 63%)',
    'hsl(27, 84%, 66%)',
    'hsl(29, 88%, 69%)',
    'hsl(31, 92%, 73%)',
    'hsl(33, 96%, 76%)',
    'hsl(35, 100%, 79%)'
  ],
  // Mids: snare, caixa
  green: [
    'hsl(110, 45%, 45%)',
    'hsl(108, 45%, 52%)',
    'hsl(106, 45%, 59%)',
    'hsl(104, 45%, 66%)',
    'hsl(102, 45%, 73%)',
    'hsl(100, 45%, 80%)'
  ],
  // Low-mids: toms, timba, congas
  blue: [
    'hsl(200, 97%, 51%)',
    'hsl(196, 97%, 54%)',
    'hsl(192, 97%, 57%)',
    'hsl(188, 98%, 60%)',
    'hsl(184, 98%, 63%)',
    'hsl(180, 98%, 66%)'
  ],
  // surdos, bass drums
  purple: [
    'hsl(268, 61%, 69%)',
    'hsl(272, 69%, 73%)',
    'hsl(276, 77%, 77%)',
    'hsl(280, 85%, 81%)',
    'hsl(284, 93%, 85%)',
    'hsl(288, 100%, 89%)'
  ]
};
