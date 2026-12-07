/** Simule le DOM et le transport pour les tests des écrans sur téléphone. */
export class TestElement extends EventTarget {
  textContent = '';
  disabled = false;
  hidden = false;
  open = false;
  className = '';
  id = '';
  parentElement: TestElement | null = null;
  readonly children: TestElement[] = [];
  readonly attributes = new Map<string, string>();
  readonly dataset: Record<string, string> = {};
  private pointer: number | null = null;
  readonly classList = {
    add: () => {}, remove: () => {}, toggle: () => false,
    contains: (name: string) => this.className.split(' ').includes(name),
  };

  contains(other: TestElement | null): boolean {
    return this === other || this.children.some(child => child.contains(other));
  }

  setAttribute(name: string, value: string): void { this.attributes.set(name, value); }
  getAttribute(name: string): string | null { return this.attributes.get(name) ?? null; }
  removeAttribute(name: string): void { this.attributes.delete(name); }
  getContext(): null { return null; }
  append(...children: (TestElement | string)[]): void {
    for (const child of children) {
      const element = typeof child === 'string' ? Object.assign(new TestElement(), { textContent: child }) : child;
      element.remove();
      element.parentElement = this;
      this.children.push(element);
    }
  }
  prepend(child: TestElement): void {
    if (this.children.length) this.children[0].before(child);
    else this.append(child);
  }
  replaceChildren(...children: TestElement[]): void {
    for (const child of [...this.children]) child.remove();
    this.append(...children);
  }
  before(element: TestElement): void {
    if (!this.parentElement) return;
    element.remove();
    element.parentElement = this.parentElement;
    const siblings = this.parentElement.children;
    siblings.splice(siblings.indexOf(this), 0, element);
  }
  remove(): void {
    if (!this.parentElement) return;
    const siblings = this.parentElement.children;
    siblings.splice(siblings.indexOf(this), 1);
    this.parentElement = null;
  }
  showModal(): void { this.open = true; }
  close(): void { this.open = false; this.dispatchEvent(new Event('close')); }
  focus(): void { Object.assign(globalThis.document, { activeElement: this }); }
  setPointerCapture(id: number): void { this.pointer = id; }
  hasPointerCapture(id: number): boolean { return this.pointer === id; }
  releasePointerCapture(): void { this.pointer = null; }
}

/** Recherche dans le sous-arbre d’un écran ou d’une boîte de dialogue. */
export function matching(root: TestElement, filter: (el: TestElement) => boolean): TestElement | undefined {
  return filter(root) ? root : root.children.map(child => matching(child, filter)).find(Boolean);
}

export const sockets: TestSocket[] = [];

export class TestSocket extends EventTarget {
  static OPEN = 1;
  readyState = TestSocket.OPEN;
  readonly sent: Record<string, unknown>[] = [];
  constructor() {
    super();
    sockets.push(this);
    queueMicrotask(() => this.dispatchEvent(new Event('open')));
  }
  send(raw: string): void { this.sent.push(JSON.parse(raw)); }
  close(): void {
    this.readyState = 3;
    this.dispatchEvent(new Event('close'));
  }
  receive(message: unknown): void {
    this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(message) }));
  }
}
