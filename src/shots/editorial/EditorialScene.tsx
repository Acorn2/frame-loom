import React from 'react';
import {mixColor} from '../appearance';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {ShotShell, type ShotRenderProps} from '../ShotShell';
import type {ShotPlan} from '../compile-shot';
import {isEditorialShot} from './schema';
import {editorialChartLayout, editorialDomain, editorialNumber, editorialTick, unitCells} from './layout';
import {beatPhase, entranceStyle, moveBox, glide} from '../choreography';
import {directionProgress} from '../directions/layout';

const weights = {regular: 400, medium: 550, bold: 700};
export function EditorialScene(props: ShotRenderProps & {plan: ShotPlan}) {
  const {scene, tokens} = props, shot = scene.shot, frame = useCurrentFrame(), {width} = useVideoConfig();
  if (!shot || !isEditorialShot(shot)) throw new Error('EditorialScene requires the exact editorial recipe');
  return <ShotShell {...props} ownTitle fullCanvas><div style={{position: 'absolute', width: 1920, height: 1080, transform: `scale(${width / 1920})`, transformOrigin: 'top left', fontFamily: tokens.bodyFont}}>
    <svg aria-hidden width={1920} height={1080} style={{position: 'absolute', inset: 0}}>{shot.rules.map((r, i) => <path key={i} d={`M${r.x} ${r.y}${r.vertical ? 'v' : 'h'}${r.length}`} stroke={tokens[r.color]} strokeWidth={r.width}/>)}</svg>
    {shot.slots.items.map(id => {
      const layer = scene.layers.find(l => l.id === id)!, target = shot.elements[id]!;
      const phase = beatPhase(scene, id, frame);
      const e = moveBox(target, target.carry, phase);
      const reveal = e.carry ? 1 : directionProgress(scene, id, 'reveal', frame);
      const underline = directionProgress(scene, id, 'highlight', frame);
      const entrance: React.CSSProperties = entranceStyle(e.entrance, phase);
      if (e.flyFrom && phase < 1) {
        const [chartId, source] = Object.entries(shot.charts).find(([, c]) => c.metrics.includes(e.flyFrom!))!;
        const box = shot.elements[chartId]!, plot = editorialChartLayout(box, source.metrics.length);
        const value = Number(scene.layers.find(l => l.id === e.flyFrom)!.value);
        const x = box.x + plot.x + plot.cell * (source.metrics.indexOf(e.flyFrom) + .5);
        const y = box.y + plot.baseline - plot.height * (value - source.domain.min) / (source.domain.max - source.domain.min) - box.valueSize * .7;
        const t = glide(phase), dx = (x - e.x - e.width / 2) * (1 - t);
        const dy = (y - e.y - e.fontSize * .7) * (1 - t) - Math.sin(Math.PI * t) * 64;
        entrance.transformOrigin = '50% ' + e.fontSize * .7 + 'px';
        entrance.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + (t + (1 - t) * box.valueSize / e.fontSize) + ')';
        entrance.zIndex = 2;
      }
      const style: React.CSSProperties = {margin: 0, whiteSpace: 'pre', fontFamily: tokens.bodyFont, fontSize: e.fontSize, fontWeight: weights[e.weight], lineHeight: 1.4, color: tokens[e.color], textAlign: e.align};
      const chart = shot.charts[id];
      const at = e.underline ? layer.label!.indexOf(e.underline) : -1;
      return <div key={id} data-layout-node={id} style={{position: 'absolute', left: e.x, top: e.y, width: e.width, height: e.height, opacity: reveal, ...entrance}}>
        <div data-layout-text-group style={style}>{at < 0 ? layer.label : <>{layer.label!.slice(0, at)}<span style={{position: 'relative', display: 'inline-block'}}>{e.underline}<span aria-hidden style={{position: 'absolute', bottom: 0, left: 0, width: '100%', height: 3, background: tokens.accent, transform: `scaleX(${underline})`, transformOrigin: 'left'}}/></span>{layer.label!.slice(at + e.underline!.length)}</>}</div>
        {chart ? (() => {
          const plot = editorialChartLayout(e, chart.metrics.length), domain = editorialDomain(scene, shot, id, frame), unit = scene.layers.find(l => l.id === chart.metrics[0])!.text ?? '';
          return <>
            <svg width={e.width} height={e.height} style={{position: 'absolute', inset: 0, overflow: 'visible', fontFamily: tokens.bodyFont}}>
              {(e.grid ? [domain.min, (domain.min + domain.max) / 2, domain.max] : [domain.min]).map((tick, i) => {const y = plot.baseline - (tick - domain.min) / (domain.max - domain.min) * plot.height;
                return <g key={i}><path d={`M${plot.x} ${y}h${plot.width}`} stroke={i === 0 ? tokens.ink : tokens.grid} strokeWidth={i === 0 ? 2 : 1}/><text data-layout-text-group x={plot.x - 18} y={y + e.bodySize * .35} textAnchor="end" fontSize={e.bodySize} fill={i === 0 ? tokens.accent : tokens.muted}>{editorialTick(tick)}</text></g>;
              })}
              {chart.metrics.map((metricId, i) => {
                const metric = scene.layers.find(l => l.id === metricId)!, p = e.carry ? 1 : directionProgress(scene, metricId, 'reveal', frame), center = plot.x + plot.cell * (i + .5), h = (Number(metric.value) - domain.min) / (domain.max - domain.min) * plot.height * p;
                const beat = scene.beats.find(b => b.target === metricId && b.action === 'reveal')!, complete = e.carry || frame >= beat.start + beat.duration;
                const color = metricId === chart.accent ? tokens.accent : tokens.ink;
                const split = chart.unitRows && scene.beats.find(b => b.target === id && b.action === 'highlight');
                const phase = split ? (frame - split.start) / split.duration : 0;
                const [base, total] = chart.metrics.map(key => Number(scene.layers.find(l => l.id === key)!.value));
                const columns = Math.ceil(Math.sqrt(total ?? 1));
                const baseColor = (index: number) => {
                  const rowStart = Math.floor(index / columns) * columns;
                  const progress = shot.motionDetail ? phase * 1.75 - .68 * rowStart / total! : phase * 1.65;
                  return mixColor(color, tokens.ink, glide(progress));
                };
                return <g key={metricId}>
                  {phase > 0 ? <g transform={`translate(${center - plot.barWidth / 2} ${plot.baseline})`}>
                    {unitCells(Number(metric.value), total!, plot.barWidth, h, phase, Boolean(shot.motionDetail)).map((cell, j) =>
                      <rect key={j} {...cell} fill={j < base! && i === 1 ? baseColor(j) : color}/>)}
                  </g> : <rect x={center - plot.barWidth / 2} y={plot.baseline - h} width={plot.barWidth} height={h} fill={color}/>}
                  {complete && <text data-layout-text-group x={center} y={plot.baseline - h - 18} textAnchor="middle" fontSize={e.valueSize} fontWeight={700} fill={color} stroke={tokens.background} strokeWidth={6} paintOrder="stroke">{editorialNumber(Number(metric.value))}{unit}</text>}
                  <text data-layout-text-group x={center} y={plot.baseline + e.bodySize * 1.65} textAnchor="middle" fontSize={e.bodySize} fill={tokens.ink}>{metric.label}</text>
                </g>;
              })}
              {chart.measure && underline > 0 && (() => {
                const y = chart.metrics.map(key => plot.baseline - plot.height * (Number(scene.layers.find(l => l.id === key)!.value) - domain.min) / (domain.max - domain.min));
                const center = plot.x + plot.cell, half = plot.barWidth / 2;
                const low = Math.max(...y), high = Math.min(...y);
                const measure = scene.beats.find(b => b.target === id && b.action === 'highlight')!;
                const progress = (frame - measure.start) / measure.duration;
                const amount = shot.motionDetail ? glide((progress - .28) / .72) : underline;
                const d = chart.measure === 'difference'
                  ? `M${center - 12} ${low}h24m-12 0V${high}m-12 0h24`
                  : `M${plot.x - 8} ${plot.baseline}H${plot.x + plot.width}`;
                return <g stroke={tokens.accent} strokeWidth={4} fill="none" strokeLinecap="round">
                  <path d={d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - amount}/>
                  {chart.measure === 'baseline'
                    ? <ellipse cx={plot.x - 40} cy={plot.baseline} rx={38} ry={24} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - underline}/>
                    : y.map((v, i) => <path key={i} d={`M${center + (i ? 1 : -1) * (plot.cell / 2 - half)} ${v}H${center}`} strokeDasharray="5 8" strokeWidth={2} opacity={shot.motionDetail ? glide(progress / .35) : underline}/>)}
                </g>;
              })()}
            </svg>
            {layer.text && <div data-layout-text-group style={{...style, position: 'absolute', top: e.height - e.bodySize * 1.4, fontSize: e.bodySize, color: tokens.muted}}>{layer.text}</div>}
          </>;
        })() : layer.text && <div data-layout-text-group style={{...style, marginTop: 12, fontSize: e.bodySize, fontWeight: 400, color: tokens.muted}}>{layer.text}</div>}
      </div>;
    })}
  </div></ShotShell>;
}
