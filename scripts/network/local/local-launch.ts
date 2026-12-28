/** Vérifie l’accès direct local et le renouvellement TLS sans changer de salon. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { X509Certificate } from 'node:crypto';
import { get } from 'node:http';
import { WebSocket } from 'ws';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { connect } from 'node:tls';
import { setTimeout as wait } from 'node:timers/promises';
import { createLocalNetwork } from '../../../server/net/local/localNetwork.js';

const dir = mkdtempSync(join(tmpdir(), 'crashout-local-test-'));
const child = spawn(process.execPath, ['scripts/start-local.mjs'], {
  env: { ...process.env, PORT: '0', CRASHOUT_LOCAL_HTTPS_PORT: '0',
    CRASHOUT_LOCAL_CA_DIR: dir, CRASHOUT_SOLO_TEST: '0', CRASHOUT_DEV_TOOLS: '0', CRASHOUT_OZ: '0',
    CRASHOUT_PUBLIC_URL: 'https://ancienne-adresse.test' },
});
const exit = once(child, 'exit');
let output = '';
child.stdout.on('data', data => { output += data; });
child.stderr.on('data', data => { output += data; });

try {
  for (let i = 0; i < 120 && !/Local:\s+http:/.test(output); i++) await wait(50);
  const url = output.match(/Local:\s+(http:\/\/localhost:\d+)/)?.[1];
  assert.ok(url, output);
  const response = await fetch(url + '/');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.match(await response.text(), /<canvas id="canvas"/, 'la racine normale sert la table');
  assert.equal((await fetch(url + '/test')).status, 404);
  const admin = await fetch(url + '/api/admin');
  assert.equal(admin.status, 200);
  assert.equal((await fetch(url + '/oz')).status, 404);
  assert.equal((await fetch(url + '/api/oz-log')).status, 404);
  assert.equal((await fetch(url + '/play')).status, 200);
  assert.equal((await fetch(url + '/un-ancien-chemin')).status, 404);
  // Un Host public relayé sur la machine locale ne doit pas bénéficier de l’accès direct.
  const forwarded = await new Promise<number | undefined>((resolve, reject) => {
    get(url + '/api/admin', { headers: { Host: 'demo.example' } }, response => {
      response.resume();
      resolve(response.statusCode);
    }).on('error', reject);
  });
  assert.equal(forwarded, 401);
  const wrongOrigin = new WebSocket(url.replace('http:', 'ws:') + '/ws/oz', { origin: 'https://demo.example' });
  const [failure] = await once(wrongOrigin, 'error');
  assert.match(failure.message, /401/);
  const info = await (await fetch(url + '/api/session')).json();
  assert.ok(info.localNetwork);
  assert.deepEqual(info.ozUrls, []);
  assert.ok(info.baseUrls.every((base: string) => base.startsWith('http://')));
  assert.ok(info.secureBaseUrls.every((base: string) => base.startsWith('https://')));
  assert.ok(!JSON.stringify(info).includes('ancienne-adresse.test'));
  const certificate = await fetch(url + '/certificat-local.cer');
  assert.equal(certificate.status, 200);
  const root = new X509Certificate(Buffer.from(await certificate.arrayBuffer()));
  const ca = readFileSync(join(dir, 'authority', 'ca.pem'));
  assert.equal(root.fingerprint256, new X509Certificate(ca).fingerprint256);
  const reset = await fetch(url + '/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'reset', room: info.room }) });
  assert.equal(reset.status, 200);
  assert.equal((await (await fetch(url + '/api/session')).json()).room, info.room);
  console.log('✓ Lancement local : table sans cookie, Oz retiré par défaut, URL joueur HTTP, certificat et salon stable après reset');

  process.env.CRASHOUT_LOCAL_CA_DIR = dir;
  let addresses = ['192.0.2.11'];
  const network = createLocalNetwork((_req, res) => { res.end('ok'); }, () => addresses);
  try {
    network.https.listen(0, '127.0.0.1');
    await once(network.https, 'listening');
    const port = (network.https.address() as AddressInfo).port;
    const peer = async () => {
      const socket = connect({ host: '127.0.0.1', port, servername: 'localhost', ca });
      try {
        await once(socket, 'secureConnect', { signal: AbortSignal.timeout(2500) });
        return new X509Certificate(socket.getPeerCertificate().raw);
      } finally { socket.destroy(); }
    };
    const before = await peer();
    assert.equal(before.checkIP(addresses[0]), addresses[0]);
    addresses = ['192.0.2.62'];
    assert.deepEqual(network.addresses(3001).baseUrls, ['http://192.0.2.62:3001']);
    assert.deepEqual(network.addresses(3001).secureBaseUrls, []);
    network.refresh();
    assert.deepEqual(network.addresses(3001).secureBaseUrls, [`https://192.0.2.62:${port}`]);
    const after = await peer();
    assert.notEqual(after.fingerprint256, before.fingerprint256);
    assert.equal(after.checkIP(addresses[0]), addresses[0]);
    assert.equal(after.checkIP('192.0.2.11'), undefined);
    console.log('✓ Changement d’adresse : QR actualisé et certificat remplacé sans redémarrer');
  } finally { network.https.close(); }
  await verifySoloLinks(dir);
} finally {
  child.kill();
  await exit;
  rmSync(dir, { recursive: true, force: true });
}

/** Démarre le serveur solo avec une interface contrôlée pour vérifier la republication réelle des liens. */
async function verifySoloLinks(caDir: string): Promise<void> {
  const script = `
    const os = require('node:os');
    let address = '192.0.2.11';
    os.networkInterfaces = () => ({ 'Wi-Fi': [{ family: 'IPv4', internal: false, address }] });
    require('node:module').syncBuiltinESMExports();
    process.on('message', next => { address = next; });
    import('./dist/server/index.js');
  `;
  const solo = spawn(process.execPath, ['--input-type=commonjs', '-e', script], {
    env: { ...process.env, PORT: '0', CRASHOUT_LOCAL_HTTPS_PORT: '0', CRASHOUT_LOCAL_CA_DIR: caDir,
      CRASHOUT_LOCAL_NETWORK: '1', CRASHOUT_SOLO_TEST: '1', CRASHOUT_DEV_TOOLS: '1', CRASHOUT_SPECTATORS: '1' },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  const done = once(solo, 'exit');
  let logs = '';
  solo.stdout!.on('data', data => { logs += data; });
  solo.stderr!.on('data', data => { logs += data; });
  const origin = () => logs.match(/Local:\s+(http:\/\/localhost:\d+)/)?.[1];
  try {
    for (let i = 0; i < 120 && !origin(); i++) await wait(50);
    const local = origin();
    assert.ok(local, 'le serveur solo annonce son adresse');
    const session = async () => (await fetch(local + '/api/session')).json();
    const { room, baseUrls } = await session();
    assert.match(await (await fetch(local)).text(), /id="try-pc"/);
    assert.match(await (await fetch(local + '/table')).text(), /<canvas id="canvas"/);
    assert.match(await (await fetch(local + '/test')).text(), /id="try-pc"/);
    assert.match(logs, /Pilote PC:\s+http:\/\/192\.0\.2\.11:\d+\/play\?room=\w+&keyboard=1&seat=A-pilot/);
    assert.ok(logs.includes(baseUrls[0] + '/play?room=' + room + '&input=touch&seat=A-pilot'));
    assert.ok(logs.includes(baseUrls[0] + '/certificat-local.cer'));
    const tableHost = logs.match(/Table hôte:\s+(http:\/\/192\.0\.2\.11:\d+\/table\?host=[0-9a-f]+?)(?=\s)/)?.[1];
    assert.ok(tableHost, 'la table distante dispose d’un lien hôte explicite');
    const hostQuery = new URL(tableHost).search;
    const remote = await new Promise<number | undefined>((resolve, reject) => {
      get(local + '/table' + hostQuery, { headers: { Host: new URL(tableHost).host } }, response => {
        response.resume();
        resolve(response.statusCode);
      }).on('error', reject);
    });
    assert.equal(remote, 303, 'le lien distant initialise les droits hôte');
    assert.doesNotMatch(logs, /scannez le QR/i);

    solo.send('192.0.2.62');
    const updated = () => logs.split('Crashout Circuit : liens réseau mis à jour').slice(1).join('');
    for (let i = 0; i < 160 && !updated().includes('https://192.0.2.62:'); i++) await wait(50);
    assert.match(updated(), /https:\/\/192\.0\.2\.62:\d+\/play\?room=\w+&input=gyro&seat=A-pilot/);
    assert.match(updated(), /http:\/\/192\.0\.2\.62:\d+\/play/);
    assert.doesNotMatch(updated(), /192\.0\.2\.11/);
    assert.equal((await session()).room, room);
    console.log('✓ Accueil solo : parcours directs et liens HTTP/HTTPS annoncés après changement réseau');
  } finally {
    solo.kill();
    await done;
  }
}
