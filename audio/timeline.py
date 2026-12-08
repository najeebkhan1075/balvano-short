# Balvano picture/sound timeline. DUR is the measured
# voice.wav duration; every beat is anchored to words.json (sentence-by-sentence
# estimated timings) and sentences.json (exact sentence starts).
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 67.599 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    """start time of the n-th occurrence of a word in words.json"""
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 3.837, 2: 8.241, 3: 13.549, 4: 17.514, 5: 21.325, 6: 25.781, 7: 30.547, 8: 34.564, 9: 38.607, 10: 40.791, 11: 43.544, 12: 47.2, 13: 50.933, 14: 56.344, 15: 60.361}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # wartime town
SETTING_END = SENT[3]  # people boarding
HOOP = SENT[2]  # Naples station
SLIP = SENT[5]  # poor coal
BURST = 19.4  # two engines couple
BURST_SENT = 33.9
BLAST = 25.781  # midnight crawl to tunnel
WALL = 33.9  # train stops in tunnel (gentle)
GALLONS = SENT[4]  # two engines take over
WAVE = SENT[7]  # inside tunnel, wheels slip
TEA = 31.4  # entering tunnel, distant rumble
WAKE = SENT[13]  # memorial, quiet murmur
SNAP = 33.9  # train stops, soft thud then quiet
DIED2 = SENT[14]
LUCKILY = SENT[9]
UNLUCKY = SENT[10]
VAT = SENT[11]  # garage analogy
HOOPS = SENT[11]
STRAIN = SENT[11] + 2.06  # garage door opens
BALLOON = 49.2  # rescue dawn swell
POP = 58.6  # signal turns green clink
AFTER = SENT[13]  # memorial toll
CENTURY = SENT[14]
THEATRE = SENT[15]  # electric callback
STILL = SENT[15]
END = DUR

# music dropout: silent through the tunnel stall/smoke, returning at
# 'Luckily' fresh air; sensitive story, no graphic detail.
QUAKE = 33.9
DROPOUT_START = QUAKE
RETURN = 38.607  # luckily, fresh air (music returns)
CRASH = SNAP
BOWL_ANALOGY = SENT[11]  # garage analogy
LAKE = SENT[15]

# music sections (name, start, end) — also the mix level-automation sections.
# "action" is the 2 s build into the burst (snare roll into the dead stop);
# the burst itself is the dropout.
SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
