import React from 'react';
import {semanticTextTiming} from './text-timing';
import {AbsoluteFill, Img, OffthreadVideo, useVideoConfig} from 'remotion';
import {PhoneCaption} from '../../audio/CaptionOverlay';
import type {StoryboardScene} from '../../schemas/storyboard';
import type {StyleTokens} from '../../styles/style-loader';

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const size = (s: string, width: number, max: number) => Math.min(max, Math.floor(width / Math.max(1, ...s.split('\n').map(line => [...line].length))));
const ink = '#ffffff';

// Positions refer to the 1080 × 1920 authoring canvas. Keep text clear of the
// right-hand controls and dedicate the band below the claim to spoken captions.
export function MobileScene({scene, tokens, frame, caption}: {
  scene: StoryboardScene; tokens: StyleTokens; frame: number; caption?: string;
}) {
  const {column, section, panel} = scene.mobile!;
  const {accent, background, muted} = tokens;
  const media = scene.visual?.kind === 'media';
  const sequence = scene.visual?.kind === 'sequence';
  const elapsed = frame / scene.durationFrames;
  const progress = (target: string, action: string) => {
    const beat = scene.beats.find(b => b.target === target && b.action === action);
    return beat ? ease((frame - beat.start) / beat.duration) : 1;
  };
  const image = scene.layers[0]!;
  const reveal = progress(image.id, 'enter');
  const focus = scene.beats.filter(b => b.action === 'focus' && b.start <= frame).sort((a,b) => b.start-a.start);
  const active = focus[0];
  const pivot = active ? progress(active.target, 'focus') : 0;
  const line = ease(frame / 18);
  const row = 834 / scene.layers.length;
  const titleIn = ease((frame+4)/20);
  const {fps} = useVideoConfig();
  const {claimStart, duration} = semanticTextTiming(scene, fps);
  const claimIn = ease((frame-claimStart)/duration);
  const title = scene.title;
  const zoom = 1.025 + .055 * (1-Math.cos(Math.PI * elapsed)) / 2;
  return <AbsoluteFill style={{background, color:tokens.ink, fontFamily:tokens.bodyFont}}>
    <div style={{position:'absolute',top:140,left:76,width:858,display:'flex',alignItems:'center',justifyContent:'space-between',fontWeight:800,fontSize:38}}>
      <div style={{display:'flex',alignItems:'center',gap:19}}>
        <span style={{display:'block',width:31,height:31,background:accent,transform:'rotate(45deg)'}}/>
        {column}
      </div>
      <span style={{color:accent,fontSize:34}}>{section}</span>
    </div>
    <div style={{position:'absolute',top:216,left:0,right:0,height:7,background:tokens.grid}}>
      <div style={{width:`${elapsed*100}%`,background:accent,height:'100%'}}/>
    </div>
    {media && <div data-layout-media data-layout-focused={panel === undefined ? undefined : true}
      style={{position:'absolute',top:238,left:0,width:1080,height:814,overflow:'hidden',background:accent}}>
      <div style={{position:'absolute',inset:0,clipPath:`inset(0 ${(1-reveal)*100}% 0 0)`}}>
        {image.assetDataUri && (image.type === 'video'
          ? <OffthreadVideo src={image.assetDataUri} startFrom={Math.round((image.trimStartSec ?? 0) * fps)} endAt={image.trimEndSec !== undefined ? Math.round(image.trimEndSec * fps) : undefined} playbackRate={image.playbackRate ?? 1} muted={image.muted !== false} style={{width:'100%',height:'100%',objectFit:image.fit ?? 'contain'}} />
          : <Img src={image.assetDataUri} style={panel === undefined
            ? {width:'100%',height:'100%',objectFit:'contain'}
            : {position:'absolute',width:2160,height:2160,left:-(panel%2)*1080,top:-Math.floor(panel/2)*1080-126,
              transformOrigin:`${(panel%2)*1080+540}px ${Math.floor(panel/2)*1080+540}px`,transform:`scale(${zoom})`}}/>)}
      </div>
    </div>}
    <div data-layout-title style={{position:'absolute',top:(media?1094:282)+36*(1-titleIn),left:74,width:865,
      fontWeight:900,whiteSpace:'pre',lineHeight:1.13,fontFamily:tokens.displayFont,opacity:titleIn,
      fontSize:size(title,855,media?118:112)}}>
      {title.split('\n').map((s,i)=><div key={i} style={{color:i?accent:tokens.ink}}>{s}</div>)}
    </div>
    {!media && scene.layers.map((layer,i)=>{
      const visible = progress(layer.id, 'enter');
      const hot = active?.target === layer.id ? pivot : focus[1]?.target === layer.id ? 1-pivot : 0;
      const label = layer.label ?? '';
      const text = layer.text ?? '';
      const link = scene.connections.find(c => c.to === layer.id);
      const time = /^\d\d?:\d\d$/u.test(label);
      return <div data-layout-node key={layer.id} style={{position:'absolute',top:546+row*i,left:74,width:858,height:row-6,opacity:visible}}>
        <div style={{width:`${100*visible}%`,height:4,background:tokens.grid}}/>
        {link && <div style={{position:'absolute',left:49,width:6,top:50-row/2,height:(row-96)*progress(link.id,'draw'),background:accent}}/>}
        <div style={{position:'absolute',left:0,top:row/2-53,width:104,height:104,borderRadius:sequence?'50%':0,display:'grid',placeItems:'center',
          background:accent,color:ink,fontWeight:900,fontSize:47,transform:`scale(${.83+.17*hot})`}}>{String(i+1).padStart(2,'0')}</div>
        <div style={{position:'absolute',top:0,left:148+(1-visible)*64,height:'100%',display:'flex',justifyContent:'center',flexDirection:'column',gap:12}}>
          <div style={{fontWeight:900,lineHeight:1.19,color:hot>.45?accent:tokens.ink,fontSize:size(label,690,time?126:89)}}>{label}</div>
          {text && <div style={{color:muted,fontSize:size(text,690,56),fontWeight:600,lineHeight:1.28}}>{text}</div>}
        </div>
        <div style={{position:'absolute',top:0,height:9,width:`${hot*100}%`,background:accent}}/>
      </div>;
    })}
    {scene.primaryClaim && <div data-layout-claim style={{position:'absolute',top:1418,left:76,fontSize:size(scene.primaryClaim,850,48),fontWeight:700,color:accent,opacity:claimIn}}>
      {scene.primaryClaim}
    </div>}
    <div style={{position:'absolute',top:1525,left:75,width:855*line,height:3,background:tokens.grid}}/>
    {caption && <PhoneCaption text={caption} tokens={tokens}/>}
  </AbsoluteFill>;
}
