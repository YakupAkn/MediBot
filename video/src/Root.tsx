import React from "react";
import { Composition } from "remotion";
import { FilmFlow2, FLOW2_FRAMES } from "./FilmFlow2";
import { FilmProduct, PRODUCT_FRAMES } from "./FilmProduct";

const FPS = 60;

export const Root: React.FC = () => (
  <>
    {/* Film A - Akis: hizli veri zinciri, 26 sn, 1920x1080 */}
    <Composition
      id="Akis"
      component={FilmFlow2}
      durationInFrames={FLOW2_FRAMES}
      fps={FPS}
      width={1920}
      height={1080}
    />
    {/* Film B - Urun: hizli donanim + uygulama turu, 24 sn, 1920x1080 */}
    <Composition
      id="Urun"
      component={FilmProduct}
      durationInFrames={PRODUCT_FRAMES}
      fps={FPS}
      width={1920}
      height={1080}
    />
  </>
);
