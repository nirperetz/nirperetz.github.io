/** Minimal DOM helper: h('div.cls', {attrs}, ...children). */
export function h(tag, attrs, ...children) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (attrs != null && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
    children.unshift(attrs);
    attrs = null;
  }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** Reveals text a few characters at a time. Returns { skip(), done }. */
export function typewriter(el, text, cps = 70, onDone) {
  let i = 0;
  let done = false;
  el.textContent = '';
  const timer = setInterval(() => {
    i += 2;
    el.textContent = text.slice(0, i);
    if (i >= text.length) finish();
  }, 2000 / cps);
  function finish() {
    if (done) return;
    done = true;
    clearInterval(timer);
    el.textContent = text;
    onDone?.();
  }
  return {
    skip: finish,
    get done() {
      return done;
    },
  };
}
