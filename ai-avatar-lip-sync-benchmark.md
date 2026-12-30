---
layout: default
title: "AI Avatar Lip-Sync Benchmark: Timing vs. Viewer Preference"
description: "Compare human ratings and vote shares from the ReSyncED study, then use a repeatable test script and scoring guide for your own avatar shortlist."
lang: en
category: "Research notes"
date: 2026-12-30
---

# AI Avatar Lip-Sync Benchmark: Timing vs. Viewer Preference

*Research notes · December 30, 2026*

In a published comparison of dubbed videos, one model earned **4.13 out of 5 for synchronization**. Another earned **4.08**. Yet the second model attracted **60.2% of preference votes**, compared with **34.3%** for the first. If you’re choosing an AI presenter, it matters which question you ask your reviewers.

This article reanalyzes results from the ReSyncED evaluation in the [Wav2Lip paper by Prajwal and colleagues, Table 2, page 7](https://arxiv.org/pdf/2008.10010#page=7). The second half gives you an original test script and scoring procedure. The published experiment evaluated research models. It provides no performance ranking for today’s commercial avatar services.

## What the researchers measured

The researchers asked people to rate synchronization, visual quality and the overall viewing experience on five-point scales. They also asked viewers to pick the version they preferred. Those are separate measurements. A viewer can spot a small timing error and still prefer that clip over one with an unstable jawline.

Two variants are especially revealing. Wav2Lip focused on matching the sound. Wav2Lip + GAN included an additional visual quality objective. In the dubbed category, the second variant earned **4.12 for visual quality**, versus **3.87** for the first.

[![Viewer preference for Wav2Lip versus Wav2Lip plus GAN. Dubbed 34.3% vs 60.2%, random 29.1% vs 64.5%, translated 41.2% vs 51.2%](assets/charts/ai-avatar-lip-sync-benchmark.svg)](assets/charts/ai-avatar-lip-sync-benchmark.svg#full "Open the full-size chart")

[View full-size chart](assets/charts/ai-avatar-lip-sync-benchmark.svg#full)

*Share of all preference votes in each condition, calculated by the original researchers. The other competing versions are omitted from this chart. Source — [Prajwal et al., Table 2](https://arxiv.org/pdf/2008.10010#page=7).*

## The pattern across three kinds of speech

Each difference below is the GAN variant’s result minus the base model’s result in the same category. A positive number favors the GAN variant on that measure. The last column uses percentage points because it compares vote shares.

| Speech condition | Change in sync score, out of 5 | Change in visual quality, out of 5 | Change in preference share |
| --- | ---: | ---: | ---: |
| Dubbed speech | −0.05 | +0.25 | +25.9 points |
| Unrelated audio paired with video | −0.06 | +0.37 | +35.4 points |
| Translated text-to-speech | −0.13 | +0.26 | +10.0 points |

Source and calculation — [ReSyncED results in Table 2](https://arxiv.org/pdf/2008.10010#page=7). For dubbed speech, 60.2 minus 34.3 gives 25.9 percentage points. The two vote shares needn’t sum to 100% because the study offered other choices.

In all three categories, the GAN variant scored slightly lower on human-rated synchronization and higher on visual quality and preference. The largest preference gain came from the unrelated-audio condition. That’s a useful warning against treating a timing score as a complete buying recommendation.

The comparison alone cannot tell us why an individual voted a certain way. It also doesn’t establish whether the small score differences are statistically significant. Think of the pattern as a reason to collect more than one kind of rating.

## A repeatable test for your own shortlist

Pick a single task. For replacement dubbing, use the same authorized source video and recording in every tool. For portrait animation, use the same permitted photo and audio instead. Keep those two tests separate. If a service accepts only typed text, label that run as an end-to-end voice and video comparison.

### Record this passage once

> Please put the blue map beside the black mug. Maybe move it back a bit.
>
> Five visitors have arrived. Four more are waiting by the front door.
>
> We open at nine. By noon, everyone will know where to meet.

Read at a natural pace. Leave about one second of silence between paragraphs. Use the same clean recording for every run. The first line gives you repeated lip closures on *p*, *b* and *m*. The second makes lower-lip movements easier to inspect on *f* and *v*. The gaps reveal whether the mouth keeps moving after the speaker stops.

[Microsoft’s viseme reference](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-speech-synthesis-viseme) illustrates how groups of speech sounds map to visible mouth positions. For a plain-English explanation, see [how speech becomes facial movement](how-ai-avatar-video-generators-work.md).

### Keep the comparison fair

1. Match face size, crop and export settings as closely as the tools allow. Record unavoidable differences, including watermarks.
2. Generate two takes per tool if your allowance permits. Save both. A single attempt can’t show consistency.
3. Give the files neutral names. Change playback order between reviewers. Record any visible branding that could reveal the tool.
4. Watch all clips once at normal speed with sound. Record a preference before replaying anything.
5. Watch again to diagnose problems. For each issue, write down the word and timestamp. Check the original file if the problem only appears in a shared player.

### Score each clip independently

| Measure | 1 | 3 | 5 |
| --- | --- | --- | --- |
| Speech timing | Repeated mismatch | One distracting mismatch | No distracting mismatch at normal speed |
| Facial stability | Persistent distortion | One noticeable flicker | Stable lips, teeth and chin |
| Pauses | Repeated speech-like motion in silence | One stray movement | Natural rest between phrases |

Allow 2 and 4 for intermediate judgments. For the preference vote in step 4, ask one question after everyone has seen all clips once. **Which version would you send to a customer?** Allow “none” and ask for one reason.

For example, a reviewer might record “Clip B, 0:04, lips still moving after ‘mug’.” A second reviewer can then check the exact moment without guessing what “looks odd” means. This example illustrates the recording format.

Keep a record of the test date, model, input type, number of takes and number of reviewers. Report the median for each score and the raw preference votes. If two of three colleagues favor one clip, say exactly that. Three opinions are useful for a production decision, but too few to claim a universal winner.

When two clips are close, compare the [cost of a full retake](ai-avatar-video-pricing.md). A minor flaw that takes seconds to correct can matter less than an occasional failure that forces the whole project to be rebuilt.
