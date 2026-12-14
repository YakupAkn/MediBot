import React, { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";

/**
 * Yerel Sora (başlık/gövde) ve IBM Plex Mono (kod/rakam) fontlarını yükler.
 * Türkçe karakterler (ı, ş, ğ, İ) latin-ext alt kümesinde olduğu için her iki
 * alt küme unicode-range ile ayrı ayrı tanımlanır. CDN kullanılmaz.
 *
 * `document.fonts.ready` beklenerek ilk karenin yanlış fontla çizilmesi
 * engellenir.
 */
const LATIN =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC," +
  "U+0304,U+0308,U+0329,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193," +
  "U+2212,U+2215,U+FEFF,U+FFFD";

const LATIN_EXT =
  "U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020," +
  "U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";

const SORA = ["400", "500", "600", "700", "800"];
const MONO = ["400", "500", "600"];

const faces = (): string => {
  const out: string[] = [];
  const push = (family: string, weight: string, file: string, range: string) => {
    out.push(
      `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;` +
        `font-display:block;unicode-range:${range};` +
        `src:url('${staticFile(`fonts/${file}`)}') format('woff2');}`
    );
  };
  for (const w of SORA) {
    push("Sora", w, `Sora-${w}-latin.woff2`, LATIN);
    push("Sora", w, `Sora-${w}-latin-ext.woff2`, LATIN_EXT);
  }
  for (const w of MONO) {
    push("IBM Plex Mono", w, `IBMPlexMono-${w}-latin.woff2`, LATIN);
    push("IBM Plex Mono", w, `IBMPlexMono-${w}-latin-ext.woff2`, LATIN_EXT);
  }
  return out.join("\n");
};

export const Fonts: React.FC = () => {
  const [handle] = useState(() => delayRender("fontlar yükleniyor"));
  const [css] = useState(faces);

  useEffect(() => {
    let cancelled = false;
    let released = false;
    const done = () => {
      if (cancelled || released) return;
      released = true;
      continueRender(handle);
    };
    const timer = setTimeout(done, 5000);
    document.fonts.ready.then(done).catch(done);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [handle]);

  return <style dangerouslySetInnerHTML={{ __html: css }} />;
};
