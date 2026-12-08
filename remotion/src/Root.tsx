import React from "react";
import { Composition } from "remotion";
import { BalvanoShort, BALVANO_FRAMES } from "./videos/balvano/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="BalvanoShort" component={BalvanoShort} durationInFrames={BALVANO_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
