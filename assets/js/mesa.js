/* La mesa de trabajo: la hoja larga está armada en CSS (assets/img/mesa/tramos).
   La zona fijada de Proyectos se alinea con la hoja lisa del resto de la página. */
(() => {
  const wrap = document.querySelector('.tira-wrap');
  const alinear = () => {
    if (!wrap) return;
    const ref = wrap.parentElement.classList.contains('pin-spacer') ? wrap.parentElement : wrap;
    wrap.style.backgroundPositionY = -Math.round(ref.getBoundingClientRect().top + scrollY) + 'px';
  };
  alinear();
  addEventListener('load', alinear);
  if (window.ScrollTrigger) ScrollTrigger.addEventListener('refresh', alinear);
})();
