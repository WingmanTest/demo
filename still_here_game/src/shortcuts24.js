// A single right-hand column. The prologue uses just Social.
const icons = {
  rsBag: `<g stroke="currentColor" stroke-width="2" stroke-linejoin="round">
    <path fill="none" d="M11 9V6q0-2 2.5-2h5Q21 4 21 6v3"/>
    <path d="M5.5 11h21l1.3 13.5q.2 2.5-2.5 2.5H6.7q-2.7 0-2.5-2.5Z" fill="#603927"/>
    <path d="M5 8h22l1 7-12 4L4 15Z" fill="#955931"/>
    <path d="M7 10h18" opacity=".53" stroke-width="1"/>
    <path fill="#f9d58a" stroke="#402313" stroke-width="1.4" d="M13 15h6v7l-3 2-3-2Z"/>
    <path stroke="#56321f" stroke-width="1.7" d="M16 17v3"/>
  </g>`,
  mmoBtn: `<g fill="currentColor">
    <circle cx="22" cy="10" r="4.7"/>
    <path d="M14.7 24v-2.1c0-3.7 3.3-6.1 7.3-6.1s7.9 2.7 7.9 6.6V24Z"/>
    <g stroke="#17171d" stroke-width="1.7">
      <path d="M1.5 27.8v-2.2c0-4.8 4.4-8.1 9.8-8.1s9.8 3.3 9.8 8.1v2.2Z"/>
      <circle cx="11.3" cy="11.3" r="6.1"/>
    </g>
  </g>`
};

export function shortcut(id, label, panel) {
  let row = document.getElementById('rsrow');
  if (!row) {
    row = document.createElement('div');
    row.id = 'rsrow';
    (document.getElementById('rsHud') || document.body).appendChild(row);
  }
  const button = document.createElement('button');
  button.id = id;
  button.type = 'button';
  button.title = label;
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-controls', panel);
  button.setAttribute('aria-haspopup', 'dialog');
  button.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">' + icons[id] + '</svg>';
  if (id === 'mmoBtn') button.insertAdjacentHTML('beforeend','<span class="bdg" aria-hidden="true"></span>');
  row.appendChild(button);
  return button;
}
