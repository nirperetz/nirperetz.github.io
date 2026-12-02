/**
 * Merges keyboard and on-screen touch buttons into one snapshot per frame:
 * { left, right, jumpHeld, jumpPressed, talkPressed }.
 */
export class InputController {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();
    this.touch = { left: false, right: false, jump: false, talk: false, jumpPressed: false, talkPressed: false };
    this.onKey = null; // optional hook for UI shortcuts; return true to swallow
    window.addEventListener('keydown', (e) => {
      if (this.onKey && this.onKey(e)) {
        e.preventDefault();
        return;
      }
      if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return;
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', ' ', 'arrowdown'].includes(k)) e.preventDefault();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => {
      this.keys.clear();
      Object.assign(this.touch, { left: false, right: false, jump: false, talk: false });
    });
  }

  snapshot() {
    const k = this.keys;
    const p = this.pressed;
    const t = this.touch;
    const s = {
      left: k.has('arrowleft') || k.has('a') || t.left,
      right: k.has('arrowright') || k.has('d') || t.right,
      jumpHeld: k.has('arrowup') || k.has('w') || k.has(' ') || t.jump,
      jumpPressed: p.has('arrowup') || p.has('w') || p.has(' ') || t.jumpPressed,
      talkPressed: p.has('e') || p.has('enter') || p.has('arrowdown') || p.has('s') || t.talkPressed,
      notebookPressed: p.has('n'),
    };
    p.clear();
    t.jumpPressed = false;
    t.talkPressed = false;
    return s;
  }
}
