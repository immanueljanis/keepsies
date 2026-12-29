/** WebGL cannot read CSS variables, so the brand colours are looked up once. */
export function palette() {
  const css = getComputedStyle(document.documentElement);
  const get = (name: string) => css.getPropertyValue(`--brand-${name}`).trim();
  return {
    ink: get("ink"),
    white: get("raised"),
    blue: get("blue"),
    blueMid: get("blue-mid"),
    blueLight: get("blue-light"),
    sunken: get("sunken"),
    usdc: get("usdc"),
    metal: get("metal"),
    metalLight: get("metal-light"),
  };
}
export type Palette = ReturnType<typeof palette>;
