// Přehled odehraných partií z měření (Workers Analytics Engine, dataset sichta_udalosti).
//
// Spouští se jen přes runner, který načte token a rediguje výstup:
//   node D:/AI/Apps/_tools/run-with-env.mjs --env D:/AI/Apps/Secrets/sichta.txt scripts/mereni.mjs [--hodin 72] [--kod ABC123]
//
// Potřebuje v Secrets/sichta.txt dvě proměnné:
//   CF_ACCOUNT_ID       id účtu Cloudflare
//   CF_ANALYTICS_TOKEN  API token jen s právem Account Analytics Read
//
// Bez --kod vypíše místnosti, kde v posledních hodinách začala partie,
// a projde každou. S --kod jen tu jednu. Sloupce popisuje docs/mereni.md.
// Přezdívky se do měření nezapisují, takže je výstup ani nemá odkud vzít.

const ucet = process.env.CF_ACCOUNT_ID;
const token = process.env.CF_ANALYTICS_TOKEN;
if (!ucet || !token) {
  console.error('Chybí CF_ACCOUNT_ID nebo CF_ANALYTICS_TOKEN. Pouštěj přes run-with-env.mjs --env .../Secrets/sichta.txt.');
  process.exit(1);
}

const arg = (jmeno, vychozi) => {
  const i = process.argv.indexOf(`--${jmeno}`);
  return i >= 0 ? process.argv[i + 1] : vychozi;
};
const hodin = Number(arg('hodin', '72'));
const jedenKod = arg('kod', null);
if (!Number.isFinite(hodin) || hodin <= 0 || hodin > 24 * 90) {
  console.error('--hodin musí být číslo od 1 do 2160.');
  process.exit(1);
}
if (jedenKod && !/^[A-Z0-9]{4,8}$/.test(jedenKod)) {
  console.error('--kod vypadá jinak než kód místnosti.');
  process.exit(1);
}

async function sql(dotaz) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ucet}/analytics_engine/sql`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: `${dotaz} FORMAT JSON`,
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`SQL API vrátilo ${r.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text).data ?? [];
}

const okno = `timestamp > NOW() - INTERVAL '${Math.round(hodin)}' HOUR`;
const cas = (t) => String(t).replace('T', ' ').slice(0, 19);
const sek = (ms) => `${Math.round(Number(ms) / 1000)} s`;

async function mistnosti() {
  if (jedenKod) return [jedenKod];
  const radky = await sql(`
    SELECT index1 AS kod, min(timestamp) AS od, count() AS startu
    FROM sichta_udalosti
    WHERE blob1 = 'partie_start' AND ${okno}
    GROUP BY kod ORDER BY od`);
  return radky.map((r) => r.kod);
}

async function projit(kod) {
  const server = await sql(`
    SELECT timestamp, blob1 AS typ, blob4 AS faze, blob5 AS detail, blob6 AS detail2, blob7 AS hrac,
           double1 AS hracu, double2 AS kolo, double3 AS hodnota, double4 AS hodnota2, double5 AS zivych
    FROM sichta_udalosti
    WHERE index1 = '${kod}' AND blob2 = 'server' AND ${okno}
    ORDER BY timestamp`);

  console.log(`\n================ ${kod} ================`);
  for (const r of server) {
    const t = cas(r.timestamp).slice(11);
    switch (r.typ) {
      case 'partie_start':
        console.log(`${t}  START  ${r.hracu} hráčů, ${r.detail}, ${r.detail2}, limit ${r.hodnota} šicht`); break;
      case 'faze':
        console.log(`${t}    fáze ${r.detail} skončila (${r.detail2 || '?'}) po ${sek(r.hodnota)} · kolo ${r.kolo}`); break;
      case 'sichta_vysledek':
        console.log(`${t}  ŠICHTA ${r.kolo}: ${r.detail}, sabotáží ${r.hodnota}, parta ${r.hodnota2}`); break;
      case 'rada_vysledek':
        console.log(`${t}  RADA ${r.kolo}: ${r.detail} (${r.detail2}), hlasů ${r.hodnota}, kandidátů ${r.hodnota2}`); break;
      case 'noc_odmena': case 'rano':
        console.log(`${t}  ${r.typ.toUpperCase()} ${r.kolo}: ${r.detail}`); break;
      case 'rozprava_utnuta':
        console.log(`${t}    rozprava utnuta po ${sek(r.hodnota)}`); break;
      case 'partie_konec':
        console.log(`${t}  KONEC  vítěz ${r.detail} (${r.detail2}), ${Math.round(Number(r.hodnota) / 60000)} min, stínů ${r.hodnota2}`); break;
      case 'pauza_start': case 'pauza_konec': case 'hrac_odpojen': case 'hrac_navrat': case 'hrat_bez_nej':
        console.log(`${t}  ! ${r.typ} ${r.hrac} ${r.detail} ${r.typ === 'pauza_konec' ? sek(r.hodnota) : ''} · fáze ${r.faze}`); break;
      case 'akce_zamitnuta': case 'akce_bez_efektu': case 'pozdni_prichozi':
        console.log(`${t}  ? ${r.typ} ${r.hrac} ${r.detail} · fáze ${r.faze}`); break;
      default:
        break;
    }
  }

  const klient = await sql(`
    SELECT blob1 AS typ, blob4 AS faze, blob5 AS detail, blob6 AS detail2, count() AS n,
           count(DISTINCT blob9) AS telefonu
    FROM sichta_udalosti
    WHERE index1 = '${kod}' AND blob2 = 'klient' AND ${okno}
      AND blob1 IN ('chyba_js', 'sit_vypadek', 'sit_navrat', 'sit_odmitnuto', 'rage_klik', 'mrtvy_klik',
                    'klik_bez_efektu', 'zahodit_rozehranou', 'pokracovat', 'pravidla_v_hre', 'prehled',
                    'prehled_zamceny', 'zapisnik', 'odkryt', 'ukoncit', 'odejit')
    GROUP BY typ, faze, detail, detail2 ORDER BY n DESC LIMIT 60`);
  if (klient.length) {
    console.log('\n  Z telefonů (kolikrát · kolik telefonů):');
    for (const r of klient) {
      console.log(`  ${String(r.n).padStart(4)} · ${r.telefonu}  ${r.typ}  ${r.faze}  ${r.detail}${r.detail2 ? ` | ${r.detail2}` : ''}`);
    }
  }

  const zarizeni = await sql(`
    SELECT blob10 AS zarizeni, blob5 AS okno, count(DISTINCT blob9) AS telefonu
    FROM sichta_udalosti
    WHERE index1 = '${kod}' AND blob1 = 'nacteni' AND ${okno}
    GROUP BY zarizeni, okno ORDER BY telefonu DESC LIMIT 20`);
  if (zarizeni.length) {
    console.log('\n  Telefony a rozměr okna:');
    for (const r of zarizeni) console.log(`  ${r.telefonu}×  ${r.zarizeni}  ${r.okno}`);
  }
}

const kody = await mistnosti();
if (!kody.length) console.log(`Za posledních ${hodin} h nezačala žádná partie.`);
for (const kod of kody) await projit(kod);
