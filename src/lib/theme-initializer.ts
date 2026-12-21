/**
 * Dark/light prepaint. next-themes' bundled ThemeScript is emitted with a `__name` helper call
 * that is never defined, so it throws a ReferenceError before applying the theme and every page
 * paints light first, then flips to dark after hydration. This plain inline script runs before
 * first paint instead; the ThemeProvider's own script is neutralised with scriptProps type="text/plain".
 * Same fix as the game-refactor template (2026-12-17).
 */
export const THEME_SETTINGS = {
  attribute: "class",
  defaultTheme: "dark",
  enableSystem: false,
} as const;

export const THEME_INITIALIZER = `(function(){
  var theme="dark";
  try{
    var saved=localStorage.getItem("theme");
    if(saved==="dark"||saved==="light")theme=saved;
    else if(saved!==null)localStorage.removeItem("theme");
  }catch(storageError){}
  var root=document.documentElement;
  root.classList.remove("light","dark");
  root.classList.add(theme);
  root.style.colorScheme=theme;
})();`;
