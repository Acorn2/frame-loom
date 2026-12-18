import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {shotArea, ShotShell, type ShotRenderProps} from '../ShotShell';
import type {ShotPlan} from '../compile-shot';
import {beatProgress, curves} from '../motion';
import {actionProgress} from '../frame-state';
import {glide} from '../choreography';
import {regroupPoints} from '../expansion/layout';
import {useUiText} from '../../i18n/ui-language';
export function odometerPosition(progress: number, digit: number, index: number, count: number) {
  const stop = .4 + .4 * index / Math.max(1, count - 1);
  if (progress >= stop + .2) return 20 + digit;
  const spinning = progress / stop * 12;
  if (progress <= stop) return spinning;
  const p = Math.min(1, (progress - stop) / .2);
  return 12 + (8 + digit) * (1 - (1 - p) ** 3);
}
type Bar = {x: number; y: number; width: number; height: number};
export function gridOrigin(bar: Bar, total: number, index: number) {
  const columns = Math.ceil(Math.sqrt(total)), w = bar.width / columns, h = bar.height * columns / total;
  return {x: bar.x + (index % columns + .5) * w, y: bar.y + bar.height - (Math.floor(index / columns) + .5) * h, r: .38 * Math.min(w, h)};
}

// Convert canonical 1920-wide chart coordinates to the local SVG viewBox,
// accounting for both caption reserve and the SVG's centered letterboxing.
function localBar(props: ShotRenderProps, bar: Bar, width: number, height: number) {
  const {bodyTop, bodyHeight, scale} = shotArea(props, width, height);
  const safe = props.tokens.safeArea;
  const w = width - safe.left - safe.right;
  const unit = Math.min(w * .44 / 520, bodyHeight * .96 / 580);
  return {x: 260 + (bar.x * scale - safe.left - w * .78) / unit,
    y: 290 + (bar.y * scale - safe.top - bodyTop - bodyHeight * .48) / unit,
    width: bar.width * scale / unit, height: bar.height * scale / unit};
}

function GrowthDots({base, total, fromChart, t, ink, accent, origin, reveal}: {origin?: Bar; reveal: number; fromChart?: string; base: number; total: number; t: number; ink: string; accent: string}) {
  const [cloud, , , matrix] = regroupPoints([base, total - base], 520, 520, false);
  const step = 420 / Math.ceil(Math.sqrt(total));
  return <svg viewBox="0 0 520 580" style={{overflow: origin ? 'visible' : undefined, height: '96%', width: '44%', position: 'absolute', right: 0, top: 0}}>
    {matrix!.map((point, i) => {
      const start = cloud![i]!;
      const p = glide((t - (point.group ? .39 : .08) - .18 * i / total) / .4);
      const x = 260 + (point.x - 260) * step / (520 / 58 * 1.3);
      const y = 260 + (point.y - 260) * step / (520 / 28 * 1.3);
      if (fromChart) {
        const lift = point.group ? glide(t * 2.5) : 0;
        const wave = Math.sin(Math.PI * glide((t - .12 * (i % Math.ceil(Math.sqrt(total))) / Math.ceil(Math.sqrt(total))) / .7));
        const from = origin && gridOrigin(origin, total, i);
        const move = reveal;
        const blend = (a: number | undefined, b: number) => a === undefined ? b : a + (b - a) * move;
        return <circle key={i} cx={blend(from?.x, x)} cy={blend(from?.y, 520 - y) - lift * 18} r={blend(from?.r, step * (.35 + (point.group ? .1 * wave : 0)))}
          fill={point.group ? accent : ink}/>;
      }
      return <circle key={i} cx={start.x * (1 - p) + x * p} cy={start.y * (1 - p) + y * p}
        r={Math.min(22, step * .35) * (.48 + .52 * p)} opacity={point.group ? p : .45 + .55 * p} fill={point.group ? accent : ink}/>;
    })}
    <text data-layout-text-group x={260} y={545} textAnchor="middle" fill={ink} fontWeight={650} fontSize={35} opacity={glide((t - .65) / .35)}>
      {base}<tspan fill={accent}>{' + ' + (total - base)}</tspan>{' = ' + total}
    </text>
  </svg>;
}
export function DataP1(props: ShotRenderProps & {plan: ShotPlan}) {
  const ui = useUiText();
  const {scene, tokens, plan, appearance} = props; const frame = useCurrentFrame(); const {width, height} = useVideoConfig(), scale = width / 1920;
  const shot = scene.shot;
  if (shot?.id !== 'timeline-travel' && shot?.id !== 'odometer-roll') throw new Error('data contract required');
  if (shot.id === 'timeline-travel') {
    const current = Math.max(0, shot.slots.items.reduce((last, id, index) => plan.actions.find((beat) => beat.target === id && ['enter', 'reveal'].includes(beat.action))!.start <= frame ? index : last, 0));
    const p = beatProgress(plan, shot.slots.items[current]!, ['enter', 'reveal'], frame, curves.handoff);
    const camera = current ? current - 1 + p : 0;
    return <ShotShell {...props}><div style={{position: 'relative', height: '100%', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: '12%', height: '72%', width: '100%', transform: `translateX(${-camera * 105}%)`}}>
        <div aria-hidden style={{position: 'absolute', top: '18%', left: '45%', width: `${(shot.slots.items.length - 1) * 105}%`, height: 4 * scale, background: appearance?.lineInk ?? tokens.accent}} />
        {shot.slots.items.map((id, i) => {
          const layer = scene.layers.find((layer) => layer.id === id)!;
          return <div key={id} style={{position: 'absolute', left: `${i * 105 + 18}%`, width: '64%', top: 0, height: '100%', opacity: actionProgress(plan, id, ['enter', 'reveal'], frame)}}>
            <div style={{fontSize: 64 * scale, textAlign: 'center', color: appearance?.lineInk ?? tokens.accent}}>{String(layer.value)}</div>
            <div style={{position: 'absolute', top: '30%', height: '68%', width: '100%', padding: 24 * scale, boxSizing: 'border-box', color: tokens.ink, border: tokens.surfaceBorder, background: tokens.paper, borderRadius: 20 * scale, boxShadow: tokens.surfaceShadow, transformOrigin: 'center bottom', transform: `scaleY(${beatProgress(plan, id, ['enter', 'reveal'], frame, curves.back)})`}}><strong style={{fontSize: 64 * scale, lineHeight: 1.2}}>{layer.label}</strong><div style={{fontSize: 44 * scale, lineHeight: 1.3, marginTop: 12 * scale}}>{layer.text}</div></div>
          </div>;
        })}
      </div>
      <div style={{position: 'absolute', bottom: 0, fontSize: 22 * scale, color: appearance?.stageMuted ?? tokens.muted}}>{ui.timelineNote(scene.visual?.source ?? '')}</div>
    </div></ShotShell>;
  }
  const layer = scene.layers.find((layer) => layer.id === shot.slots.metric)!;
  const characters = [...String(layer.value)]; const count = characters.filter((c) => /\d/.test(c)).length;
  const beat = plan.actions.find((beat) => beat.target === layer.id && beat.action === 'count')!;
  const progress = Math.max(0, Math.min(1, (frame - beat.start) / beat.duration));
  let digitIndex = 0;
  const reveal = actionProgress(plan, layer.id, ['enter', 'reveal'], frame);
  const dots = shot.growthDots;
  return <ShotShell {...props}>
    {dots && <div style={{opacity: dots.fromChart ? 1 : reveal}}><GrowthDots {...dots} reveal={actionProgress(plan, layer.id, ['enter', 'reveal'], frame, 'smooth')} origin={dots.sourceBar && localBar(props, dots.sourceBar, width, height)} t={progress} ink={appearance?.stageInk ?? tokens.ink} accent={tokens.accent}/></div>}
    <div style={{height: '100%', width: dots ? '56%' : undefined, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: reveal, gap: 24 * scale}}>
    <div style={{fontSize: 64 * scale}}>{layer.label}</div>
    <div style={{display: 'flex', alignItems: 'center', fontSize: 190 * scale, fontFamily: tokens.font ? tokens.bodyFont : 'monospace', fontWeight: 800, lineHeight: 1, gap: 8 * scale}}>{characters.map((c, i) => {
      if (!/\d/.test(c)) return <span key={i}>{c}</span>;
      const index = digitIndex++;
      const position = (t: number) => dots?.sourceBar
        ? (10 + Number(c)) * glide(t / (.72 + .28 * index / Math.max(1, count - 1)))
        : odometerPosition(t, Number(c), index, count);
      const pos = position(progress);
      const prev = position(Math.max(0, progress - 1 / beat.duration));
      const speed = Math.min(1, Math.abs(pos - prev));
      return <div key={i} style={{height: 210 * scale, width: 126 * scale, position: 'relative', overflow: 'hidden', borderRadius: 18 * scale, background: tokens.ink, boxShadow: 'inset 0 2px 4px #ffffff18, 0 8px 20px #00000066'}}><div style={{transform: `translateY(${-pos * 210 * scale}px)`, filter: `blur(${speed * 2 * scale}px)`}}>{Array.from({length: 30}, (_, n) => <div key={n} style={{height: 210 * scale, display: 'grid', placeItems: 'center'}}>{n % 10}</div>)}</div>{speed > .02 ? <div aria-hidden style={{position: 'absolute', inset: 0, opacity: speed * .12, filter: `blur(${speed * 6 * scale}px)`, transform: `translateY(${speed * 24 * scale}px)`, display: 'grid', placeItems: 'center'}}>{Math.round(pos) % 10}</div> : null}</div>;
    })}<span style={{fontSize: 42 * scale, marginLeft: 24 * scale}}>{scene.visual?.unit}</span></div>
    <div style={{fontSize: 26 * scale, color: appearance?.stageMuted ?? tokens.muted}}>{layer.text}</div>
    <div style={{fontSize: 22 * scale, color: appearance?.stageMuted ?? tokens.muted}}>{ui.sourcePrefix}{scene.visual?.source}</div>
  </div></ShotShell>;
}
