import { useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import {
  Fajfka, Hlavicka, Obrazovka, Poznamka, Popisek, RadekHrace,
  Rostouci, Stitek, Tlacitko, Ukazatel, Zamek,
} from '../ui/primitives';
import type { HracId, Role } from '../game/types';

interface Spolu { id: HracId; jmeno: string; predak: boolean }

/**
 * Odkrytí držením. Obsah je vidět, jen dokud prst (nebo mezerník) drží
 * lištu dole. Sdílí ho role a šeptanda, na obrazovce i v přehledu.
 *
 * Odkrytý obsah se musí vejít bez posouvání: kdo drží lištu, nemá volný
 * prst na posunutí. Na playtestu 2026-12 se úkol pracanta schoval pod okraj.
 */
export function DrzKOdkryti({ children, napis = 'PODRŽ PRST PRO ZOBRAZENÍ', vyska, mereni, onVidel }: {
  /** Co se ukáže, dokud se drží. */
  children: ReactNode;
  napis?: string;
  /** Štítek lišty pro měření, ať jde odlišit role od šeptandy. */
  mereni: string;
  /** Pevná výška rámečku. Bez ní roste do volného místa. */
  vyska?: number;
  onVidel?: () => void;
}) {
  const [drzim, setDrzim] = useState(false);

  const drz = () => { setDrzim(true); onVidel?.(); };
  const pust = () => setDrzim(false);
  const klavesa = (e: KeyboardEvent, dolu: boolean) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (dolu && !e.repeat) drz();
    if (!dolu) pust();
  };

  return (
    <>
      <div
        style={{
          flexGrow: vyska ? 0 : 1, flexShrink: 0, minHeight: vyska ?? 180, border: 'var(--ram-akce) solid var(--ram)',
          display: 'flex', flexDirection: 'column', padding: '14px 16px', overflowY: 'auto',
        }}
      >
        {/* Automatické okraje místo justifyContent: přetečení pak neuteče nahoru. */}
        <div style={{ marginTop: 'auto', marginBottom: 'auto' }}>
          {drzim ? (
            <div style={{ animation: 'odkryt 180ms ease-out' }}>{children}</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center' }}>
              <Zamek velikost={40} />
              <div style={{ fontFamily: 'var(--font-nadpis)', fontSize: 21, letterSpacing: '0.07em', lineHeight: 1.25, maxWidth: 240 }}>
                {napis}
              </div>
              <div style={{ fontSize: 'var(--t-meta-size)', lineHeight: 1.5, color: 'var(--text-tlum)', maxWidth: 260 }}>
                Jakmile pustíš, zase se to zakryje. Tuhle obrazovku vidí všichni stejně, ať jsou kdokoliv.
              </div>
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        data-mereni={mereni}
        onPointerDown={drz}
        onPointerUp={pust}
        onPointerLeave={pust}
        onPointerCancel={pust}
        onKeyDown={(e) => klavesa(e, true)}
        onKeyUp={(e) => klavesa(e, false)}
        onBlur={pust}
        onContextMenu={(e) => e.preventDefault()}
        aria-label="Podržením zobrazíš, co je zakryté"
        style={{
          minHeight: 60, flexShrink: 0, borderRadius: 999,
          border: `3px ${drzim ? 'solid' : 'dashed'} ${drzim ? 'var(--rez-400)' : 'var(--ram)'}`,
          background: drzim ? 'rgba(232,139,69,0.12)' : 'transparent',
          color: drzim ? 'var(--text-akcent)' : 'var(--text-tlum)',
          fontFamily: 'var(--font-nadpis)', fontSize: 16, letterSpacing: '0.2em',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          touchAction: 'none',
        }}
      >
        {drzim ? 'PUSŤ A ZAKRYJE SE' : 'PODRŽ ZDE'}
      </button>
    </>
  );
}

/** Oddíl odkryté role: popisek a obsah, oddělené tenkou čarou. */
function Oddil({ popisek, children, vRadku }: { popisek: string; children: ReactNode; vRadku?: boolean }) {
  return (
    <div style={{
      borderTop: '2px solid var(--ram)', paddingTop: 9,
      display: 'flex', flexDirection: vRadku ? 'row' : 'column',
      justifyContent: 'space-between', alignItems: vRadku ? 'baseline' : 'stretch', gap: vRadku ? 10 : 5,
    }}>
      <Popisek>{popisek}</Popisek>
      {children}
    </div>
  );
}

const JMENO_ROLE = { fontFamily: 'var(--font-nadpis)', fontSize: 22, letterSpacing: '0.03em', lineHeight: 1.15 } as const;

/** Odkrytí role držením. Obrazovka Tvá role a připomínka v přehledu. */
export function OdkrytiRole({ role, spoluSaboteri, jsemPredak, pocetSaboteru, onVidel }: {
  role: Role | null; spoluSaboteri: Spolu[]; jsemPredak: boolean; pocetSaboteru: number;
  onVidel?: () => void;
}) {
  const predak = jsemPredak ? 'TY' : (spoluSaboteri.find((s) => s.predak)?.jmeno.toUpperCase() ?? '?');
  return (
    <DrzKOdkryti mereni="odkryt-roli" onVidel={onVidel}>
      {role && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
            <Popisek>JSI</Popisek>
            <span style={{ fontFamily: 'var(--font-nadpis)', fontSize: 44, lineHeight: 0.95, letterSpacing: '0.02em', color: 'var(--text-akcent)' }}>
              {role === 'saboter' ? 'SABOTÉR' : 'PRACANT'}
            </span>
          </div>

          {role === 'saboter' ? (
            <>
              <Oddil popisek="DALŠÍ SABOTÉŘI">
                <div style={{ ...JMENO_ROLE, color: spoluSaboteri.length ? 'var(--text)' : 'var(--ocel-400)' }}>
                  {spoluSaboteri.length ? spoluSaboteri.map((s) => s.jmeno.toUpperCase()).join(' · ') : 'ŽÁDNÍ'}
                </div>
              </Oddil>
              <Oddil popisek="PŘEDÁK" vRadku>
                <span style={{ ...JMENO_ROLE, color: 'var(--text-akcent)' }}>{predak}</span>
              </Oddil>
              <div style={{ fontSize: 'var(--t-meta-size)', lineHeight: 1.45, color: 'var(--text-tlum)' }}>
                {jsemPredak ? 'V noci rozhoduješ ty, ostatní navrhují.' : 'V noci navrhuješ, rozhoduje předák.'}
                {' '}Na šichtě smíš kazit. Stůl se dozví jen, kolik lidí kazilo.
              </div>
            </>
          ) : (
            <>
              <Oddil popisek="ZNÁŠ" vRadku>
                <span style={{ ...JMENO_ROLE, color: 'var(--ocel-400)' }}>NIKOHO</span>
              </Oddil>
              <Oddil popisek="ÚKOL">
                <div style={{ fontSize: 'var(--t-body-size)', fontWeight: 600, lineHeight: 1.4 }}>
                  {pocetSaboteru} z vás kazí. Na šichtě umíš jen makat. Najdi je dřív, než dojdou šichty.
                </div>
              </Oddil>
            </>
          )}
        </div>
      )}
    </DrzKOdkryti>
  );
}

/**
 * Jediná obrazovka ve hře, která se zakrývá. Odkryje se, jen dokud držíš prst.
 * Jinde to nemá smysl: tam se mačkají tlačítka a obě role vidí totéž.
 */
export function TvaRole({
  role, spoluSaboteri, jsemPredak, pocetHracu, pocetSaboteru, pripraven, pripravenych, onPripraven,
}: {
  role: Role | null;
  spoluSaboteri: Spolu[];
  jsemPredak: boolean;
  pocetHracu: number;
  pocetSaboteru: number;
  pripraven: boolean;
  /** Kolik lidí už potvrdilo. Online se čeká na všechny. */
  pripravenych: number;
  onPripraven: () => void;
}) {
  const [videl, setVidel] = useState(false);

  return (
    <Obrazovka zare>
      <Hlavicka
        nadpis="TVÁ ROLE"
        akcent
        vpravo={<Stitek tlumeny>{pocetHracu} HRÁČŮ · {pocetSaboteru} {pocetSaboteru === 1 ? 'SABOTÉR' : 'SABOTÉŘI'}</Stitek>}
      />

      <OdkrytiRole
        role={role} spoluSaboteri={spoluSaboteri} jsemPredak={jsemPredak}
        pocetSaboteru={pocetSaboteru} onVidel={() => setVidel(true)}
      />

      <Tlacitko
        druh={videl && !pripraven ? 'hlavni' : 'tichy'}
        vyska={62}
        onClick={videl && !pripraven ? onPripraven : undefined}
      >
        {pripraven ? `ČEKÁ SE NA OSTATNÍ · ${pripravenych} / ${pocetHracu}` : 'JDU NA TO'}
      </Tlacitko>
    </Obrazovka>
  );
}

// ---------------------------------------------------------------- čeká se

export function CekaSe({ hraci, hotovi, podil, onPreskocit, popis }: {
  hraci: { id: HracId; jmeno: string; pripojeny?: boolean }[]; hotovi: HracId[];
  podil: number; onPreskocit?: () => void; popis: string;
}) {
  return (
    <Obrazovka>
      <Hlavicka
        nadpis="ČEKÁ SE"
        vpravo={
          <span style={{ fontFamily: 'var(--font-nadpis)', fontSize: 19, color: 'var(--text-akcent)' }}>
            {hotovi.length} / {hraci.length}
          </span>
        }
      />
      <Poznamka>{popis}</Poznamka>

      <Rostouci style={{ gap: 8 }}>
        {hraci.map((h) => {
          const hotovy = hotovi.includes(h.id);
          const pryc = h.pripojeny === false && !hotovy;
          return (
            <RadekHrace
              key={h.id}
              jmeno={h.jmeno.toUpperCase()}
              stav={hotovy ? 'hotovo' : pryc ? 'pryc' : 'cekame'}
              vpravo={hotovy ? <Fajfka /> : <Stitek tlumeny>{pryc ? 'BEZ SPOJENÍ' : 'ROZMÝŠLÍ SE'}</Stitek>}
            />
          );
        })}
      </Rostouci>

      <Ukazatel podil={podil} onPreskocit={onPreskocit} />
    </Obrazovka>
  );
}
