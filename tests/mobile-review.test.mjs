import fs from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {it, expect, vi} from 'vitest';
import {StoryboardSchema} from '../src/schemas/storyboard.ts';
import {getDefaultStyleTokens} from '../src/styles/style-loader.ts';
import {mobileFocusBeats} from '../scripts/mobile-focus.mjs';
import {phoneReview} from '../scripts/mobile-review.mjs';
import {balancedSum} from '../scripts/extract-review-frames.mjs';

vi.mock('remotion', async importOriginal => {
  const actual = await importOriginal();
  return {
    ...actual,
    AbsoluteFill: ({children, ...props}) => React.createElement('div', props, children),
    Img: props => React.createElement('img', props),
    useVideoConfig: () => ({fps: 30, width: 1080, height: 1920, durationInFrames: 180})
  };
});
const {MobileScene} = await import('../src/templates/semantic/MobileScene.tsx');

function sample() {
  const board = JSON.parse(fs.readFileSync('examples/shot-recipes/semantic-default/portrait.json','utf8'));
  board.style.id = 'archive-grid';
  board.layoutPolicy = 'content-first-v1';
  const scene = board.scenes[0];
  scene.mobile = {column:'社区手册',section:'01 办理'};
  scene.captions = [{id:'a',text:'先观察',start:0,end:70},{id:'b',text:'再尝试',start:70,end:150}];
  return board;
}

it('keeps existing boards opt-in and rejects landscape and unsupported use', () => {
  const board = sample();
  expect(StoryboardSchema.parse(board).scenes[1].mobile).toBeUndefined();
  for (const change of [
    b=>{b.project.width = 1920;},
    b=>{b.style.id = 'signal';},
    b=>{b.scenes[0].mobile.panel = 1;},
    b=>{b.scenes[0].mobile.section = ' ';},
    b=>{b.scenes[0].title = '一\n二\n三';},
    b=>{b.scenes[1].mobile = b.scenes[0].mobile;}
  ]) {
    const copy = structuredClone(board);
    change(copy);
    expect(StoryboardSchema.safeParse(copy).success).toBe(false);
  }
});

it('matches actual caption frames and follows retiming without modifying the original beat list', () => {
  const board = sample(), scene = board.scenes[0];
  const map = [{target:'claim',cueId:'a'},{target:'source',cueId:'b',offset:.5}];
  const before = structuredClone(scene);
  const beats = mobileFocusBeats(scene,map,30);
  expect(beats[1].start).toBe(110);
  expect(scene).toEqual(before);
  scene.captions[1].start = 90;
  expect(mobileFocusBeats(scene,map,30)[1].start).toBe(120);
  scene.beats = [...scene.beats.filter(b => b.action !== 'focus'), ...beats];
  const review = phoneReview(board);
  expect(review.samples).toContainEqual(expect.objectContaining({frame:115,focus:'尝试',plannedCaption:'再尝试'}));
});

it('rejects missing or ambiguous cues, bad offsets and insufficient reading time', () => {
  const scene = sample().scenes[0];
  const focus = {target:'claim',cueId:'a'};
  for (const spec of [{target:'none'}, {cueId:'missing'}, {offset:1}, {offset:.99}]) {
    expect(() => mobileFocusBeats(scene,[{...focus,...spec}],30)).toThrow();
  }
  scene.captions.push(scene.captions[0]);
  expect(() => mobileFocusBeats(scene,[focus],30)).toThrow();
});

it('reports long captions and checks portrait aspect before sampling', () => {
  const board = sample();
  board.scenes[0].captions[0].text = '字'.repeat(21);
  expect(phoneReview(board).notes.join(' ')).toContain('请拆句');
  board.project.width = 1920;
  expect(() => phoneReview(board)).toThrow('9:16');
});

it('renders MobileScene without primaryClaim and builds balanced select expressions', () => {
  const board = sample();
  delete board.scenes[0].primaryClaim;
  const parsed = StoryboardSchema.parse(board);
  const html = renderToStaticMarkup(React.createElement(MobileScene, {
    scene: parsed.scenes[0],
    tokens: getDefaultStyleTokens(1080, 1920),
    frame: 30,
    caption: ''
  }));
  expect(html).not.toContain('data-layout-claim');
  expect(balancedSum(['a', 'b', 'c', 'd'])).toBe('((a+b)+(c+d))');
});
