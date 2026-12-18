import React, {type ReactNode} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import type {StoryboardScene} from '../schemas/storyboard';
import type {StyleTokens} from '../styles/style-loader';
import {captionTextStyle} from '../audio/caption-style';
import {splitCaptionWindow} from '../audio/captions';
import {transitionStyle} from '../templates/semantic/SemanticScene';
import type {RecipeAppearance} from './appearance';
import {shotContentLayout} from './layout';
import {sceneRegions} from '../layout/scene-layout';
import {ReadableText} from '../layout/ReadableText';
import {isExpansionShot} from './expansion/schema';
import {isIllustratedShot} from './illustrated/schema';
import {isWhiteboardShot} from './whiteboard/schema';
import {hasBrandStyle} from '../branding/config';

export interface ShotRenderProps {
  scene: StoryboardScene;
  tokens: StyleTokens;
  showSceneCaptions: boolean;
  externalCaptions?: boolean;
  overlapOutFrames: number;
  chapterTransitionOut?: boolean;
  appearance?: RecipeAppearance;
}
export function shotArea({scene, tokens, showSceneCaptions, externalCaptions}: Pick<ShotRenderProps, 'scene' | 'tokens' | 'showSceneCaptions' | 'externalCaptions'>, width: number, height: number, ownTitle = false) {
  const expansion = scene.shot && isExpansionShot(scene.shot);
  const scale = width / (expansion && width < height ? 1080 : 1920);
  const reserve = expansion || (scene.shot && (isWhiteboardShot(scene.shot) || isIllustratedShot(scene.shot))) ? (width < height ? 170 : 125) * scale : (showSceneCaptions && scene.captions.length > 0) || externalCaptions ? 125 * scale : 0;
  const contentHeight = height - tokens.safeArea.top - tokens.safeArea.bottom - reserve;
  const layout = shotContentLayout(scene.shot);
  const regions = tokens.layoutPolicy ? sceneRegions({width, height, safeArea: tokens.safeArea, captions: reserve > 0, ownTitle}) : undefined;
  const bodyTop = regions?.body.y ?? (ownTitle ? 0 : contentHeight * layout.bodyTop);
  const bodyHeight = regions ? contentHeight - regions.body.y : ownTitle ? contentHeight : contentHeight * layout.bodyHeight;
  return {expansion, scale, regions, layout, contentHeight, bodyTop, bodyHeight};
}

export function ShotShell({scene, tokens, appearance, showSceneCaptions, externalCaptions, overlapOutFrames, chapterTransitionOut, children, ownTitle = false, fullCanvas = false}: ShotRenderProps & {children: ReactNode; ownTitle?: boolean; fullCanvas?: boolean}) {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const {expansion, scale, regions, layout, contentHeight, bodyTop, bodyHeight} = shotArea({scene, tokens, showSceneCaptions, externalCaptions}, width, height, ownTitle);
  const caption = showSceneCaptions ? scene.captions.flatMap((cue) => splitCaptionWindow(cue.text, cue.start, cue.end)).find((cue) => frame >= cue.start && frame < cue.end) : undefined;
  return <AbsoluteFill style={{background: appearance?.background ?? tokens.background, color: appearance?.stageInk ?? tokens.ink, fontFamily: tokens.bodyFont, overflow: 'hidden', ...transitionStyle(scene, frame, overlapOutFrames, chapterTransitionOut)}}>
    {appearance?.decoration === 'paper' ? <div aria-hidden style={{position: 'absolute', inset: 36 * scale, borderTop: `2px solid ${tokens.ink}45`, pointerEvents: 'none'}} /> : null}
    {appearance?.decoration === 'grid' ? <div aria-hidden style={{position: 'absolute', inset: 0, backgroundImage: `linear-gradient(${appearance.lineInk}12 1px, transparent 1px), linear-gradient(90deg, ${appearance.lineInk}12 1px, transparent 1px)`, backgroundSize: `${64 * scale}px ${64 * scale}px`, maskImage: 'radial-gradient(ellipse, black, transparent 90%)', pointerEvents: 'none'}} /> : null}
    {appearance?.decoration === 'floor' ? <div aria-hidden style={{position: 'absolute', left: '12%', right: '12%', bottom: '16%', height: '10%', background: appearance.dark ? `${appearance.lineInk}20` : `${tokens.ink}14`, borderRadius: '50%', filter: `blur(${32 * scale}px)`, pointerEvents: 'none'}} /> : null}
    {appearance?.decoration === 'split' ? <div aria-hidden style={{position: 'absolute', left: '50%', top: '12%', bottom: '18%', width: scale, background: `${tokens.ink}15`}} /> : null}
    <div style={fullCanvas ? {position: 'absolute', inset: 0} : {position: 'absolute', left: tokens.safeArea.left, right: tokens.safeArea.right, top: tokens.safeArea.top, height: contentHeight}}>
      {!ownTitle ? <h1 data-layout-title style={{margin: 0, position: 'absolute', top: regions ? 0 : '2%', fontFamily: tokens.displayFont, fontSize: regions?.titleMax ?? layout.titleFont * scale, lineHeight: regions ? 1.35 : 1.1, height: regions?.title.height, maxWidth: hasBrandStyle(tokens.id) ? 1600 * scale - tokens.safeArea.left - 24 * scale : '96%'}}>{tokens.layoutPolicy ? <ReadableText text={scene.title} /> : scene.title}</h1> : null}
      <div data-layout-body style={fullCanvas ? {position: 'absolute', inset: 0} : {position: 'absolute', left: 0, right: 0, top: regions ? bodyTop : ownTitle ? 0 : `${layout.bodyTop * 100}%`, height: regions ? bodyHeight : ownTitle ? '100%' : `${layout.bodyHeight * 100}%`}}>{children}</div>
    </div>
    {caption ? <div data-layout-caption style={{...captionTextStyle(tokens), position: 'absolute', left: tokens.safeArea.left, right: tokens.safeArea.right, bottom: tokens.safeArea.bottom + 10 * scale, fontSize: (fullCanvas ? 46 : expansion && width < height ? 32 : 28) * scale, lineHeight: 1.3}}>{caption.text}</div> : null}
  </AbsoluteFill>;
}
