import { describe, expect, it } from 'vitest';
import { jeZabrana } from './lobby';

describe('nabídka přezdívek', () => {
  it('zabraná přezdívka se pozná bez ohledu na velikost písmen', () => {
    expect(jeZabrana('MISTR', ['mistr'])).toBe(true);
    expect(jeZabrana('Noční', ['NOČNÍ'])).toBe(true);
  });

  it('počítá i přezdívku rozlišenou číslem', () => {
    expect(jeZabrana('MISTR', ['MISTR 2'])).toBe(true);
    expect(jeZabrana('MISTR', ['MISTROVÁ'])).toBe(false);
    expect(jeZabrana('MISTR', ['MISTR X'])).toBe(false);
  });

  it('prázdná přezdívka zabraná není', () => {
    expect(jeZabrana('  ', ['MISTR'])).toBe(false);
  });
});
