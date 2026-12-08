import { useMemo, useState } from 'react';
import {
  Blok, Fajfka, Hlavicka, Obrazovka, Poznamka, Popisek, RadekHrace,
  Rostouci, Stitek, Tlacitko, TlacitkoOpatrne, Veta, Znacka, Zpet, useNizkyDisplej,
} from '../ui/primitives';
import { MAX_HRACU, MIN_HRACU, sestavaPro } from '../game/rules';
import { ABECEDA_KODU, DELKA_KODU } from '../game/kod';
import { jeDivokaSestava } from '../game/rules';
import type { Nastaveni } from '../game/types';
import { zaznamenat } from '../ui/telemetrie';
import { zakodovat } from '../ui/qr';

// ---------------------------------------------------------------- úvod

export function Uvod({ siteDostupna, chyba, rozehrana, onPokracovat, onZahodit, onZalozit, onPripojit, onHotSeat, onPravidla }: {
  siteDostupna: boolean; chyba?: string | null;
  /** V telefonu leží rozehraná partie. Nabídne se dřív než cokoliv nového. */
  rozehrana?: string | null;
  onPokracovat?: () => void;
  /** Rozehraná partie, která se nedá dohrát, nemá viset navěky. */
  onZahodit?: () => void;
  onZalozit: () => void; onPripojit: () => void; onHotSeat: () => void; onPravidla: () => void;
}) {
  // Nízký displej s nabídkou rozehrané partie: značka se schová a tlačítka
  // sníží, jinak by se nadpis ořízl. Úvod se neposouvá jako ostatní obrazovky.
  const nizky = useNizkyDisplej();
  const tesno = nizky && Boolean(rozehrana);
  const vyska = tesno ? 62 : 78;
  return (
    <Obrazovka rez>
      <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: tesno ? 12 : 24 }}>
        {!tesno && <Znacka velikost={nizky ? 72 : 96} />}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: tesno ? 6 : 10 }}>
          <span style={{ fontFamily: 'var(--font-nadpis)', fontSize: tesno ? 50 : 72, lineHeight: 0.88, letterSpacing: '0.04em', color: 'var(--ocel-50)' }}>
            ŠICHTA
          </span>
          <Stitek tlumeny>PRACANTI VS. SABOTÉŘI</Stitek>
        </div>
      </div>

      {chyba && <Poznamka varovna>{chyba}</Poznamka>}

      {rozehrana && onPokracovat && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Tlacitko druh="hlavni" onClick={onPokracovat} vyska={vyska} male>POKRAČOVAT V ROZEHRANÉ</Tlacitko>
          <Poznamka>{rozehrana}</Poznamka>
          {onZahodit && (
            <TlacitkoOpatrne vyska={tesno ? 40 : 46} onClick={onZahodit} potvrzeni="OPRAVDU ZAHODIT?">ZAHODIT ROZEHRANOU</TlacitkoOpatrne>
          )}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: tesno ? 8 : 11 }}>
        {siteDostupna ? (
          <>
            <Tlacitko druh="hlavni" onClick={onZalozit} vyska={vyska}>ZALOŽIT ŠICHTU</Tlacitko>
            <Tlacitko onClick={onPripojit} vyska={vyska}>PŘIPOJIT SE</Tlacitko>
            <Tlacitko druh="tichy" onClick={onHotSeat} vyska={tesno ? 48 : 58} male>JEN NA JEDNOM TELEFONU</Tlacitko>
          </>
        ) : (
          <>
            <Tlacitko druh="hlavni" onClick={onHotSeat} vyska={68} male>HRÁT NA JEDNOM TELEFONU</Tlacitko>
            <Poznamka>Hra po síti zatím není nastavená. Telefon si budete podávat dokola.</Poznamka>
          </>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: '3px solid var(--ram)', paddingTop: 15 }}>
        <span style={{ fontSize: 'var(--t-meta-size)', fontWeight: 600, color: 'var(--text-tlum)' }}>
          {MIN_HRACU} až {MAX_HRACU} hráčů
        </span>
        <button type="button" data-mereni="pravidla" onClick={onPravidla} style={{ border: 'none', background: 'none', padding: '8px 0', fontSize: 'var(--t-meta-size)', fontWeight: 700, letterSpacing: '0.12em', color: 'var(--text-akcent)' }}>
          PRAVIDLA
        </button>
      </div>
    </Obrazovka>
  );
}

// ---------------------------------------------------------------- přezdívka

const NAVRHY = [
  'MISTR', 'NOČNÍ', 'SVÁŘEČ', 'VRÁTNÝ', 'KOTELNÍK', 'PŘESČAS',
  'PÍCHAČKA', 'SIRÉNA', 'KLADIVO', 'JISKRA', 'ŠROUB', 'JEŘÁB',
];
const NABIZET = 6;

/** Je přezdívka u stolu zabraná? Stejná se rozliší číslem („MISTR 2"), i ta se počítá. */
export function jeZabrana(jmeno: string, obsazena: readonly string[]): boolean {
  const j = jmeno.trim().toLocaleUpperCase('cs');
  if (!j) return false;
  return obsazena.some((o) => {
    const x = o.trim().toLocaleUpperCase('cs');
    return x === j || (x.startsWith(`${j} `) && /^\d+$/.test(x.slice(j.length + 1)));
  });
}

export function Prezdivka({ vychozi, obsazena = [], onHotovo, onZpet, onPravidla }: {
  vychozi?: string;
  /** Přezdívky, které už u stolu někdo má. Z nabídky zmizí. */
  obsazena?: readonly string[];
  onHotovo: (jmeno: string) => void; onZpet: () => void; onPravidla: () => void;
}) {
  const [jmeno, setJmeno] = useState(vychozi ?? '');
  const platne = jmeno.trim().length > 0;
  const nabidka = NAVRHY.filter((n) => !jeZabrana(n, obsazena)).slice(0, NABIZET);
  const zabrana = jeZabrana(jmeno, obsazena);

  return (
    <Obrazovka>
      <div style={{ display: 'flex', alignItems: 'center', gap: 13, borderBottom: '3px solid var(--ram)', paddingBottom: 12 }}>
        <Zpet onClick={onZpet} />
        <h1 style={{ margin: 0, flexGrow: 1, fontFamily: 'var(--font-nadpis)', fontWeight: 400, fontSize: 26, letterSpacing: '0.05em' }}>
          JAK TI ŘÍKAT
        </h1>
        <button type="button" data-mereni="pravidla" onClick={onPravidla} style={{ border: 'none', background: 'none', padding: '8px 0', fontSize: 12, fontWeight: 700, letterSpacing: '0.14em', color: 'var(--text-akcent)' }}>
          PRAVIDLA
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label htmlFor="prezdivka"><Popisek>PŘEZDÍVKA</Popisek></label>
        <input
          id="prezdivka" type="text" value={jmeno} maxLength={12} autoComplete="nickname"
          onChange={(e) => setJmeno(e.target.value)}
          style={{
            width: '100%', minHeight: 64, padding: '0 16px',
            border: 'var(--ram-akce) solid var(--rez-400)', background: 'rgba(0,0,0,0.25)',
            color: 'var(--ocel-50)', fontFamily: 'var(--font-nadpis)', fontSize: 34, letterSpacing: '0.04em',
          }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12, fontWeight: 600, color: zabrana ? 'var(--text-akcent)' : 'var(--text-tlum)' }}>
          <span>{zabrana ? 'Tuhle už u stolu někdo má. Dostane číslo, nebo vyber jinou.' : 'Uvidí ji celý stůl. Stejná se rozliší číslem.'}</span>
          <span style={{ fontFamily: 'var(--font-nadpis)' }}>{jmeno.length} / 12</span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        <Popisek>NEBO SI VEM JEDNU Z TĚCHHLE</Popisek>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {nabidka.map((n) => (
            <button
              key={n} type="button" data-mereni="navrh-jmena" onClick={() => setJmeno(n)}
              style={{
                minHeight: 44, padding: '11px 14px',
                border: 'var(--ram-blok) solid var(--ram)', background: 'var(--blok)',
                color: 'var(--text)', fontFamily: 'var(--font-nadpis)', fontSize: 17, letterSpacing: '0.04em',
              }}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <Rostouci zarovnat="dolu" style={{ minHeight: 0 }}>
        <Poznamka>Ber takovou, na kterou se dá zavolat přes stůl. Budete na sebe celý večer křičet.</Poznamka>
      </Rostouci>

      <Tlacitko druh={platne ? 'hlavni' : 'tichy'} vyska={68} onClick={platne ? () => onHotovo(jmeno.trim()) : undefined}>
        DO ŠATNY
      </Tlacitko>
    </Obrazovka>
  );
}

// ---------------------------------------------------------------- QR kód

/**
 * QR kód s odkazem do šatny. Tmavé moduly na kostní bílé: inverzní kód
 * (světlý na tmavém) spousta foťáků nepřečte. `okraj` je tichá zóna
 * v modulech, norma chce čtyři, z blízka stačí dva.
 */
function QrKod({ text, velikost, okraj = 4 }: { text: string; velikost: number | string; okraj?: number }) {
  const qr = useMemo(() => zakodovat(text), [text]);
  if (!qr) return null;
  const n = qr.velikost + okraj * 2;
  let d = '';
  qr.moduly.forEach((radek, y) => radek.forEach((tmavy, x) => {
    if (tmavy) d += `M${x + okraj} ${y + okraj}h1v1h-1z`;
  }));
  return (
    <svg
      viewBox={`0 0 ${n} ${n}`} width={velikost} height={velikost} shapeRendering="crispEdges"
      role="img" aria-label="QR kód s odkazem do šatny" style={{ display: 'block' }}
    >
      <rect width={n} height={n} style={{ fill: 'var(--ocel-100)' }} />
      <path d={d} style={{ fill: 'var(--ocel-900)' }} />
    </svg>
  );
}

/** Zvětšený QR kód přes celý displej, ať ho jde naskenovat přes stůl. */
function VelkyQr({ odkaz, kod, onZavrit }: { odkaz: string; kod: string; onZavrit: () => void }) {
  return (
    <div
      role="dialog" aria-modal="true" aria-label="QR kód šichty"
      style={{
        position: 'fixed', inset: 0, zIndex: 50, background: 'var(--ocel-900)',
        display: 'flex', flexDirection: 'column', gap: 'var(--mezera-m)',
        padding: 'var(--okraj)',
        paddingTop: 'max(var(--okraj), env(safe-area-inset-top))',
        paddingBottom: 'max(var(--okraj), env(safe-area-inset-bottom))',
      }}
    >
      <div style={{ flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 20, textAlign: 'center' }}>
        <Popisek>KÓD ŠICHTY</Popisek>
        <div style={{ fontFamily: 'var(--font-nadpis)', fontSize: 40, lineHeight: 1, letterSpacing: '0.12em', color: 'var(--text-akcent)' }}>{kod}</div>
        <QrKod text={odkaz} velikost="min(84vw, 52vh, 380px)" />
        <div style={{ fontSize: 'var(--t-prose-size)', lineHeight: 1.6, color: 'var(--text)', maxWidth: 300 }}>
          Namiř na kód foťák telefonu. Otevře se šichta a zbývá jen přezdívka.
        </div>
      </div>
      <Tlacitko druh="hlavni" vyska={62} onClick={onZavrit}>ZAVŘÍT</Tlacitko>
    </div>
  );
}

function TlacitkoPoslat({ poslano, onClick, podKodem }: { poslano: boolean; onClick: () => void; podKodem?: boolean }) {
  return (
    <button
      type="button" data-mereni="sdilet" onClick={onClick}
      style={{
        alignSelf: podKodem ? 'flex-start' : 'center', marginTop: podKodem ? 5 : 0,
        flexShrink: 0, minHeight: 44, padding: '0 13px',
        border: '3px solid var(--ram)', background: 'var(--blok)',
        fontFamily: 'var(--font-nadpis)', fontSize: 14, letterSpacing: '0.1em', whiteSpace: 'nowrap',
        color: poslano ? 'var(--patina-400)' : 'var(--text)',
      }}
    >
      {poslano ? 'HOTOVO' : 'POSLAT'}
    </button>
  );
}

// ---------------------------------------------------------------- šatna

export interface HracVSatne { id: string; jmeno: string; zakladatel: boolean; pripojeny: boolean }

export function Satna({
  kod, odkaz, nastaveni, hraci, jaId, jsemZakladatel, onZacit, onPridat, onNastaveniHry, onPravidla, onVyhodit,
}: {
  /** Kód k nahlášení. null na jednom telefonu, kde ho není komu posílat. */
  kod: string | null; odkaz?: string | null;
  /** Nastavení stolu: z něj se počítá limit šicht v přehledu. */
  nastaveni?: Nastaveni;
  hraci: HracVSatne[]; jaId: string | null; jsemZakladatel: boolean;
  onZacit: () => void;
  /** Jen na jednom telefonu: další hráč se přidává tady, ne přes odkaz. */
  onPridat?: () => void;
  onNastaveniHry: () => void; onPravidla: () => void;
  /** Jen zakladatel a jen online: vyhodit hráče, který tu nemá co dělat. */
  onVyhodit?: (id: string) => void;
}) {
  const pritomni = hraci.filter((h) => h.pripojeny);
  const dost = pritomni.length >= MIN_HRACU;
  const sestava = dost ? sestavaPro(pritomni.length, nastaveni?.uroven, nastaveni?.limitPosun) : null;
  const muzePridat = Boolean(onPridat) && hraci.length < MAX_HRACU;
  const [poslano, setPoslano] = useState(false);
  const [velkyQr, setVelkyQr] = useState(false);
  const nizky = useNizkyDisplej();

  // Kód jde přečíst nahlas, ale odkaz je rychlejší. Systémové sdílení má
  // každý telefon, schránka je záloha pro prohlížeče, co ho neumí.
  const poslatOdkaz = async () => {
    if (!odkaz) return;
    try {
      const umiSdilet = typeof navigator.share === 'function';
      if (umiSdilet) await navigator.share({ title: 'Šichta', text: `Kód šichty: ${kod}`, url: odkaz });
      else await navigator.clipboard.writeText(odkaz);
      zaznamenat('sdilet_odkaz', { detail: umiSdilet ? 'share' : 'schranka' });
      setPoslano(true);
      setTimeout(() => setPoslano(false), 2200);
    } catch {
      // zavřené sdílení není chyba, člověk si to rozmyslel
    }
  };

  const odkazVHlavicce = (barva: string) => ({
    border: 'none', background: 'none', padding: '8px 0', fontSize: 12, fontWeight: 700, letterSpacing: '0.16em', color: barva,
  } as const);

  return (
    <Obrazovka>
      <Hlavicka
        nadpis="ŠATNA"
        vpravo={
          <span style={{ display: 'flex', gap: 14 }}>
            <button type="button" data-mereni="pravidla" onClick={onPravidla} style={odkazVHlavicce('var(--text-tlum)')}>
              PRAVIDLA
            </button>
            {jsemZakladatel && (
              <button type="button" data-mereni="nastaveni" onClick={onNastaveniHry} style={odkazVHlavicce('var(--text-akcent)')}>
                NASTAVENÍ
              </button>
            )}
          </span>
        }
      />

      {kod && (
        // Nováček u stolu si QR kód naskenuje foťákem a skončí rovnou u přezdívky.
        // Ťuknutím se kód zvětší přes celý displej. Na nízkém displeji zůstává
        // blok stejně nízký jako dřív a QR je jen malý, jinak by se ze šatny
        // vytlačil seznam hráčů.
        <Blok silny style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: nizky ? 10 : 12, padding: '12px 16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, minWidth: 0, flexGrow: 1 }}>
            <Popisek>KÓD ŠICHTY</Popisek>
            <span style={{ fontFamily: 'var(--font-nadpis)', fontSize: nizky ? 30 : 34, lineHeight: 1, letterSpacing: '0.12em', color: 'var(--text-akcent)' }}>
              {kod}
            </span>
            {odkaz && !nizky && <TlacitkoPoslat podKodem poslano={poslano} onClick={poslatOdkaz} />}
          </div>
          {odkaz && nizky && <TlacitkoPoslat poslano={poslano} onClick={poslatOdkaz} />}
          {odkaz && (
            <button
              type="button" data-mereni="qr" onClick={() => setVelkyQr(true)} aria-label="Zvětšit QR kód"
              style={{ flexShrink: 0, padding: 0, border: 'none', background: 'none' }}
            >
              <QrKod text={odkaz} velikost={nizky ? 56 : 108} okraj={2} />
            </button>
          )}
        </Blok>
      )}

      {velkyQr && odkaz && kod && <VelkyQr odkaz={odkaz} kod={kod} onZavrit={() => setVelkyQr(false)} />}

      <Poznamka>
        Poprvé u stolu? Ať si každý projde PRAVIDLA nahoře, na svém telefonu.
        Tři minuty. Pak rozhoduje jen to, jak hrajete a jak mluvíte.
      </Poznamka>

      <Blok style={{ flexGrow: 1, flexShrink: 1, minHeight: 150, overflowY: 'auto', overscrollBehavior: 'contain' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Popisek>SEŠLI SE</Popisek>
          <span style={{ fontFamily: 'var(--font-nadpis)', fontSize: 19, color: 'var(--text-akcent)' }}>
            {pritomni.length} / {MAX_HRACU}
          </span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {hraci.map((h) => (
            <RadekHrace
              key={h.id} jmeno={h.jmeno.toUpperCase()}
              stav={!h.pripojeny ? 'pryc' : h.id === jaId ? 'ty' : 'hotovo'}
              vpravo={
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {!h.pripojeny ? <Stitek tlumeny>ODPOJEN</Stitek> : h.zakladatel ? <Stitek>ZAKLADATEL</Stitek> : <Fajfka />}
                  {onVyhodit && jsemZakladatel && h.id !== jaId && (
                    <button
                      type="button" data-mereni="vyhodit" onClick={() => onVyhodit(h.id)} aria-label={`Vyhodit ${h.jmeno}`}
                      style={{ width: 44, height: 44, border: '2px solid var(--ram-tlum)', background: 'transparent', color: 'var(--ocel-400)', fontFamily: 'var(--font-nadpis)', fontSize: 18 }}
                    >
                      ×
                    </button>
                  )}
                </span>
              }
            />
          ))}
          {muzePridat ? (
            // Na jednom telefonu se další hráč přidává rovnou v seznamu, kde ho oko hledá.
            <button
              type="button" data-mereni="pridat-hrace" onClick={onPridat}
              style={{
                display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 52, textAlign: 'left',
                border: 'none', borderLeft: '4px dashed var(--rez-400)', background: 'transparent', padding: '11px 13px',
                fontFamily: 'var(--font-nadpis)', fontSize: 'var(--t-name-size)', letterSpacing: 'var(--t-name-ls)', color: 'var(--text-akcent)',
              }}
            >
              + PŘIDAT HRÁČE
            </button>
          ) : !dost && <RadekHrace jmeno="ČEKÁ SE" stav="cekame" />}
        </div>
      </Blok>

      {dost && jeDivokaSestava(pritomni.length) && (
        <Poznamka varovna>
          Pětka je tréninková partie. Kazí jen jeden, může se stát, že ho najdete
          hned, a vyvážit to nejde. Od šesti hráčů se hra pořádně rozjede.
        </Poznamka>
      )}

      {sestava && (
        <Blok style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px' }}>
          <span style={{ fontSize: 'var(--t-meta-size)', fontWeight: 600, color: 'var(--text)' }}>
            {pritomni.length} hráčů
          </span>
          <span style={{ fontFamily: 'var(--font-nadpis)', fontSize: 16, letterSpacing: '0.06em', color: 'var(--text-akcent)' }}>
            {sestava.saboteri} SAB · {sestava.limitSicht} ŠICHT
          </span>
        </Blok>
      )}

      {/* Jedno tlačítko dole: začít, nebo to, co začátku brání. */}
      {!jsemZakladatel ? (
        <Veta>Až vás bude dost, zakladatel šichtu spustí.</Veta>
      ) : dost ? (
        <Tlacitko druh="hlavni" vyska={62} onClick={onZacit}>ZAČÍT ŠICHTU</Tlacitko>
      ) : muzePridat ? (
        <Tlacitko druh="hlavni" vyska={62} onClick={onPridat}>PŘIDAT HRÁČE</Tlacitko>
      ) : (
        <Tlacitko druh="tichy" vyska={62}>{`CHYBÍ ${MIN_HRACU - pritomni.length}`}</Tlacitko>
      )}
    </Obrazovka>
  );
}

// ---------------------------------------------------------------- kód šichty

export function KodSichty({ onHotovo, onZpet, chyba }: {
  onHotovo: (kod: string) => void; onZpet: () => void; chyba?: string | null;
}) {
  const [kod, setKod] = useState('');
  const platny = kod.length === DELKA_KODU;
  const znaky = Array.from({ length: DELKA_KODU }, (_, i) => kod[i] ?? null);

  const pridat = (z: string) => setKod((k) => (k.length < DELKA_KODU ? k + z : k));
  const smazat = () => setKod((k) => k.slice(0, -1));

  return (
    <Obrazovka>
      <div style={{ display: 'flex', alignItems: 'center', gap: 13, borderBottom: '3px solid var(--ram)', paddingBottom: 12 }}>
        <Zpet onClick={onZpet} />
        <h1 style={{ margin: 0, fontFamily: 'var(--font-nadpis)', fontWeight: 400, fontSize: 26, letterSpacing: '0.05em' }}>
          KÓD ŠICHTY
        </h1>
      </div>

      <div style={{ display: 'flex', gap: 6 }}>
        {znaky.map((z, i) => (
          <div
            key={i}
            style={{
              flex: '1 1 0', minWidth: 0, height: 66,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: `3px solid ${z ? 'var(--rez-400)' : i === kod.length ? 'var(--ram-silny)' : 'var(--ram-tlum)'}`,
              background: z ? 'rgba(0,0,0,0.25)' : 'transparent',
              fontFamily: 'var(--font-nadpis)', fontSize: 30, color: 'var(--ocel-50)',
            }}
          >
            {z ?? ''}
          </div>
        ))}
      </div>

      {chyba && <Poznamka varovna>{chyba}</Poznamka>}

      <div style={{ flexGrow: 1, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, alignContent: 'end' }}>
        {[...ABECEDA_KODU].map((z) => (
          <button key={z} type="button" data-mereni="klavesa" onClick={() => pridat(z)}
            style={{ minHeight: 56, border: '3px solid var(--ram)', background: 'var(--blok)', color: 'var(--ocel-50)', fontFamily: 'var(--font-nadpis)', fontSize: 22 }}>
            {z}
          </button>
        ))}
        <button type="button" data-mereni="smazat" onClick={smazat} aria-label="Smazat"
          style={{ gridColumn: '1 / -1', minHeight: 56, border: '3px solid var(--ram)', background: 'var(--blok)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="24" height="18" viewBox="0 0 24 18" fill="none" aria-hidden="true">
            <path d="M8 1h14v16H8L1 9z" stroke="var(--text)" strokeWidth="2" />
            <path d="M12 6l6 6M18 6l-6 6" stroke="var(--text)" strokeWidth="2" />
          </svg>
        </button>
      </div>

      <Tlacitko druh={platny ? 'hlavni' : 'tichy'} vyska={68} onClick={platny ? () => onHotovo(kod) : undefined}>
        {platny ? 'PŘIPOJIT SE' : 'ŠEST ZNAKŮ'}
      </Tlacitko>
    </Obrazovka>
  );
}

// ---------------------------------------------------------------- spojení

export function Pripojuji({ kod, stav, onZpet }: { kod: string; stav: string; onZpet: () => void }) {
  const odpojen = stav === 'odpojen';
  return (
    <Obrazovka tmava>
      <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 24, textAlign: 'center' }}>
        <Znacka velikost={64} />
        <div style={{ fontFamily: 'var(--font-nadpis)', fontSize: 40, letterSpacing: '0.12em', color: 'var(--text-akcent)' }}>{kod}</div>
        <div style={{ fontFamily: 'var(--font-nadpis)', fontSize: 24, letterSpacing: '0.16em' }}>
          {odpojen ? 'SPOJENÍ SPADLO' : 'PŘIPOJUJI SE'}
        </div>
        <div style={{ fontSize: 'var(--t-prose-size)', lineHeight: 1.6, color: 'var(--text-tlum)', maxWidth: 260 }}>
          {odpojen
            ? 'Zkouším to znovu. Nikam neodcházej, hra stojí na serveru a nic se neztratilo.'
            : 'Moment.'}
        </div>
      </div>
      <Tlacitko vyska={62} onClick={onZpet}>ZPĚT</Tlacitko>
    </Obrazovka>
  );
}

const DUVODY: Record<string, string> = {
  'hra-bezi': 'Tahle šichta už začala. Do rozehrané partie se nedá přidat, počkej na další.',
  plno: 'Šichta je plná. Víc než dvanáct lidí se ke stolu nevejde.',
  jmeno: 'Bez přezdívky to nejde. Vrať se a nějakou si vyber.',
};

/** Server nás nepustil dovnitř. Neopakuje se to, dokud člověk nezmění, co udělal. */
export function Nepustili({ kod, duvod, onZpet }: { kod: string; duvod: string; onZpet: () => void }) {
  return (
    <Obrazovka tmava>
      <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 24, textAlign: 'center' }}>
        <Znacka velikost={64} />
        <div style={{ fontFamily: 'var(--font-nadpis)', fontSize: 40, letterSpacing: '0.12em', color: 'var(--text-akcent)' }}>{kod}</div>
        <div style={{ fontFamily: 'var(--font-nadpis)', fontSize: 24, letterSpacing: '0.16em' }}>TUDY NE</div>
        <div style={{ fontSize: 'var(--t-prose-size)', lineHeight: 1.6, color: 'var(--text)', maxWidth: 280 }}>
          {DUVODY[duvod] ?? 'Server šichty odmítl připojení.'}
        </div>
      </div>
      <Tlacitko druh="hlavni" vyska={62} onClick={onZpet}>ZPĚT NA ÚVOD</Tlacitko>
    </Obrazovka>
  );
}
