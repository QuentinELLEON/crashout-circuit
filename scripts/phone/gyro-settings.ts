/** Vérifie le réglage HTTPS sur le téléphone du copilote avant et pendant la course. */
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { createInitialState } from '../../server/rules/session/initialState.js';
import { generatePreset } from '../../server/track/MapGenerator.js';
import { matching, sockets, TestElement, TestSocket } from './phoneTestBrowser.js';

const globals = globalThis as unknown as Record<string, unknown>;
const token = '4d6b34d0-ce98-4ba0-a038-73bfa74f935d';
const seat = 'B-copilot';
const state = createInitialState();
state.phase = 'SETUP';
state.seatDevices[seat] = 'phone';

/** Monte une page et un stockage distincts pour chaque origine. */
function phonePage(url: string, secureBaseUrls = ['https://192.168.1.5:3444']) {
  const body = new TestElement();
  const header = new TestElement();
  const screen = Object.assign(new TestElement(), { id: 'screen' });
  header.append(Object.assign(new TestElement(), { id: 'title' }));
  body.append(header, Object.assign(new TestElement(), { id: 'notice' }), screen);
  const window = Object.assign(new EventTarget(), { isSecureContext: url.startsWith('https:') });
  const stored = new Map<string, string>();
  const navigations: string[] = [];
  const browserLocation = (href: string | URL, base?: URL) => Object.assign(new URL(href, base), {
    assign: (destination: string) => navigations.push(destination),
  });
  Object.assign(globals, {
    document: Object.assign(new EventTarget(), {
      body, hidden: false, activeElement: null, createElement: () => new TestElement(),
      querySelector: (selector: string) => matching(body, el => el.id === selector.slice(1)),
    }),
    window, WebSocket: TestSocket, location: browserLocation(url),
    history: { replaceState: (_state: unknown, _title: string, next: string | URL) => {
      globals.location = browserLocation(next, globals.location as URL);
    } },
    sessionStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    },
    fetch: async () => new Response(JSON.stringify({
      room: 'ABCDE', localNetwork: true, secureBaseUrls,
    })),
  });
  return { header, screen, window, navigations };
}

/** Confirme le même poste et diffuse son état de jeu. */
function confirmSeat(socket: TestSocket): void {
  socket.receive({ type: 'State', state, t: Date.now() });
  socket.receive({ type: 'Joined', seat, token });
}

/** Ouvre le menu situé dans l’écran donné. */
function openSettings(root: TestElement) {
  const menu = matching(root, el => el.className === 'screen-menu')!;
  assert.equal(menu.hidden, false);
  const [trigger, dialog] = menu.children;
  trigger.dispatchEvent(new Event('click'));
  assert.equal(dialog.open, true);
  return dialog;
}

/** Vérifie que le menu affiche un lien de passage à HTTPS et le certificat. */
function upgradeUrl(dialog: TestElement): URL {
  const link = matching(dialog, el => el.textContent === 'Activer le gyroscope en HTTPS' && !el.hidden)!;
  assert.ok(link.getAttribute('href'));
  assert.equal(link.parentElement?.hidden, false);
  assert.ok(matching(dialog, el => el.textContent === 'Télécharger le certificat local' && !el.hidden));
  return new URL(link.getAttribute('href')!);
}

/** Vérifie que le bouton reste visible et explique pourquoi il est désactivé. */
function checkDisabledUpgrade(dialog: TestElement, hint: string): void {
  const button = matching(dialog, el => el.textContent === 'Activer le gyroscope en HTTPS' && !el.hidden)!;
  assert.equal(button.parentElement?.hidden, false);
  assert.equal(button.disabled, true);
  assert.ok(matching(dialog, el => el.textContent.includes(hint)));
}

const http = phonePage(`http://192.168.1.5:3001/play?room=ABCDE&seat=${seat}`);
await import('../../client-phone/main.js');
await setImmediate();
const first = sockets.at(-1)!;
assert.equal(first.sent.at(-1)?.seat, seat);
confirmSeat(first);
const preparation = upgradeUrl(openSettings(http.header));
assert.equal(preparation.protocol, 'https:');
assert.equal(preparation.searchParams.get('seat'), seat);
assert.equal(new URLSearchParams(preparation.hash.slice(1)).get('resume'), token);

state.phase = 'RACE';
state.track = generatePreset();
first.receive({ type: 'State', state, t: Date.now() });
const classic = matching(http.screen, el => el.className === 'copilot-header')!;
assert.equal(upgradeUrl(openSettings(classic)).href, preparation.href, 'le mode classique expose aussi le réglage');

state.seats[seat].accessible = true;
first.receive({ type: 'State', state, t: Date.now() });
const map = matching(http.screen, el => el.className === 'placement-dialog')!;
assert.equal(map.open, true);
const inRace = openSettings(map.children[0]);
const secureUrl = upgradeUrl(inRace);
assert.equal(secureUrl.href, preparation.href, 'même reprise depuis la carte, sans bonus armé');
matching(inRace, el => el.getAttribute('href') === secureUrl.href)!.dispatchEvent(new Event('click', { cancelable: true }));
assert.deepEqual(http.navigations, [secureUrl.href], 'le clic depuis la carte ouvre la séance HTTPS dans le même onglet');
state.phase = 'PAUSED';
first.receive({ type: 'State', state, t: Date.now() });
assert.equal(inRace.open, true, 'une mise à jour de la course ne ferme pas le menu');
matching(inRace, el => el.textContent === 'Fermer')!.dispatchEvent(new Event('click'));
assert.equal(map.open, true, 'la fermeture des réglages ne quitte pas la carte');

state.phase = 'RACE';
state.cars.B.heldItem = 'slingshot';
state.cars.B.itemArmed = true;
first.receive({ type: 'State', state, t: Date.now() });
const precision = matching(map, el => el.children[0]?.textContent === 'Viser avec les commandes')!;
assert.equal(precision.open, false);
assert.equal(precision.hidden, false, 'le lance-pierre armé est sélectionné à la réception de l’état');
precision.open = true;
const shortcut = matching(map, el => el.textContent === 'Ouvrir les réglages du gyroscope')!;
assert.equal(shortcut.hidden, false);
assert.ok(matching(map, el => el.textContent.includes('Le gyroscope est bloqué en HTTP')));
assert.ok(matching(map, el => el.textContent.includes('Dans Réglages, choisissez « Activer le gyroscope en HTTPS »')));
shortcut.dispatchEvent(new Event('click'));
assert.equal(inRace.open, true, 'le raccourci visible sur la carte ouvre les réglages HTTPS');
assert.ok(!first.sent.some(message => message.type === 'RemotePlacement'));
http.window.dispatchEvent(new Event('pagehide'));

const https = phonePage(secureUrl.href);
const entry = new URL('../../client-phone/main.ts?https', import.meta.url);
await import(entry.href);
await setImmediate();
const second = sockets.at(-1)!;
assert.notEqual(first, second);
assert.equal(second.sent.at(-1)?.token, token, 'reprise de la place sans partager le stockage entre les origines');
assert.equal((globals.location as URL).hash, '');
confirmSeat(second);
const secureMap = matching(https.screen, el => el.className === 'placement-dialog')!;
assert.equal(secureMap.open, true, 'retour sur la carte accessible après la confirmation du poste');
const securePrecision = matching(secureMap, el => el.children[0]?.textContent === 'Viser avec les commandes')!;
assert.equal(securePrecision.hidden, false, 'la visée reprend avec le lance-pierre armé après la reconnexion');
securePrecision.open = true;
const secureShortcut = matching(secureMap, el => el.textContent === 'Ouvrir les réglages du gyroscope')!;
assert.equal(secureShortcut.hidden, true, 'en HTTPS, un capteur absent ne redemande pas de changer de protocole');
matching(secureMap, el => el.textContent === 'Activer l’inclinaison')!.dispatchEvent(new Event('click'));
assert.ok(matching(secureMap, el => el.textContent.includes('Aucune mesure reçue du capteur')));
checkDisabledUpgrade(openSettings(secureMap.children[0]), 'déjà en HTTPS');
assert.ok(!second.sent.some(message => message.type === 'RemotePlacement'));
https.window.dispatchEvent(new Event('pagehide'));

state.phase = 'SETUP';
const httpOnly = phonePage(`http://192.168.1.5:3000/play?room=ABCDE&seat=${seat}`, []);
await import(new URL('../../client-phone/main.ts?http-only', import.meta.url).href);
await setImmediate();
confirmSeat(sockets.at(-1)!);
checkDisabledUpgrade(openSettings(httpOnly.header), 'npm run start:local');
httpOnly.window.dispatchEvent(new Event('pagehide'));
console.log('✓ Réglages du gyroscope : préparation, mode classique, carte accessible, HTTPS sans changement de poste');
