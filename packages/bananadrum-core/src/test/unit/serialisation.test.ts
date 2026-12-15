// This import must stay first: it installs the AudioContext/fetch mocks
// that Library/loadAudio need when the serialisers are imported below.
import '../lib/set-global-mocks.js';

import bigInt from 'big-integer';
import { describe, it, assert } from 'vitest'
import { convertToBaseN, interpretAsBaseN, urlDecodeNumber, urlEncodeNumber } from '../../prod/serialisation/numeric_functions.js';
import { getShareLink } from '../../prod/serialisation/url.js';
import { getLibrary } from '../../prod/Library.js';
import type { ArrangementSnapshot } from '../../prod/types/snapshots.js';



describe('URL encoding numbers', function() {
  it('decodes up to 100000 back to the same number', () => {
    const limit = bigInt(100000);

    for (let integer = bigInt.zero; integer.lesser(limit); integer = integer.plus(1)) {
      const encoded = urlEncodeNumber(integer);
      const decoded = urlDecodeNumber(encoded);
      assert(decoded.equals(integer), integer + ` -> ${encoded} -> ${decoded}`);
    }
  });
});

describe('Base N conversion', function() {
  it('Encodes/decodes random numbers', () => {
    for (let testCase = 0; testCase < 20; testCase++) {
      const {digits:originalDigits, base} = generateRandomBaseNNumber();
      const numberAsBigInt = interpretAsBaseN(originalDigits, base);
      const convertedDigits = convertToBaseN(numberAsBigInt, base);

      // Add leading zeroes to make arrays the same length
      while (convertedDigits.length < originalDigits.length)
        convertedDigits.unshift(0);

      convertedDigits.some((convertedDigit, index) => {
        assert(
          convertedDigit === originalDigits[index],
          `Base ${base} conversion failed on digit ${index}. Expected ${originalDigits[index]} but got ${convertedDigit}. `
          + `BigInt number: ${numberAsBigInt}. Original array:\n ${originalDigits}\n Converted array:\n ${convertedDigits}`
        );
      });
    }
  });
});

describe('URL encoding base-N numbers', function() {
  it('Encodes/decodes random numbers', () =>{
    for (let testCase = 0; testCase < 20; testCase++) {
      const {digits:originalDigits, base} = generateRandomBaseNNumber();
      const numberAsBigInt = interpretAsBaseN(originalDigits, base);
      const numberAsUrl = urlEncodeNumber(numberAsBigInt);
      const convertedUrl = urlDecodeNumber(numberAsUrl);
      const convertedDigits = convertToBaseN(convertedUrl, base);

      // Add leading zeroes to make arrays the same length
      while (convertedDigits.length < originalDigits.length)
        convertedDigits.unshift(0);

      convertedDigits.some((convertedDigit, index) => {
        assert(
          convertedDigit === originalDigits[index],
          `Base ${base} conversion failed on digit ${index}. Expected ${originalDigits[index]} but got ${convertedDigit}.\n`
          + `BigInt number:\n${numberAsBigInt}.\n Original array:\n ${originalDigits}\n Converted array:\n ${convertedDigits}`
          + `URL: ${numberAsUrl}\nURL into number: ${convertedUrl}`
        );
      });
    }
  });
});


describe('Share link', function() {
  // The serialiser asks the Library how many note styles an instrument has,
  // so register a minimal one for the snapshot below.
  getLibrary().load([{
    id: 'share-test-inst',
    displayOrder: 0,
    displayName: 'Share Test',
    icon: '',
    colourGroup: 'blue',
    packedNoteStyles: [
      {id: '1', file: 'one.mp3', symbol: {string: '1'}},
      {id: '2', file: 'two.mp3', symbol: {string: '2'}}
    ]
  }]);

  const snapshot:ArrangementSnapshot = {
    title: 'Meu Beat',
    timeParams: {timeSignature:'2/4', tempo:120, length:2, pulse:'1/4', stepResolution:4},
    tracks: [{id:1, instrumentId:'share-test-inst', notes:['1','0','1','0'], polyrhythms:[]}]
  };

  it('points to the Caju Drum site, not bananadrum.net', () => {
    const link = getShareLink(snapshot);
    assert(link.startsWith('https://luique16.github.io/cajudrum/?'), link);
    assert(!link.includes('bananadrum.net'), link);
  });

  it('keeps the title and composition params', () => {
    const link = getShareLink(snapshot);
    assert(link.includes('?t=Meu%20Beat&a2='), link);
    const untitled = getShareLink({...snapshot, title:''});
    assert(untitled.startsWith('https://luique16.github.io/cajudrum/?a2='), untitled);
  });
});


function generateRandomBaseNNumber() {
  const base = randomInt(2, 20);
  const numColumns = randomInt(4, 200);
  const digits:number[] = new Array(numColumns);
  for (let column = 0; column < numColumns; column++)
    digits[column] = randomInt(0, base);

  return {digits, base};
}


function randomInt(min:number, max:number): number {
  const range = max - min;
  const randomNumber = Math.floor(Math.random() * range);
  return randomNumber + min;
}
