// A small glass dialog that resolves true (confirm) or false (cancel / Escape).

export function confirmDialog({ title, body, confirm = 'OK', cancel = 'Cancel', danger = false }) {
  return new Promise(resolve => {
    const d = document.createElement('dialog');
    d.className = 'dlg glass';
    d.innerHTML = `<form method="dialog">
        <h3></h3><div class="dlg-body"></div>
        <div class="dlg-actions">
          ${cancel ? '<button class="btn ghost" value="cancel"></button>' : ''}
          <button class="btn${danger ? ' danger' : ''}" value="ok"></button>
        </div>
      </form>`;
    d.querySelector('h3').textContent = title;
    d.querySelector('.dlg-body').innerHTML = body;
    if (cancel) d.querySelector('[value=cancel]').textContent = cancel;
    d.querySelector('[value=ok]').textContent = confirm;
    d.addEventListener('close', () => { resolve(d.returnValue === 'ok'); d.remove(); });
    document.body.appendChild(d);
    d.showModal();
    d.querySelector('[value=ok]').focus();
  });
}
