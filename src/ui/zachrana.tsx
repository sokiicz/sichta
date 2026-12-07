import { Component, type ReactNode } from 'react';
import { Obrazovka, Tlacitko, Znacka } from './primitives';
import { zaznamenat } from './telemetrie';

/**
 * Když se obrazovka při kreslení rozbije, React bez tohohle smaže celou
 * stránku a zůstane jen tmavé pozadí. Hráč neví, co se stalo, a obnovení
 * stránky ho sezení vrátí do stejné chyby. Tak to jednou dopadlo s online
 * šatnou. Tady aspoň uvidí, co se děje a kudy ven.
 */
export class Zachrana extends Component<{ children: ReactNode; onUvod: () => void }, { chyba: boolean }> {
  override state = { chyba: false };

  static getDerivedStateFromError() {
    return { chyba: true };
  }

  override componentDidCatch(e: Error) {
    // Chyba zachycená tady se do window.onerror nedostane, tak se měří ručně.
    zaznamenat('chyba_js', { detail: String(e?.message ?? e).slice(0, 200), detail2: 'react' });
  }

  override render() {
    if (!this.state.chyba) return this.props.children;
    return (
      <Obrazovka tmava>
        <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 24, textAlign: 'center' }}>
          <Znacka velikost={64} />
          <div style={{ fontFamily: 'var(--font-nadpis)', fontSize: 24, letterSpacing: '0.16em' }}>NĚCO SE ZASEKLO</div>
          <div style={{ fontSize: 'var(--t-prose-size)', lineHeight: 1.6, color: 'var(--text)', maxWidth: 280 }}>
            Aplikace narazila na chybu. Hra po síti běží na serveru dál a po načtení se do ní vrátíš.
          </div>
        </div>
        <Tlacitko druh="hlavni" vyska={76} onClick={() => window.location.reload()}>NAČÍST ZNOVU</Tlacitko>
        <Tlacitko vyska={60} onClick={() => { this.props.onUvod(); window.location.reload(); }}>ZPĚT NA ÚVOD</Tlacitko>
      </Obrazovka>
    );
  }
}
