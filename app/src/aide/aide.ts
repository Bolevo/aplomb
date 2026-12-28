// The texts to give to an AI: one touch copies them. The button keeps its size when its word changes (aide.css).
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-copier]')) {
  const texte = document.getElementById(b.dataset.copier!)!, mot = b.textContent;
  let retour = 0;
  b.addEventListener('click', async () => {
    // (the end of the text waits for the request: its last space counts)
    const copie = await navigator.clipboard?.writeText(`${texte.textContent!.trim()} `).then(() => true, () => false);
    if (!copie) return void getSelection()?.selectAllChildren(texte); // refused: it is selected, for the browser's own menu
    b.textContent = 'Copié';
    clearTimeout(retour);
    retour = window.setTimeout(() => (b.textContent = mot), 2500);
  });
}
