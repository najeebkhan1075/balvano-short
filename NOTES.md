# Balvano — build notes
- Queue 4 #1, build-ready. Facts verified 2026-12-07 (Wikipedia /
  andreagaddini.it): night 2-3 Mar 1944, train 8017 Naples->Potenza,
  47 wagons, 520t, ~600 unpaid riders, two steam engines from
  Battipaglia, poor coal -> carbon monoxide, Armi tunnel 1,968m,
  wet-rail slip/stall, smoke from previous train, survivors in rear
  wagons, 517 dead officially (~90 poisoned), Italy's deadliest rail
  disaster; afterwards 350t limit, tunnel guard post, steam banned
  1959, line electrified 1994. Sensitive: NO bodies, NO death jokes;
  toll via narration + memorial; lightness only garage analogy +
  hopeful electric ending.
- Script 235 words, garage analogy. Voice avocado_v2:vdc_3756
  speed 148, 64.585 s, 1938 frames @30fps, words.json scale 0.9550.
- World (bridge look/post unchanged: day az75/el48, golden az6/el7,
  ink #030303, plum #241726, grain OFF): wartime town market, Naples
  station (2 steam locos + tender + 7 wagons, scaled 0.75), poor-coal
  pile, mountain + Armi tunnel portal (diagonal cams so arch reads),
  tunnel interior arch rings + hanging smoke (driver in cab only),
  rear-wagon fresh-air survivors, garage analogy (car idling, door
  opens), brakeman/rescue dawn, memorial stone+wreath+candles,
  guard hut + signal red->green + lighter train, modern electric
  train + catenary callback. 15 shots, flash f115, kicks tunnel
  entry 31.4 / stall 33.9.
- Audio: mix.wav -14.0 LUFS / -1.2 dBTP (ffmpeg ebur128 verified;
  internal -14.01), music +3 standard section targets, SFX -6,
  music dropout 33.9 (tunnel stall) -> 38.607 (Luckily fresh air),
  memorial soft pad, cues.md written.
- tsc clean. Stills inspected (x_/y_ rounds): fixed train scale/
  camera width, diagonal portal cams, smoke size/opacity, signal
  position, awning tilt, removed foreground bush/flower blobs,
  garage/memorial widened. 5-frame env-mode 2K jpeg test verified
  1440x2560 (see build report).
- Workflow ~/workspace/balvano-workflow-render.yml: env-mode
  CHUNK_START/CHUNK_END/SCALE=1.3333, 20 chunks 0-96 ... 1843-1937
  (1938 frames), %05d.jpeg, image2 -framerate 30 before -i, explicit
  -map 0:v:0 -map 1:a:0, no -shortest, ffmpeg in render+stitch,
  frame backup artifacts before encode, exact frame-count verify,
  stitch+QA. GitHub is render platform. Repo
  najeebkhan1075/balvano-short pushed WITHOUT workflow files (token
  has no workflow scope; add workflow via GitHub web UI, trigger,
  watchman).
- On finish verify exactly 1938 frames, 1440x2560, 30fps, ending,
  blackdetect; save out/balvano/video.mp4; Release v1.0; numbered
  delivery + Drive "3D 2k shorts" + title/hashtags (parent assigns
  number/platform).
