/**
 * QR kód pro odkaz do šatny. Vlastní kodér bez závislostí: odkaz má kolem
 * padesáti znaků a na to stačí bajtový režim, úroveň opravy M a verze 1 až 6.
 * Knihovna by stála víc, než kolik je tady kódu, a do rozpočtu načítání
 * (obrazovky.md §4) se nevejde nic navíc.
 *
 * Postup je podle normy ISO/IEC 18004, stejně jako u referenční implementace
 * Project Nayuki. Testy v qr.test.ts kontrolují Reed-Solomona na příkladu
 * z normy, formátové bity a zpětné přečtení celé matice.
 */

/** Matice modulů, `true` je tmavý. Řádky jsou y, sloupce x. */
export interface Qr { velikost: number; verze: number; moduly: boolean[][] }

/** Úroveň opravy M snese poškození zhruba 15 %, dost na odlesk displeje. */
const ECC_NA_BLOK = [-1, 10, 16, 26, 18, 24, 16];
const POCET_BLOKU = [-1, 1, 1, 1, 2, 2, 4];
const MAX_VERZE = 6;
/** Formátové bity úrovně M jsou 00. */
const UROVEN_M = 0;

// ---------------------------------------------------------------- Galoisovo těleso

function nasobit(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

function delitel(stupen: number): number[] {
  const vysledek = new Array<number>(stupen).fill(0);
  vysledek[stupen - 1] = 1;
  let koren = 1;
  for (let i = 0; i < stupen; i++) {
    for (let j = 0; j < stupen; j++) {
      vysledek[j] = nasobit(vysledek[j]!, koren);
      if (j + 1 < stupen) vysledek[j] = vysledek[j]! ^ vysledek[j + 1]!;
    }
    koren = nasobit(koren, 0x02);
  }
  return vysledek;
}

/** Opravné kódy Reed-Solomona pro jeden blok dat. */
export function reedSolomon(data: readonly number[], stupen: number): number[] {
  const d = delitel(stupen);
  const zbytek = new Array<number>(stupen).fill(0);
  for (const b of data) {
    const faktor = b ^ zbytek.shift()!;
    zbytek.push(0);
    for (let i = 0; i < stupen; i++) zbytek[i] = zbytek[i]! ^ nasobit(d[i]!, faktor);
  }
  return zbytek;
}

// ---------------------------------------------------------------- rozměry

/** Moduly, které nesou data a opravu, po odečtení všech pevných vzorů. */
function surovychModulu(verze: number): number {
  let n = (16 * verze + 128) * verze + 64;
  if (verze >= 2) {
    const zarovnani = Math.floor(verze / 7) + 2;
    n -= (25 * zarovnani - 10) * zarovnani - 55;
  }
  return n;
}

const kodovychSlov = (verze: number) => Math.floor(surovychModulu(verze) / 8);
const datovychSlov = (verze: number) => kodovychSlov(verze) - ECC_NA_BLOK[verze]! * POCET_BLOKU[verze]!;

export function poziceZarovnani(verze: number): number[] {
  if (verze === 1) return [];
  const pocet = Math.floor(verze / 7) + 2;
  const krok = Math.ceil((verze * 4 + 4) / (pocet * 2 - 2)) * 2;
  const vysledek = [6];
  for (let p = verze * 4 + 17 - 7; vysledek.length < pocet; p -= krok) vysledek.splice(1, 0, p);
  return vysledek;
}

/** Formátové bity: úroveň opravy a maska, chráněné kódem BCH. */
export function formatoveBity(uroven: number, maska: number): number {
  const data = (uroven << 3) | maska;
  let zbytek = data;
  for (let i = 0; i < 10; i++) zbytek = (zbytek << 1) ^ ((zbytek >>> 9) * 0x537);
  return ((data << 10) | zbytek) ^ 0x5412;
}

// ---------------------------------------------------------------- data

function bajty(text: string): number[] {
  return Array.from(new TextEncoder().encode(text));
}

function datovaSlova(text: string, verze: number): number[] {
  const b = bajty(text);
  const bity: number[] = [];
  const pridat = (hodnota: number, delka: number) => {
    for (let i = delka - 1; i >= 0; i--) bity.push((hodnota >>> i) & 1);
  };
  pridat(0b0100, 4); // bajtový režim
  pridat(b.length, 8); // délka, verze 1 až 9 mají osm bitů
  for (const x of b) pridat(x, 8);

  const kapacita = datovychSlov(verze) * 8;
  pridat(0, Math.min(4, kapacita - bity.length)); // ukončení
  pridat(0, (8 - (bity.length % 8)) % 8);
  const slova: number[] = [];
  for (let i = 0; i < bity.length; i += 8) slova.push(bity.slice(i, i + 8).reduce((a, x) => (a << 1) | x, 0));
  for (let vypln = 0xec; slova.length < datovychSlov(verze); vypln ^= 0xec ^ 0x11) slova.push(vypln);
  return slova;
}

/** Rozdělí data do bloků, ke každému přidá opravu a bloky proplete. */
function proplest(data: number[], verze: number): number[] {
  const bloku = POCET_BLOKU[verze]!;
  const ecc = ECC_NA_BLOK[verze]!;
  const celkem = kodovychSlov(verze);
  const kratkych = bloku - (celkem % bloku);
  const kratky = Math.floor(celkem / bloku);

  const bloky: number[][] = [];
  for (let i = 0, k = 0; i < bloku; i++) {
    const delka = kratky - ecc + (i < kratkych ? 0 : 1);
    const dat = data.slice(k, k + delka);
    k += delka;
    const blok = [...dat, ...reedSolomon(dat, ecc)];
    // Krátký blok dostane prázdné místo, ať jdou všechny proplétat stejně.
    if (i < kratkych) blok.splice(delka, 0, -1);
    bloky.push(blok);
  }

  const vysledek: number[] = [];
  for (let i = 0; i <= kratky; i++) {
    for (const blok of bloky) if (blok[i] !== undefined && blok[i]! >= 0) vysledek.push(blok[i]!);
  }
  return vysledek;
}

// ---------------------------------------------------------------- matice

/** Pevné vzory a rezervovaná místa. Druhá matice říká, kam data nesmí. */
export function pevneVzory(verze: number): { moduly: boolean[][]; pevne: boolean[][] } {
  const n = verze * 4 + 17;
  const moduly = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const pevne = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const dat = (x: number, y: number, tmavy: boolean) => {
    if (x < 0 || y < 0 || x >= n || y >= n) return;
    moduly[y]![x] = tmavy;
    pevne[y]![x] = true;
  };

  // Časování.
  for (let i = 0; i < n; i++) {
    dat(6, i, i % 2 === 0);
    dat(i, 6, i % 2 === 0);
  }

  // Tři hledací vzory i s oddělovačem.
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]] as const) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        dat(cx + dx, cy + dy, d !== 2 && d !== 4);
      }
    }
  }

  // Zarovnávací vzory, kromě rohů s hledacími vzory.
  const poz = poziceZarovnani(verze);
  const posledni = poz.length - 1;
  poz.forEach((y, i) => poz.forEach((x, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === posledni) || (i === posledni && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) dat(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }));

  // Místo pro formátové bity a tmavý modul. Skutečné bity se zapíšou až s maskou.
  zapsatFormat(moduly, pevne, 0);
  return { moduly, pevne };
}

function zapsatFormat(moduly: boolean[][], pevne: boolean[][], bity: number) {
  const n = moduly.length;
  const bit = (i: number) => ((bity >>> i) & 1) === 1;
  const dat = (x: number, y: number, tmavy: boolean) => { moduly[y]![x] = tmavy; pevne[y]![x] = true; };

  for (let i = 0; i <= 5; i++) dat(8, i, bit(i));
  dat(8, 7, bit(6));
  dat(8, 8, bit(7));
  dat(7, 8, bit(8));
  for (let i = 9; i < 15; i++) dat(14 - i, 8, bit(i));

  for (let i = 0; i < 8; i++) dat(n - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) dat(8, n - 15 + i, bit(i));
  dat(8, n - 8, true);
}

/** Pořadí, ve kterém se data skládají do matice: cikcak po dvou sloupcích. */
export function poradiDat(pevne: boolean[][]): Array<[number, number]> {
  const n = pevne.length;
  const vysledek: Array<[number, number]> = [];
  for (let vpravo = n - 1; vpravo >= 1; vpravo -= 2) {
    if (vpravo === 6) vpravo = 5;
    for (let v = 0; v < n; v++) {
      for (let j = 0; j < 2; j++) {
        const x = vpravo - j;
        const nahoru = ((vpravo + 1) & 2) === 0;
        const y = nahoru ? n - 1 - v : v;
        if (!pevne[y]![x]) vysledek.push([x, y]);
      }
    }
  }
  return vysledek;
}

export function maskuje(maska: number, x: number, y: number): boolean {
  switch (maska) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: return ((((x + y) % 2) + ((x * y) % 3)) % 2) === 0;
  }
}

/** Trestné body podle normy. Maska s nejmenším trestem se čte nejlíp. */
function trest(m: boolean[][]): number {
  const n = m.length;
  let body = 0;
  const radek = (i: number, vodorovne: boolean) => Array.from({ length: n }, (_, k) => (vodorovne ? m[i]![k]! : m[k]![i]!));
  const vzorA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const vzorB = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];

  for (const vodorovne of [true, false]) {
    for (let i = 0; i < n; i++) {
      const r = radek(i, vodorovne);
      // Pět a víc stejných za sebou.
      let beh = 1;
      for (let k = 1; k <= n; k++) {
        if (k < n && r[k] === r[k - 1]) { beh++; continue; }
        if (beh >= 5) body += 3 + (beh - 5);
        beh = 1;
      }
      // Vzor podobný hledacímu.
      for (let k = 0; k + 11 <= n; k++) {
        const kus = r.slice(k, k + 11).map(Number);
        if (vzorA.every((v, z) => v === kus[z]) || vzorB.every((v, z) => v === kus[z])) body += 40;
      }
    }
  }
  // Čtverce 2 × 2 jedné barvy.
  for (let y = 0; y + 1 < n; y++) {
    for (let x = 0; x + 1 < n; x++) {
      const c = m[y]![x];
      if (c === m[y]![x + 1] && c === m[y + 1]![x] && c === m[y + 1]![x + 1]) body += 3;
    }
  }
  // Poměr tmavých modulů daleko od poloviny.
  const tmavych = m.reduce((a, r) => a + r.filter(Boolean).length, 0);
  body += Math.floor(Math.abs(tmavych * 20 - n * n * 10) / (n * n)) * 10;
  return body;
}

/** Zakóduje text. Vrátí null, když se do verze 6 nevejde. */
export function zakodovat(text: string): Qr | null {
  const delka = bajty(text).length;
  let verze = 1;
  while (verze <= MAX_VERZE && 4 + 8 + delka * 8 > datovychSlov(verze) * 8) verze++;
  if (verze > MAX_VERZE) return null;

  const slova = proplest(datovaSlova(text, verze), verze);
  const { moduly, pevne } = pevneVzory(verze);
  const poradi = poradiDat(pevne);
  poradi.forEach(([x, y], i) => {
    if (i < slova.length * 8) moduly[y]![x] = ((slova[i >>> 3]! >>> (7 - (i & 7))) & 1) === 1;
  });

  let nejlepsi: boolean[][] | null = null;
  let nejmensi = Infinity;
  for (let maska = 0; maska < 8; maska++) {
    const m = moduly.map((r) => [...r]);
    const p = pevne.map((r) => [...r]);
    for (const [x, y] of poradi) if (maskuje(maska, x, y)) m[y]![x] = !m[y]![x];
    zapsatFormat(m, p, formatoveBity(UROVEN_M, maska));
    const t = trest(m);
    if (t < nejmensi) { nejmensi = t; nejlepsi = m; }
  }
  return { velikost: moduly.length, verze, moduly: nejlepsi! };
}
