# Balvano - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,100,074 samples = 64.585 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 2.7 LU, max momentary -8.9 LUFS, max short-term -12.0 LUFS
- Stems: voice -13.6 LUFS, music -24.3 LUFS, sfx -33.0 LUFS (voice gain +6.48 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 5.13 dB, active (>0.1 dB) on 20.84 % of samples, >0.5 dB on 10.90 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.1 LUFS
  Loudness range:
    LRA:         2.7 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.7 LUFS
    LRA high:  -12.9 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-3.84 | -12.4 | -22.1 | -43.4 | -22.1 | 9.6 | 8.1 | 2.9 |
| setting | 3.84-13.55 | -13.3 | -23.8 | -30.9 | -23.1 | 9.8 | 9.5 | 4.1 |
| action | 13.55-33.90 | -13.6 | -23.7 | -33.8 | -23.3 | 9.7 | 9.2 | 5.0 |
| burst (dropout) | 33.90-38.61 | -12.7 | -50.2 | -29.6 | -29.6 | 16.9 | 17.5 | 5.8 |
| return | 38.61-43.54 | -14.8 | -26.8 | -44.1 | -26.7 | 11.9 | 9.3 | 6.3 |
| bowl | 43.54-50.93 | -13.7 | -25.3 | -36.0 | -24.9 | 11.2 | 10.6 | 6.0 |
| consequence | 50.93-60.36 | -14.8 | -25.3 | -34.5 | -24.9 | 10.0 | 9.6 | 5.5 |
| callback | 60.36-64.58 | -15.5 | -26.7 | -37.4 | -26.4 | 10.8 | 9.1 | 3.5 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -11.6, setting -9.1, action -9.1, return -9.7, bowl -10.8, consequence -7.6, callback -13.3, dropout -9.1.

Rides (music only, dB): 3.30-3.80 s -3.0, 33.30-33.85 s -4.0, 50.40-50.90 s -3.0, 64.00-64.45 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'killed eight people.' |
| 4.45 | 134 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.40 | 252 | full band: theme A3-A4 (cymbal) under the great vat holding thousands of barrels of porter |
| 12.45 | 374 | action marches: boarding, two engines, poor coal, midnight crawl (theme repeats) |
| 32.75 | 982 | action: snare roll crescendo into the dead stop as the train stalls |
| 33.90 | 1017 | DEAD STOP in the tunnel - music silent through smoke and stall |
| 38.75 | 1162 | warm return at Luckily: pad Bb - Eb/Bb - Bb - F7, soft low brass, vibes, fresh air |
| 43.70 | 1311 | analogy: music-box theme A1 over the garage analogy |
| 51.00 | 1530 | memorial: soft pad + vibes under the toll (no march) |
| 56.50 | 1695 | consequence: light march returns, guard checks tunnel air, theme A1-A2 |
| 60.50 | 1815 | callback: relaxed swung version, vibes melody, walking pizzicato bass, brushes, electric train |
| 64.20 | 1926 | final Bb chord, rings out to the end |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.6 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | tunnel-mouth air: breeze, distant birds (hook-setting) | -29 | -29.0 | -42.6 | +0.00 |
| 2 | 3.837 | 115.1 | family_murmur | market queue murmur | -10 | -16.0 | -29.8 | +0.00 |
| 3 | 17.514 | 525.4 | doors_smash | station air: distant steam | -5 | -11.0 | -24.6 | +0.00 |
| 4 | 19.400 | 582.0 | release_clank | engines couple: soft clank | -10 | -16.0 | -29.6 | +0.00 |
| 5 | 21.325 | 639.8 | warning_clank | coal shovel clank | -7 | -13.0 | -26.6 | +0.00 |
| 6 | 25.781 | 773.4 | exploded_hit | midnight crawl: steam whoosh | -6 | -12.0 | -25.6 | +0.00 |
| 7 | 30.547 | 916.4 | fall_whistle | wheels slip on wet rails: soft whoosh | -6 | -12.0 | -25.6 | +0.00 |
| 8 | 31.400 | 942.0 | cat_bell | tunnel entry rumble (gentle, far) | -16 | -22.0 | -35.6 | +0.20 |
| 9 | 33.900 | 1017.0 | amb_blast (bed, integrated) | tunnel air bed: low rumble, drips (stall, gentle) | -18 | -18.0 | -31.6 | +0.00 |
| 10 | 33.900 | 1017.0 | house_wreck | train stops: soft steam sigh (gentle) | -5 | -11.0 | -24.6 | +0.00 |
| 11 | 33.900 | 1017.0 | impact_boom | train stops: soft thud, then quiet | -12 | -18.0 | -31.6 | +0.00 |
| 12 | 38.607 | 1158.2 | amb_farm2 (bed, integrated) | fresh air returns (rear wagons-garage-rescue-memorial) | -30 | -30.0 | -43.6 | +0.00 |
| 13 | 43.544 | 1306.3 | squeeze_creak | garage door creak / car idle | -9 | -15.0 | -28.6 | +0.00 |
| 14 | 45.604 | 1368.1 | hands_strain | garage door opens, fresh air whoosh | -10 | -16.0 | -29.6 | +0.00 |
| 15 | 49.200 | 1476.0 | empty_swell | rescue dawn swell | -10 | -16.0 | -29.6 | +0.00 |
| 16 | 50.933 | 1528.0 | chickens_gone | memorial quiet murmur | -13 | -19.0 | -32.9 | +0.00 |
| 17 | 50.933 | 1528.0 | survived_clank | memorial candle / wreath quiet clanks | -11 | -17.0 | -30.6 | +0.00 |
| 18 | 58.600 | 1758.0 | empty_pop | signal green clink pop | -5 | -11.0 | -24.6 | +0.00 |
| 19 | 60.361 | 1810.8 | crater_steps | electric train passes, soft hum steps | -16 | -22.0 | -35.6 | +0.00 |
| 20 | 61.161 | 1834.8 | theatre_step | quiet footstep 2/3 at memorial flowers | -16 | -22.0 | -35.6 | +0.20 |
| 21 | 61.961 | 1858.8 | theatre_step | quiet footstep 3/3 at memorial flowers | -16 | -22.0 | -35.6 | +0.00 |
| 22 | 63.685 | 1910.5 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.6 | +0.30 |
