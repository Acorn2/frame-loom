# Review Checklist

[Documentation index (Chinese)](README.md) · [Usage guide (Chinese)](usage-guide.md)

Use this checklist after the storyboard is reviewed and again after rendering. A pass in one section does not imply a pass in another.

## Storyboard review

The Agent completes [narration writing and review](narration-writing.md) before handoff or production. Include the narration checks below in the existing script/storyboard review: `fast` self-review continues automatically, and `review` uses the same creator approval. These checks add no confirmation step or automatic TTS audition.

- [ ] For a new project, `project-input.json` records the creator's selected `document` or `document-images` mode; the storyboard follows it.
- [ ] Compare the opening with the actual answer, confirm evidence and limits, and check what each scene adds. Look at the first visible labels for premature reveals. Use [content review](content-planning.md) for 2.4 plans.
- [ ] `route-card.md` compares document-supported narrative and visual routes; the selected route has original text support.
- [ ] `content-gaps.md` names any unsupported claim or unclear relationship by claim and shot, with a narrower wording or visual revision.
- [ ] Each key claim in `shot-map.md` points to a source excerpt and an existing storyboard scene ID.
- [ ] The mapped scene visibly supports its claim, and replacing one scene does not silently change the others.
- [ ] Claims match the source; uncertainty is visible.
- [ ] Editable Chinese narration went through the [editor handoff](narration-writing.md#调用中文母语编辑器) before script handoff or voice generation. If the editor could not be loaded, the applicable local review was completed. The deterministic and semantic review results reflect the checks actually performed.
- [ ] Narration preserves necessary conditions, exceptions, numeric scope, attribution and the creator's position; simplified wording does not strengthen claims or invent facts and experiences.
- [ ] Narration uses concise, natural everyday speech for the intended audience, explains necessary unfamiliar terms and keeps references clear; explicit verbatim requirements and fixed series endings are preserved.
- [ ] Where the picture already shows the action or evidence, the voice helps the viewer understand why it matters, how it works or what follows. Repeated labels or numbers help the listener identify the subject or grasp the conclusion.
- [ ] The narration was read continuously in scene order without headings, then checked against each scene's source and visual intent; no repeated introductions, unexplained causal jumps or mid-sentence scene cuts remain. Text review is not reported as audio listening.
- [ ] Every scene has one clear job.
- [ ] Each current 2.4 or legacy 2.3 scene has one conclusion and a `visual.kind` that visibly explains the actual difference, order, relationship, change, sourced number or media content; the shot does more than attach an icon to text.
- [ ] `visual.representation` distinguishes diagrams from source media; each metric has a traceable `visual.source`.
- [ ] Key scenes name one `primaryClaim` and a visible `attentionTarget`.
- [ ] Every important meaning maps to a visible layer, relationship, beat or caption.
- [ ] Reading order is clear without narration.
- [ ] Beat and caption timing stays inside each scene.
- [ ] The last important beat leaves a visible hold before the transition.
- [ ] Every scene boundary has an intentional hard cut or a timed handoff; a repeated hard-cut pattern is checked at normal speed rather than assumed acceptable.
- [ ] No scene has two competing `current` nodes; completed steps remain traceable.
- [ ] Only renderer-supported templates and actions are used.
- [ ] `storyboard.draft.json` remains separate from reviewed `storyboard.json`.
- [ ] `script.md` contains the exact `scene.narration` for every scene ID before a script or visual handoff.
- [ ] Planned facecam and subtitle overlays are recorded in `visual-handoff.json` before `review` approval.
- [ ] In `review` mode, the creator's storyboard review is recorded with `approve:storyboard`; later script, timing or overlay changes require renewed approval.
- [ ] For a revision, intended changes are adopted into the production `storyboard.json`, with matching script/mapping/audio inputs; the previous version is preserved under the [revision workflow](production-pipeline.md#revising-an-existing-production), and old approval/QA is not presented as evidence for the new version.

## Image source review

For text and graphics motion styles in `document` mode, `asset-manifest.json` may be empty and scene-media images are not used. Document-only AI illustration production instead requires actual generated subjects and provenance under [illustrated production](illustrated-production.md). Palette-only references do not need to appear on screen. Apply the following provenance checks to all used assets. The visible supplied-image requirement applies to `document-images`; the generated-subject check applies to document-only AI illustration production.

- [ ] At least one supplied image/screenshot is visible in a compatible current 2.4 shot or legacy 2.3/2.2 media scene.
- [ ] Every used screenshot or image resolves to a nonempty local file and is registered with the matching type in `asset-manifest.json`.
- [ ] `visual-sources.md` connects each used visual to the creator's path or exact URL, claim and shot. For URLs, it records the final URL, capture time, viewport and visible state.
- [ ] `asset-manifest.json` records source, actual license/permission state and intended use; unverified publication rights remain marked unverified.
- [ ] Real product states are not replaced with invented UI.
- [ ] No private data, credentials or unlicensed bundled assets are present.
- [ ] Generated subjects have an inspected PNG and valid plan, guide, prompt, reference, and image fingerprints; prompts alone are not generated assets.

## Automated QA

```bash
npm run validate:storyboard -- <storyboard.json>
npm run validate:assets -- <storyboard.json>
npm run check:safe-area -- <storyboard.json>
npm run qa:storyboard -- <storyboard.json> <preview.mp4> [output-dir]
```

- [ ] Validator returns no errors.
- [ ] Safe-area checker returns no errors for the target orientation.
- [ ] Text-layout check reports no estimated card or caption overflow; inspect titles and line breaks in rendered frames.
- [ ] Resolution, fps and duration match the storyboard.
- [ ] Silent preview or visual master contains exactly one H.264 video stream and no audio stream.
- [ ] A video of at least 20 seconds produces at least six review frames.
- [ ] For current 2.4 and legacy 2.3 videos, inspect every contact-sheet page in `review-frames.json.pages` and each scene's completed-state/pre-cut frames; 2.4 also requires parsed shot-event coverage. Contact-sheet pages contain at most 48 frames each.
- [ ] Read image paths from the manifest; multiple labels may share one full-resolution JPEG. Inspect the original video or separately extracted PNG for pixel detail. Check reported storage and use a [compact revision archive](artifact-storage.md) before replacement; do not copy all historical review frames.
- [ ] `qa-report.json` records automated checks and leaves manual review pending.

## Audio QA when enabled

- [ ] `audio-config.json` records source and license for every enabled track.
- [ ] `inspect:audio` reports no voiceover, SFX or subtitle overflow.
- [ ] Narration pronunciation, pauses, emphasis and pacing were checked by listening to the full video at normal speed, including names, numbers, abbreviations and adjacent-scene speech continuity.
- [ ] Music and SFX do not mask narration.
- [ ] If the ending contains a long silent card, decide whether a spoken close, licensed music tail or shorter hold makes the finish clearer; review any `audioTail` warning.
- [ ] If music is enabled, listen through its intro, ducking release and final fade on headphones and phone speakers.
- [ ] Subtitle timing, line length and safe-area readability were reviewed.

## Visual QA

- [ ] Every key claim has a visible explanation; steps, comparisons and quantities are not carried only by narration and bottom captions.
- [ ] Repeated layouts and long title holds have a content or creator-constraint reason in `shot-map.md`; content-quality warnings were examined before rendering and after audio retiming.
- [ ] Meaningful cues follow the explanation; decorative motion was not added to hide a warning, and no library-category quota forced unsupported facts.
- [ ] Contact sheet includes opening, content, transitions and ending.
- [ ] Review each scene's entrance midpoint, completed state and frame before the cut; check that relationships are visible after all elements enter.
- [ ] Overlap handoffs fade the old information out, then fade and move the new information in; no frame shows competing titles. For narrated scenes, check speech begins when the new shot is visible.
- [ ] An illustrative object is labelled as a diagram; real product evidence is identified separately.
- [ ] The final claim remains stable for the declared `outro.holdFrames` before fade.
- [ ] Titles, captions and content stay readable on the target canvas.
- [ ] Captions use transparent backgrounds in every Style Pack; no colored or translucent subtitle panel covers the picture.
- [ ] Caption text uses the effective palette's distinct `captionInk` color and remains readable against the canvas.
- [ ] Bottom narration captions appear as short, single-line phrases; they change during speech, and the shot changes promptly when narration ends.
- [ ] Every bottom narration cue omits pause punctuation at its start and end; punctuation inside one cue remains only where it helps separate clauses, and final question or exclamation marks carry tone.
- [ ] No text, card or screenshot crosses the visual safe area.
- [ ] Style differences affect surface, type, layout character and emphasis—not only color.
- [ ] No scene becomes static for longer than its content requires.
- [ ] Transitions do not hide the final meaning of the outgoing scene.
- [ ] Full video was watched at normal speed.

For a `visual-master` handoff, also check the entire video with the actual
facecam and subtitle overlay rectangles in mind:

- [ ] No narration subtitle or `SILENT PREVIEW` marker is burned in; intentional titles and graphic labels remain.
- [ ] Titles, numbers, screenshots and other key content remain outside the reserved right column and bottom band for every scene.
- [ ] The output version, `narration-script.md`, `shot-timing.json` and picture-lock policy are included in the handoff package.
- [ ] The creator records full visual review with `approve:visual-handoff` before calling the picture delivery ready.

## Project palette, when enabled

- [ ] The subject product and reference roles are supported by supplied sources; citation/competitor colors did not silently replace the video palette.
- [ ] Reference pixels and URLs are recorded; source images are unchanged and local. New asset palettes use 1.1 with direct background, ink and accent samples plus evidence for all remaining roles.
- [ ] Source background temperature/hue, title/body ink and surfaces appear in generated visuals; a button accent alone is insufficient. Any departure has a recorded reason.
- [ ] QA palette adjustments have been checked against actual representative frames, not just accepted for contrast. Automated role verification does not prove visual similarity.
- [ ] Adopted palette uses current supported shots; light/dark stages, cards, accent foreground and both subtitle routes are readable.
- [ ] Actual project preview uses adopted colors; default library samples are not presented as this project preview.
- [ ] Palette/source changes invalidate prior production and approval.

## Layout review

For 2.4 shots, also verify the fixed primary flow or strict selected pool, exact recipe versions, production lock, event-frame coverage, and current render receipt. Brand name and enabled logo bytes must match the reviewed configuration.

遵循[内容优先布局检查](content-layout.md)。检查 QA 的 `renderedLayout` 和必选帧覆盖，复核主体过小、裁切素材、连续重复与动作中段警告。截图内部文字、关键对象是否清楚须查看实际画面；完成态无生成文字碰撞不等于宣传效果合格。检查每种布局和实际相邻交接后，再完整播放。

## Delivery statement

Report exactly what was checked and what remains provisional. Call the default
output a **silent visual preview**. A clean silent picture master can become
`visual-handoff-ready` after full visual review and can finish FrameLoom's
picture handoff to an external editor. For an in-project narrated video,
record the creator's full playback review and run `approve:delivery`; check
`deliveryStatus=release-ready` and `qa-report.json` `releaseReady=true`.
