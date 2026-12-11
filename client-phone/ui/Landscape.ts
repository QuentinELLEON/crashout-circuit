/** Gère le plein écran et l’orientation pendant l’utilisation de la carte. */
type LockableOrientation = ScreenOrientation & { lock?: (orientation: 'landscape') => Promise<void> };

export class Landscape {
  private attempt?: Promise<void>;
  private active = false;
  private ownsFullscreen = false;
  private locked?: LockableOrientation;

  /** Lance le verrouillage à partir d’un geste utilisateur. */
  enter = (): void => {
    this.active = true;
    const orientation = globalThis.screen?.orientation as LockableOrientation | undefined;
    if (this.attempt || this.locked || !orientation?.lock) return;
    this.attempt = this.lock(orientation).finally(() => { this.attempt = undefined; });
  };

  /** Libère uniquement le plein écran et le verrou pris par la carte. */
  leave(): void {
    this.active = false;
    this.locked?.unlock();
    this.locked = undefined;
    if (this.ownsFullscreen && document.fullscreenElement === document.documentElement) {
      void document.exitFullscreen().catch(() => {});
    }
    this.ownsFullscreen = false;
  }

  private async lock(orientation: LockableOrientation): Promise<void> {
    try {
      if (!document.fullscreenElement && document.fullscreenEnabled) {
        await document.documentElement.requestFullscreen();
        this.ownsFullscreen = true;
      }
      if (this.active) {
        await orientation.lock?.('landscape');
        this.locked = orientation;
      }
    } catch {
      // L’écran indique comment tourner le téléphone si le système refuse le verrouillage.
    } finally {
      if (!this.active) this.leave();
    }
  }
}
