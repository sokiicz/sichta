/**
 * Online sezení: kód místnosti a přezdívka. Token drží klient v localStorage
 * už dřív, ale bez kódu a jména se po obnovení stránky nemá kam vrátit.
 * Čerstvé sezení se obnoví samo, starší se jen nabídne na úvodu.
 */
const KLIC_SEZENI = 'sichta:sezeni';

export const CERSTVE_SEZENI = 3 * 60 * 60 * 1000;

export interface Sezeni { kod: string; jmeno: string; kdy: number }

export function nacistSezeni(): Sezeni | null {
  try {
    const r = localStorage.getItem(KLIC_SEZENI);
    if (!r) return null;
    const s = JSON.parse(r) as Sezeni;
    return s && typeof s.kod === 'string' && typeof s.jmeno === 'string' ? s : null;
  } catch { return null; }
}

export function ulozitSezeni(s: Sezeni | null) {
  try {
    if (s) localStorage.setItem(KLIC_SEZENI, JSON.stringify(s));
    else localStorage.removeItem(KLIC_SEZENI);
  } catch { /* soukromé okno */ }
}

/**
 * Po pádu aplikace se sezení neobnoví samo, jen se nabídne na úvodu.
 * Jinak by obnovení stránky vracelo hráče pořád do téže chyby.
 */
export function odlozitSezeni() {
  const s = nacistSezeni();
  if (s) ulozitSezeni({ ...s, kdy: 0 });
}
