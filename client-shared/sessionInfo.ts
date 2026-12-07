/** Charge les adresses et le code de la séance depuis le serveur de l'interface. */
export interface SessionInfo {
  room: string;
  baseUrls: string[];
  ozUrls: string[];
  secure: boolean;
  spectators?: boolean;
  spectatorUrls?: string[];
  playerUrl?: string;
  localNetwork?: boolean;
  secureBaseUrls?: string[];
  /** Nombre de spectateurs connectés. */
  viewers?: number;
}

/** Renvoie les informations actuelles de la séance. */
export async function readSession(): Promise<SessionInfo> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch('/api/session', { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error('Informations de séance indisponibles');
    return await response.json();
  } finally { clearTimeout(timeout); }
}

/** Donne un lien qui garde le même hôte, protocole et port lorsque la page se trouve sur le serveur du jeu. */
export function spectatorUrl(session: SessionInfo): string | undefined {
  if (!session.spectators) return undefined;
  return '/watch?room=' + encodeURIComponent(session.room);
}
