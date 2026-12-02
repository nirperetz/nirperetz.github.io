import { h } from './dom.js';

/**
 * On-screen buttons for phones. Writes into a shared `touch` state object
 * that the InputController reads; it never talks to the model.
 */
export class TouchControlsView {
  constructor(root, touch) {
    const hold = (name, label, aria) => {
      const b = h(`button.tc.tc--${name}`, { 'aria-label': aria, type: 'button' }, label);
      const down = (e) => {
        e.preventDefault();
        b.setPointerCapture?.(e.pointerId);
        touch[name] = true;
        if (name === 'jump') touch.jumpPressed = true;
        if (name === 'talk') touch.talkPressed = true;
        b.classList.add('is-down');
      };
      const up = (e) => {
        e.preventDefault();
        touch[name] = false;
        b.classList.remove('is-down');
      };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('lostpointercapture', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      return b;
    };
    this.talkBtn = hold('talk', '💬', 'Talk');
    this.el = h(
      'div.touch',
      h('div.touch__dpad', hold('left', '◀', 'Move left'), hold('right', '▶', 'Move right')),
      h('div.touch__act', this.talkBtn, hold('jump', '▲', 'Jump')),
    );
    root.append(this.el);
  }

  update(m) {
    this.el.hidden = !(m.phase === 'explore' || m.phase === 'takeover' || m.phase === 'rival');
    this.talkBtn.classList.toggle('is-ready', !!m.canTalk);
  }
}
