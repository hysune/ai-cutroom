---
layout: default
title: "How AI Avatar Video Generators Turn Speech into a Moving Face"
description: "Trace a sentence from speech to visible mouth shapes and finished video. Diagnose pronunciation, subtitle errors and lip movements separately."
lang: en
category: "Explainer"
date: 2026-12-30
---

# How AI Avatar Video Generators Turn Speech into a Moving Face

*Explainer · December 30, 2026*

Say **“Maybe Ben packed both maps”** while watching your reflection. At the beginning of *maybe*, *Ben* and *packed*, your lips meet. You hear three different consonants. From across the room, the three gestures look remarkably similar.

That small experiment explains one of the main problems an AI avatar generator has to solve. It needs to turn a stream of sound into a believable sequence of visible movements. A script tells it which words to say. The recording tells it when those movements need to happen.

This explanation draws on Microsoft’s speech documentation and the published Wav2Lip research linked below. They illustrate two approaches to animation. A particular commercial product may use a different method.

## Three routes to a talking face

| What you supply | What the system has to produce | What can go wrong |
| --- | --- | --- |
| Text and a virtual presenter | A voice performance and matching movement | A name is spoken incorrectly |
| A still portrait and audio | Motion for a face captured in one pose | The mouth moves while the rest of the face looks frozen |
| Existing footage and replacement speech | New speech movements that fit the original shot | A head turn or visible hand complicates the edit |

The terms *talking photo*, *text-to-speech avatar* and *lip sync* often appear in the same editor. They describe different starting conditions. A still picture contains no record of how the person moves. A video already contains motion that the new performance needs to respect.

[![Text becomes timed speech or a recording supplies it. Motion is then generated, rendered and combined with captions.](assets/charts/how-ai-avatar-video-generators-work.svg)](assets/charts/how-ai-avatar-video-generators-work.svg#full "Open the full-size chart")

[View full-size chart](assets/charts/how-ai-avatar-video-generators-work.svg#full)

*Two entry points for one spoken line. A recorded voice supplies timing directly. Captions can still be corrected independently in an editor with a separate text track.*

## Stage 1 — turn words into sound

Imagine a presenter reading “Gate B12 opens at 8:05.” Does B12 mean “bee twelve” or “bee one two”? A voice system has to pick a reading. The writer can remove that ambiguity by spelling out the intended words in the spoken script.

A text-to-speech system produces the audio, including the length of each pause and vowel. In a workflow that accepts an existing recording, the speaker has already made those decisions. [Microsoft’s overview of speech avatars](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/text-to-speech-avatar/what-is-text-to-speech-avatar) describes how speech and visual synthesis work together in one implementation.

Listen once with the screen turned away. If the gate number already sounds wrong, changing the face won’t fix it.

## Stage 2 — find the visible gestures

A **phoneme** is a speech sound that can distinguish words in a language. A **viseme** represents what a speech sound looks like on a face. Several phonemes can share a visible gesture. In [Microsoft’s example mapping](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-speech-synthesis-viseme), the sounds represented by *p*, *b* and *m* all map to viseme 21.

An animation system can use a timeline of these gestures to drive a face. For a three-dimensional model, a set of numerical weights can control how much the jaw opens or the lips round. Animators call these controls *blend shapes*.

Try saying “see” and then “soon.” Both words start with the same consonant, but your lips may already be preparing for the vowel while you make the first sound. This overlap, called [coarticulation](https://isle.hanover.edu/Ch12Speech/Ch12Coarticulation.html), helps explain why simply swapping one mouth picture for another can look mechanical.

## Stage 3 — make the movement fit the face

Some systems generate pixels directly. The researchers behind [Wav2Lip](https://arxiv.org/pdf/2008.10010) trained a model to create mouth movements from speech and visual input. A separate, pretrained network judged how well the generated face matched the sound during training.

That research illustrates one approach. A commercial editor may use a different architecture. Seeing a convincing result tells you very little about which model or training method produced it.

Watch what happens between words. A convincing mouth closure can sit beside a flickering jawline. A beautifully rendered face can drift ahead of the audio. These are different defects, so a useful review records them separately.

## Stage 4 — assemble the finished video

The editor combines the presenter, audio, backgrounds, captions and cuts. A production error at this stage can undo an otherwise good generation. For example, trimming a few frames from the picture while leaving the audio in place can make every subsequent word look late or early.

At 30 frames per second, three frames span 100 milliseconds. That conversion is useful for describing a fault to an editor. It doesn’t establish a universal threshold for what viewers can perceive.

## Diagnose the problem before spending another credit

| Symptom | First check | Smallest useful change |
| --- | --- | --- |
| “B12” sounds wrong with eyes closed | Spoken script | Spell out the number |
| Speech is right but the subtitle says “be twelve” | Caption track | Correct the displayed text |
| The mouth looks early throughout the clip | Original render versus edited export | Inspect audio alignment on the timeline |
| Only the head turn looks strange | Frames immediately before and after the turn | Try a steadier source shot |
| The face is fine but the demonstration feels rushed | Narration against screen actions | Add a pause before the next instruction |

If you’re still choosing an input format, the [avatar generator buying guide](best-ai-avatar-video-generators.md) pairs each format with a production example.

For a quick diagnostic, record the opening sentence twice, first at a comfortable pace and then with a long pause after “Ben.” Use the same portrait for both takes. If the pause in the second version looks like continued speech, you’ve isolated a problem that a pronunciation change won’t solve. The [lip-sync exercise](ai-avatar-lip-sync-benchmark.md) includes a longer passage and a scoring guide.
