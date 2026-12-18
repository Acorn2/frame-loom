import {smoothStep, beatPhase, entranceStyle, glide} from '../choreography';
import React, {useEffect, useState} from 'react';
import {Img, cancelRender, continueRender, delayRender, useCurrentFrame, useVideoConfig} from 'remotion';
import {ShotShell, type ShotRenderProps} from '../ShotShell';
import type {ShotPlan} from '../compile-shot';
import {isDirectionShot} from './schema';
import {directionAnchor, directionEase, directionInsets, directionPlacement, directionProgress, pointerAt, projectScreen} from './layout';
import {mixColor} from '../appearance';

function useImageSize(source: string) {
  const [size, setSize] = useState<{width: number; height: number}>();
  const [handle] = useState(() => delayRender('Read real source image dimensions'));
  useEffect(() => {
    let live = true;
    const image = new Image();
    image.onload = () => {if (live) setSize({width: image.naturalWidth, height: image.naturalHeight}); continueRender(handle);};
    image.onerror = () => {continueRender(handle); cancelRender(new Error('产品实演来源图片无法读取。'));};
    image.src = source;
    return () => {live = false; image.onload = null; image.onerror = null; continueRender(handle);};
  }, [source, handle]);
  return size;
}
function SourceImage({source, crop, width, height, pointer, accent}: {source: string; crop: {x: number; y: number; width: number; height: number}; width: number; height: number; pointer: ReturnType<typeof pointerAt>; accent: string}) {
  const size = useImageSize(source);
  if (!size) return <Img src={source} style={{position: 'absolute', width: 1, height: 1, opacity: 0}}/>;
  const image = projectScreen(size, crop, width, height);
  const screen = <Img src={source} style={{position: 'absolute', maxWidth: 'none', ...image}}/>;
  if (!pointer) return screen;
  const {x, y, t, mode, spotlight} = pointer;
  const cx = image.left + image.width * x, cy = image.top + image.height * y;
  // Choose the approach once. Re-evaluating the side during a pan can
  // teleport the pointer across the screen as the control crosses center.
  const end = pointer.landing;
  const leftward = end ? x > end.x + end.width / 2 : cx > width / 2;
  const upward = end ? y > end.y + end.height / 2 : cy > height / 2;
  const travel = end ? 1 - smoothStep((t - .16) / .55) : 1 - (spotlight ? glide : directionEase)((t - .16) / .49);
  const dx = spotlight ? Math.min(220, width * .23) * (leftward ? -1 : 1) : 70;
  const dy = spotlight ? (upward ? -110 : 110) : 96;
  const arc = spotlight ? 45 * Math.sin(Math.PI * travel) : 0;
  const light = glide((t - .48) / .23) * glide((1 - t) / .14);
  const pulse = end ? Math.max(0, (t - .78) / .22) : Math.max(0, (t - .65) / .35);
  return <>{screen}
    {spotlight && light > 0 && <div aria-hidden style={{
      position: 'absolute', pointerEvents: 'none', boxSizing: 'border-box',
      left: image.left + image.width * spotlight.x, top: image.top + image.height * spotlight.y,
      width: image.width * spotlight.width, height: image.height * spotlight.height,
      border: `3px solid ${accent}`, borderRadius: 13, boxShadow: '0 0 0 3000px rgba(12,20,30,.36)',
      opacity: light, transform: `scale(${1 + .12 * (1 - light)})`
    }}/>}
    <svg aria-hidden width={width} height={height} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
    <g transform={`translate(${cx} ${cy})`} opacity={Math.min(directionEase((t - .18) / .25), (1 - t) * 8)}>
      {!spotlight && <circle r={28} fill={accent} fillOpacity={.15} stroke={accent} strokeWidth={3} opacity={1 - travel}/>}
      {mode === 'click' && pulse > 0 && <circle r={14 + 46 * directionEase(pulse)} stroke={accent} strokeWidth={5} fill="none" opacity={1 - pulse}/>}
      <path transform={`translate(${travel * dx} ${travel * dy + arc}) scale(${mode === 'click' ? 1 - .22 * Math.sin(Math.PI * pulse) : 1})`}
        d="M0 0L8 39L17 29L26 45L34 40L24 24L38 22Z" strokeLinejoin="round" fill="#17202b" stroke="white" strokeWidth={3}/>
    </g>
  </svg></>;
}

const weight = {regular: 400, medium: 550, bold: 750};
export function DirectionScene(props: ShotRenderProps & {plan: ShotPlan}) {
  const {scene, tokens} = props, shot = scene.shot, frame = useCurrentFrame(), {width} = useVideoConfig();
  if (!shot || !isDirectionShot(shot)) throw new Error('DirectionScene requires an exact registered direction recipe');
  const scale = width / 1920, mechanical = shot.id === 'mechanism-map';
  const surface = mechanical ? mixColor(tokens.background, tokens.ink, .055) : tokens.paper, stroke = tokens.grid, active = tokens.accent, ink = tokens.ink;
  const marker = `${scene.id}-direction-arrow`;
  return <ShotShell {...props} ownTitle fullCanvas>
    <div style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transform: `scale(${scale})`, transformOrigin: 'top left', fontFamily: tokens.bodyFont}}>
      {mechanical && <svg aria-hidden width={1920} height={1080} style={{position: 'absolute', inset: 0}}>
        <defs><pattern id={`${scene.id}-grid`} width={64} height={64} patternUnits="userSpaceOnUse"><path d="M64 0H0V64" fill="none" stroke={stroke} strokeWidth={1} opacity={.45}/></pattern></defs>
        <rect width={1920} height={1080} fill={`url(#${scene.id}-grid)`}/>
      </svg>}
      {scene.layers.map(layer => {
        const e = shot.elements[layer.id]!, box = directionPlacement(scene, shot, layer.id, frame), opacity = e.carry ? 1 : directionProgress(scene, layer.id, 'reveal', frame);
        const highlight = directionProgress(scene, layer.id, 'highlight', frame);
        const emphasized = highlight > .5;
        const color = shot.motionDetail ? mixColor(tokens[e.color], active, highlight) : emphasized ? active : tokens[e.color];
        const inset = directionInsets(e.kind, box), innerWidth = box.width - inset.width;
        const at = e.emphasis ? layer.label!.indexOf(e.emphasis) : -1;
        const panel = ['panel', 'film', 'gate', 'plane'].includes(e.kind);
        const textStyle: React.CSSProperties = {fontFamily: tokens.bodyFont, fontSize: e.fontSize, fontWeight: weight[e.weight], lineHeight: 1.3, color, textAlign: e.align, whiteSpace: 'pre', margin: 0};
        return <div key={layer.id} {...(e.kind === 'plane' ? {'data-layout-plane': layer.id} : {'data-layout-node': layer.id})}
          style={{position: 'absolute', left: box.x, top: box.y, width: box.width, height: box.height, opacity, transform: `translateY(${mechanical ? 10 * (1 - opacity) : 16 * (1 - opacity)}px)`, ...(e.entrance ? entranceStyle(e.entrance, beatPhase(scene, layer.id, frame)) : {})}}>
          {panel && <svg aria-hidden width={box.width} height={box.height} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
            {e.kind === 'gate' ? <path d={`M${box.width / 2} 0L${box.width} ${box.height / 2}L${box.width / 2} ${box.height}L0 ${box.height / 2}Z`} fill={surface} stroke={color} strokeWidth={2}/>
              : e.kind === 'plane' ? <><path d={`M0 ${box.height * .48}L${box.width * .55} 0L${box.width} ${box.height * .43}L${box.width * .45} ${box.height * .92}Z`} fill={surface} stroke={color} strokeWidth={1.5}/><path d={`M0 ${box.height * .48}v${box.height * .08}L${box.width * .45} ${box.height}L${box.width} ${box.height * .51}v-${box.height * .08}M${box.width * .45} ${box.height * .92}v${box.height * .08}`} fill="none" stroke={color}/></>
                : <rect width={box.width} height={box.height} fill={surface} stroke={shot.motionDetail ? mixColor(tokens[e.color] === ink ? stroke : tokens[e.color], active, highlight) : emphasized ? active : color === ink ? stroke : color}
                  strokeWidth={shot.motionDetail ? 1 + highlight : emphasized ? 2 : 1}/>}
            {e.kind === 'film' && Array.from({length: 7}, (_, i) => <g key={i}><rect x={12 + i * (box.width - 36) / 7} y={7} width={12} height={4} fill={stroke}/><rect x={12 + i * (box.width - 36) / 7} y={box.height - 11} width={12} height={4} fill={stroke}/></g>)}
          </svg>}
          {e.kind === 'media' ? <>
            <div data-layout-media data-layout-focused={String(Boolean(e.crop) || (shot.id === 'product-showcase' && shot.focus.some(f => f.target === layer.id)))} style={{position: 'absolute', inset: '0 0 34px', overflow: 'hidden', border: `1px solid ${stroke}`, background: surface, boxShadow: `0 24px 54px ${ink}15`}}>
              <SourceImage source={layer.assetDataUri ?? layer.asset!} crop={box.crop} width={box.width} height={Math.max(1, box.height - 34)} pointer={pointerAt(scene, shot, layer.id, frame)} accent={active}/>
            </div>
            <div data-layout-text-group style={{...textStyle, position: 'absolute', top: box.height - 28, width: box.width, fontSize: e.fontSize, lineHeight: '28px', color: tokens.muted}}>{layer.label}</div>
          </> : <div style={{position: 'absolute', left: inset.x, top: inset.y, width: innerWidth}}>
            <div data-layout-text-group style={textStyle}>{at >= 0 ? <>{layer.label!.slice(0, at)}<span style={{color: active}}>{e.emphasis}</span>{layer.label!.slice(at + e.emphasis!.length)}</> : layer.label}</div>
            {layer.text && <div data-layout-text-group style={{...textStyle, fontSize: e.bodySize, fontWeight: 400, color: tokens.muted, marginTop: 14}}>{layer.text}</div>}
          </div>}
        </div>;
      })}
      {shot.id === 'mechanism-map' && <svg aria-hidden width={1920} height={1080} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
        <defs><marker id={marker} viewBox="0 0 10 10" refX={9} refY={5} markerWidth={7} markerHeight={7} orient="auto"><path d="M1 1L9 5L1 9" fill="none" stroke={active} strokeWidth={1.2}/></marker></defs>
        {scene.connections.map(link => {
          const route = shot.routes[link.id]!, from = directionAnchor(shot.elements[link.from]!, route.fromSide), to = directionAnchor(shot.elements[link.to]!, route.toSide);
          const points = [from, ...route.via, to], d = `M${points.map(p => p.join(' ')).join(' L')}`;
          const draw = scene.beats.find(b => b.target === link.id && b.action === 'draw')!;
          const p = shot.motionDetail ? glide((frame - draw.start) / draw.duration) : directionProgress(scene, link.id, 'draw', frame);
          return <g key={link.id} opacity={p > 0 ? 1 : 0}><path d={d} fill="none" stroke={mixColor(tokens.background, tokens[route.color], .28)} strokeWidth={1}/><path d={d} fill="none" stroke={tokens[route.color]} strokeWidth={2.2} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} markerEnd={route.arrow && p === 1 ? `url(#${marker})` : undefined}/>
            {shot.motionDetail && p > 0 && p < 1 && <path d={d} fill="none" stroke={tokens[route.color]} strokeWidth={5}
              strokeLinecap="round" pathLength={1} strokeDasharray=".1 1" strokeDashoffset={.1 - p} opacity={Math.sin(p * Math.PI)}/>}
          </g>;
        })}
      </svg>}
    </div>
  </ShotShell>;
}
