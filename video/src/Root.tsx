import React from "react";
import { Composition } from "remotion";
import { FilmPromo } from "./FilmPromo";
import { FilmDemo, DEMO_FRAMES } from "./FilmDemo";
import { FilmFlow, FLOW_FRAMES } from "./FilmFlow";
import { FilmBuild, BUILD_FRAMES } from "./FilmBuild";
import { FilmDay, DAY_FRAMES } from "./FilmDay";

const FPS = 60;

export const Root: React.FC = () => (
  <>
    {/* Film 1 — sinematik ürün tanıtımı (1010 kare ≈ 17 sn) */}
    <Composition
      id="Promo-Vertical"
      component={FilmPromo}
      durationInFrames={1010}
      fps={FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="Promo-Horizontal"
      component={FilmPromo}
      durationInFrames={1010}
      fps={FPS}
      width={1920}
      height={1080}
    />
    {/* Film 2 — kurulum + alarm akışı (1770 kare ≈ 29,5 sn) */}
    <Composition
      id="Demo-Vertical"
      component={FilmDemo}
      durationInFrames={DEMO_FRAMES}
      fps={FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="Demo-Horizontal"
      component={FilmDemo}
      durationInFrames={DEMO_FRAMES}
      fps={FPS}
      width={1920}
      height={1080}
    />
    {/* Film 3 — veri zinciri / kinetik tipografi (1710 kare ≈ 28,5 sn) */}
    <Composition
      id="Flow-Vertical"
      component={FilmFlow}
      durationInFrames={FLOW_FRAMES}
      fps={FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="Flow-Horizontal"
      component={FilmFlow}
      durationInFrames={FLOW_FRAMES}
      fps={FPS}
      width={1920}
      height={1080}
    />
    {/* Film 4 — donanım anatomisi (1410 kare ≈ 23,5 sn) */}
    <Composition
      id="Build-Vertical"
      component={FilmBuild}
      durationInFrames={BUILD_FRAMES}
      fps={FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="Build-Horizontal"
      component={FilmBuild}
      durationInFrames={BUILD_FRAMES}
      fps={FPS}
      width={1920}
      height={1080}
    />
    {/* Film 5 - doz gunlugu / gun zaman cizelgesi (1410 kare ~ 23,5 sn) */}
    <Composition
      id="Day-Vertical"
      component={FilmDay}
      durationInFrames={DAY_FRAMES}
      fps={FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="Day-Horizontal"
      component={FilmDay}
      durationInFrames={DAY_FRAMES}
      fps={FPS}
      width={1920}
      height={1080}
    />
  </>
);
