import { describe, expect, it } from 'vitest';
import {
  formatoveBity, maskuje, pevneVzory, poradiDat, poziceZarovnani, reedSolomon, zakodovat, type Qr,
} from './qr';

// Galoisovo těleso přes tabulky logaritmů, nezávisle na násobení v qr.ts.
const EXP: number[] = [];
const LOG: number[] = new Array(256).fill(0);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 0x100) x ^= 0x11d;
}
const nasobit = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[(LOG[a]! + LOG[b]!) % 255]!);

/** [počet bloků, opravných slov na blok] pro úroveň M, z tabulky normy. */
const BLOKY_M: Record<number, [number, number]> = { 1: [1, 10], 2: [1, 16], 3: [1, 26], 4: [2, 18], 5: [2, 24], 6: [4, 16] };
/** Celkem kódových slov a zbytkových bitů podle verze, z tabulky normy. */
const KAPACITA: Record<number, [number, number]> = { 1: [26, 0], 2: [44, 7], 3: [70, 7], 4: [100, 7], 5: [134, 7], 6: [172, 7] };

/** Přečte matici zpátky na text, jako by ji četl telefon. Při chybě spadne. */
function precist(qr: Qr): string {
  const m = qr.moduly;
  const n = qr.velikost;
  const prvni: Array<[number, number]> = [];
  for (let i = 0; i <= 5; i++) prvni.push([8, i]);
  prvni.push([8, 7], [8, 8], [7, 8]);
  for (let i = 9; i < 15; i++) prvni.push([14 - i, 8]);
  const druha: Array<[number, number]> = [];
  for (let i = 0; i < 8; i++) druha.push([n - 1 - i, 8]);
  for (let i = 8; i < 15; i++) druha.push([8, n - 15 + i]);
  const cist = (poz: Array<[number, number]>) => poz.reduce((a, [x, y], i) => a | (m[y]![x] ? 1 << i : 0), 0);

  const bity = cist(prvni);
  expect(cist(druha)).toBe(bity);
  expect(m[n - 8]![8]).toBe(true);
  const format = (bity ^ 0x5412) >>> 10;
  const maska = format & 7;
  expect(format >>> 3).toBe(0); // úroveň M
  expect(formatoveBity(0, maska)).toBe(bity);

  const { pevne } = pevneVzory(qr.verze);
  const data = poradiDat(pevne).map(([x, y]) => m[y]![x] !== maskuje(maska, x, y));
  const [celkem] = KAPACITA[qr.verze]!;
  const slova: number[] = [];
  for (let i = 0; i < celkem; i++) slova.push(data.slice(i * 8, i * 8 + 8).reduce((a, b) => (a << 1) | Number(b), 0));

  const [bloku, ecc] = BLOKY_M[qr.verze]!;
  const delka = celkem / bloku - ecc;
  const bloky = Array.from({ length: bloku }, () => [] as number[]);
  let k = 0;
  for (let i = 0; i < delka; i++) for (const b of bloky) b.push(slova[k++]!);
  for (let i = 0; i < ecc; i++) for (const b of bloky) b.push(slova[k++]!);

  // Syndromy: platné kódové slovo má v kořenech generátoru nulu.
  for (const b of bloky) {
    for (let j = 0; j < ecc; j++) {
      const koren = EXP[j]!;
      expect(b.reduce((s, x) => nasobit(s, koren) ^ x, 0)).toBe(0);
    }
  }

  const proud = bloky.flatMap((b) => b.slice(0, delka)).flatMap((x) => Array.from({ length: 8 }, (_, i) => (x >>> (7 - i)) & 1));
  const precistBity = (od: number, kolik: number) => proud.slice(od, od + kolik).reduce((a, b) => (a << 1) | b, 0);
  expect(precistBity(0, 4)).toBe(0b0100);
  const pocet = precistBity(4, 8);
  const bajty = Array.from({ length: pocet }, (_, i) => precistBity(12 + i * 8, 8));
  return new TextDecoder().decode(new Uint8Array(bajty));
}

describe('QR kód', () => {
  it('Reed-Solomon sedí na příkladu HELLO WORLD 1-M', () => {
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    expect(reedSolomon(data, 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  it('formátové bity odpovídají tabulce normy', () => {
    expect(formatoveBity(1, 0)).toBe(0b111011111000100); // L, maska 0
    expect(formatoveBity(0, 0)).toBe(0b101010000010010); // M, maska 0
    expect(formatoveBity(3, 0)).toBe(0b011010101011111); // Q, maska 0
    expect(formatoveBity(2, 0)).toBe(0b001011010001001); // H, maska 0
  });

  it('zarovnávací vzory jsou tam, kde je má norma', () => {
    expect(poziceZarovnani(1)).toEqual([]);
    expect(poziceZarovnani(2)).toEqual([6, 18]);
    expect(poziceZarovnani(4)).toEqual([6, 26]);
    expect(poziceZarovnani(6)).toEqual([6, 34]);
    expect(poziceZarovnani(7)).toEqual([6, 22, 38]);
  });

  it('pro data zbývá přesně tolik modulů, kolik říká norma', () => {
    for (let v = 1; v <= 6; v++) {
      const { pevne } = pevneVzory(v);
      const [celkem, zbytek] = KAPACITA[v]!;
      expect(poradiDat(pevne)).toHaveLength(celkem * 8 + zbytek);
    }
  });

  it('hledací vzory a časování sedí v rozích', () => {
    const qr = zakodovat('https://sichta.sokiicz.workers.dev/?k=B7Z4P6')!;
    const n = qr.velikost;
    for (const [x0, y0] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      for (let i = 0; i < 7; i++) {
        expect(qr.moduly[y0!]![x0! + i]).toBe(true);
        expect(qr.moduly[y0! + 3]![x0! + i]).toBe(i !== 1 && i !== 5);
      }
    }
    for (let i = 8; i < n - 8; i++) expect(qr.moduly[6]![i]).toBe(i % 2 === 0);
  });

  it('odkaz do šatny jde přečíst zpátky', () => {
    for (const text of [
      'https://sichta.sokiicz.workers.dev/?k=B7Z4P6',
      'http://localhost:5173/?k=ABC123',
      'HELLO WORLD',
      'a',
      'Šichta: kód ŽLUŤOUČKÝ',
    ]) {
      const qr = zakodovat(text)!;
      expect(qr).not.toBeNull();
      expect(precist(qr)).toBe(text);
    }
  });

  it('odkaz do šatny se vejde do malé verze', () => {
    expect(zakodovat('https://sichta.sokiicz.workers.dev/?k=B7Z4P6')!.verze).toBeLessThanOrEqual(4);
  });

  it('dlouhý text vrátí null, ne rozbitý kód', () => {
    // 6-M nese 108 datových slov, po hlavičce režimu a délky zbude 106 bajtů.
    expect(zakodovat('x'.repeat(107))).toBeNull();
    const nejdelsi = 'x'.repeat(106);
    expect(zakodovat(nejdelsi)!.verze).toBe(6);
    expect(precist(zakodovat(nejdelsi)!)).toBe(nejdelsi);
  });
});
