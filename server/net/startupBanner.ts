/**
 * Publie les liens du salon au démarrage et lors des changements d'adresse.
 * Liens : server/index.ts, server/net/sessionHttp.ts.
 */

export interface BannerOptions {
  port: number;
  protocol: 'http' | 'https';
  /** Adresses joignables par les autres appareils, la plus probable en premier. */
  baseUrls: string[];
  secureBaseUrls?: string[];
  secure: boolean;
  room: string;
  adminUrl?: string;
  spectatorUrl?: string;
  localHttps?: boolean;
  ozEnabled?: boolean;
  developerTools: boolean;
  soloTest: boolean;
  lapsToWin: number;
  physicsHz: number;
  /** Ajoute au besoin la clé privée de l'hôte à l'adresse de la table et de la console Oz. */
  hostUrl: (base: string, path?: string) => string;
}

/** Aligne un libellé et sa valeur sur deux colonnes. */
function row(label: string, value: string): string {
  return `   ${`${label}:`.padEnd(20)}${value}`;
}

/** Donne les deux liens publics sur le port spectateur. */
export function spectatorLines(url: string): string[] {
  return [row('Spectateur', url), row('Grand Prix', new URL('/grand-prix', url).href)];
}

/** Produit les liens directs, avec localhost pour les commandes de l'hôte. */
function connectionLines(options: BannerOptions): string[] {
  const { port, protocol, baseUrls, room } = options;
  const local = `${protocol}://localhost:${port}`;
  const shared = baseUrls[0] ?? local;
  const soloTools = options.soloTest && options.developerTools;
  const play = '/play?room=' + encodeURIComponent(room);
  const phone = soloTools ? play + '&input=touch&seat=A-pilot' : play;
  const lines = [row('Local', soloTools ? local : options.hostUrl(local))];
  if (baseUrls.length || soloTools) lines.push(row('Table hôte', options.hostUrl(shared, soloTools ? '/table' : '/')));
  if (soloTools) lines.push(row('Pilote PC', shared + play + '&keyboard=1&seat=A-pilot'));
  lines.push(row(soloTools ? 'Pilote joystick' : 'Joueurs', shared + phone));
  const secure = options.secureBaseUrls?.[0] ?? baseUrls.find(base => base.startsWith('https:'))
    ?? (protocol === 'https' ? local : undefined);
  if (secure) lines.push(row('Pilote gyroscope', secure + play + '&input=gyro' + (soloTools ? '&seat=A-pilot' : '')));
  if (options.localHttps) lines.push(row('Certificat local', shared + '/certificat-local.cer'));
  if (options.spectatorUrl) lines.push(...spectatorLines(options.spectatorUrl));
  if (options.ozEnabled) lines.push(row('Oz', options.hostUrl(shared, '/oz')));
  if (options.adminUrl) lines.push(row('Administration', options.adminUrl));
  if (!baseUrls.length) lines.push(row('Réseau', 'aucune adresse trouvée : connectez la table à un réseau local'));
  return lines;
}

/** Construit le message affiché une fois le serveur lancé. */
export function startupLines(options: BannerOptions): string[] {
  const lines = ['', 'Crashout Circuit : serveur lancé', ...connectionLines(options)];
  if (!options.localHttps && !options.secure) lines.push('   ⚠ HTTP : capteurs iOS indisponibles. Utilisez une adresse HTTPS pour jouer au gyroscope.');
  lines.push('');
  return lines;
}

/** Republication dès qu'un lien réseau ou HTTPS change, sans répéter le bloc à chaque relevé. */
export function watchNetworkLinks(read: () => BannerOptions, initial: BannerOptions): () => void {
  const signature = ({ baseUrls, secureBaseUrls }: BannerOptions) => JSON.stringify([baseUrls, secureBaseUrls]);
  let previous = signature(initial);
  const timer = setInterval(() => {
    const options = read();
    const current = signature(options);
    if (current === previous) return;
    previous = current;
    console.log(['', 'Crashout Circuit : liens réseau mis à jour', ...connectionLines(options), ''].join('\n'));
  }, 2500);
  timer.unref();
  return () => clearInterval(timer);
}
