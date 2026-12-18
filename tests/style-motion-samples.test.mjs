import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {describe, expect, it} from 'vitest';
import {planSample, stageSample, samples} from '../examples/style-motion/samples.mjs';
import {composeShowcase} from '../examples/style-motion/compose.mjs';
import {styleMediaSources} from '../scripts/lib/style-media.mjs';
import {loadStyleIndex} from '../scripts/lib/style-catalog.mjs';
import {recommendedFont} from '../src/fonts/catalog.ts';
import {DEMO_BRAND} from '../src/branding/config.ts';
import {StoryboardSchema} from '../src/schemas/storyboard.ts';
import {compileStoryboardShots} from '../src/shots/compile-shot.ts';

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const source = id => read(path.join('examples', samples[id], 'storyboard.json'));
const ids = Object.keys(samples);

describe('full style previews', () => {
  it('binds one current poster and video to every selectable style', () => {
    expect(ids.slice().sort()).toEqual(loadStyleIndex().styles.filter(s => s.status !== 'deprecated').map(s => s.id).sort());
    const {covers} = read('library/style-covers/manifest.json');
    for (const id of ids) {
      const {videoSource, posterSource} = styleMediaSources({id});
      const digest = createHash('sha256').update(fs.readFileSync(videoSource)).digest('hex');
      expect(covers.find(c => c.id === id)).toMatchObject({source:videoSource, sourceSha256:digest});
      expect(fs.statSync(posterSource).size).toBeGreaterThan(0);
    }
  });

  it('stages only the public brand and excludes private production files', () => {
    fs.mkdirSync('.tmp', {recursive:true});
    const folder = fs.mkdtempSync('.tmp/style-sample-');
    stageSample('signal', folder);
    expect(read(path.join(folder, 'config.json')).brand).toEqual(DEMO_BRAND);
    expect(fs.readdirSync(folder)).not.toContain('output');
  });

  it.each(ids)('compiles two separate cases for %s without changing the public input', id => {
    const original = source(id);
    const boards = [false, true].map(check => {
      const b = StoryboardSchema.parse(planSample(id, check).board);
      expect(b.style.id).toBe(id);
      expect(b.motionPolicy).toBeUndefined();
      expect(compileStoryboardShots(b).map(p => p.sceneId)).toEqual(b.scenes.map(s => s.id));
      return b;
    });
    expect(boards[0].font?.id).toBe(recommendedFont(id).id);
    expect(boards[0].project.durationFrames).toBe(original.project.durationFrames);
    expect(boards[0].scenes.map(s => s.narration)).toEqual(original.scenes.map(s => s.narration));
    expect(boards[0].scenes.map(s => s.shot.id)).toEqual(original.scenes.map(s => s.shot.id));
    expect(boards[1].scenes.map(s => s.narration)).not.toEqual(boards[0].scenes.map(s => s.narration));
    expect(source(id)).toEqual(original);
  });

  it('keeps the two 30s stories in sync and gives the charts and screenshots explicit targets', () => {
    const sample = id => composeShowcase(source(id)).board;
    const sameScript = b => b.scenes.map(s => [s.durationFrames, s.narration, s.captions]);
    expect(sameScript(sample('annotated-reasoning'))).toEqual(sameScript(sample('editorial-typography')));
    const charts = sample('retro-zine').scenes.find(s => s.id === 'compare').shot.charts;
    expect(charts.zero.unitRows).toBe(true);
    expect(charts.cut.measure).toBe('baseline');
    for (const id of ['style','font']) {
      expect(sample('studio-frame').scenes.find(s => s.id === id).shot.focus[0].pointer.spotlight).toBeDefined();
    }
    expect(() => stageSample('../unknown', '.tmp')).toThrow(/未知/);
  });
});
