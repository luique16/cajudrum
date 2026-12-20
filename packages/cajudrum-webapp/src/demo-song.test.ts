import { describe, expect, it } from 'vitest';
import { demoArrangement } from './demo-song';

describe('default arrangement', () => {
  it('matches the shared Samba base beat', () => {
    expect(demoArrangement).toEqual({
      composition: '4-4.110.1.1-4.16.ayG5958.11KrCVK.21ogRc.3auauauau.5Bn6Xf3.61yikFh.7sFGa2Z.8SLHS.9Hgm',
      version: 2,
      title: 'Samba base'
    });

    const [timeSignature, tempo] = demoArrangement.composition.split('.');
    expect(timeSignature).toBe('4-4');
    expect(Number(tempo)).toBe(110);
    expect(`?t=${encodeURIComponent(demoArrangement.title)}&a2=${demoArrangement.composition}`)
      .toBe('?t=Samba%20base&a2=4-4.110.1.1-4.16.ayG5958.11KrCVK.21ogRc.3auauauau.5Bn6Xf3.61yikFh.7sFGa2Z.8SLHS.9Hgm');
  });
});
