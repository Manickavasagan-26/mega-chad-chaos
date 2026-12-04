import * as Phaser from 'phaser';

export type Action =
  | 'left' | 'right' | 'up' | 'down'
  | 'punch' | 'kick' | 'legday' | 'flex' | 'sprint'
  | 'pause' | 'confirm' | 'mute';

const KEYMAP: Record<Action, string[]> = {
  left: ['LEFT'],
  right: ['RIGHT'],
  up: ['UP'],
  down: ['DOWN'],
  punch: ['Z'],
  kick: ['X'],
  legday: ['SPACE'],
  flex: ['S'],
  sprint: ['C', 'SHIFT'],
  pause: ['P', 'ESC'],
  confirm: ['ENTER'],
  mute: ['M'],
};

/**
 * Merges keyboard keys with the on-screen touch pad. Each frame call update()
 * once, then read down()/pressed()/released().
 */
export class Controls {
  private keys = new Map<Action, Phaser.Input.Keyboard.Key[]>();
  private virtual = new Set<Action>();
  private now = new Set<Action>();
  private before = new Set<Action>();
  private tapped = new Set<Action>();
  private pending = new Set<Action>();

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) return;
    const byCode = new Map<number, Action>();
    for (const action of Object.keys(KEYMAP) as Action[]) {
      const keys = (KEYMAP[action] ?? []).map((code) => kb.addKey(code, true, false));
      this.keys.set(action, keys);
      for (const k of keys) byCode.set(k.keyCode, action);
    }
    // Latch raw keydown events so a tap shorter than one frame is never lost.
    kb.on('keydown', (e: KeyboardEvent) => {
      const action = byCode.get(e.keyCode);
      if (action && !e.repeat) this.pending.add(action);
    });
  }

  setVirtual(action: Action, down: boolean): void {
    if (down) this.virtual.add(action);
    else this.virtual.delete(action);
  }

  clearVirtual(): void {
    this.virtual.clear();
    this.pending.clear();
  }

  update(): void {
    this.before = this.now;
    this.now = new Set(this.virtual);
    this.tapped = this.pending;
    this.pending = new Set();
    for (const [action, keys] of this.keys) {
      if (keys.some((k) => k.isDown)) this.now.add(action);
    }
  }

  down(a: Action): boolean {
    return this.now.has(a);
  }

  pressed(a: Action): boolean {
    return this.tapped.has(a) || (this.now.has(a) && !this.before.has(a));
  }

  released(a: Action): boolean {
    return !this.now.has(a) && this.before.has(a);
  }

  anyPressed(): boolean {
    for (const a of this.now) if (!this.before.has(a)) return true;
    return this.tapped.size > 0;
  }
}
