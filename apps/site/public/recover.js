const KEY = 'site.recovered';
const PAUSE = 1000;

function loadAgain(missing) {
  if (sessionStorage.getItem(KEY) === missing) return;
  sessionStorage.setItem(KEY, missing);
  setTimeout(() => location.reload(), PAUSE);
}

addEventListener('error', ({ target }) => target instanceof HTMLScriptElement && loadAgain(target.src), true);
addEventListener('vite:preloadError', ({ payload }) => loadAgain(payload.message));
