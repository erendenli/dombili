"""anlatim.json metinlerini Supertonic 3 ile Türkçe okur. Model bu bilgisayarda çalışır, metin internete gitmez.

Kurulum: python -m venv .ses, sonra .ses/Scripts/python -m pip install supertonic (model ilk çalışmada iner, 400 MB).
Kullanım: python seslendir.py ornek|gercek <çıktı klasörü>. Sesi anlatim.json içindeki "ses" belirler: F1-F5 kadın, M1-M5 erkek.
"""
import json, pathlib, sys
import numpy as np, soundfile as sf
from supertonic import TTS

tur, klasor = sys.argv[1], pathlib.Path(sys.argv[2])
anlatim = json.loads(pathlib.Path(__file__).with_name('anlatim.json').read_text(encoding='utf-8'))
tts = TTS(model='supertonic-3', auto_download=True)
ses = tts.get_voice_style(anlatim['ses'])
for n, metin in enumerate(anlatim[tur], 1):
    dalga, _ = tts.synthesize(metin, voice_style=ses, lang='tr', total_steps=16, speed=1.0)
    dalga = np.asarray(dalga).squeeze()
    dolu = np.flatnonzero(np.abs(dalga) > 0.004)
    dalga = dalga[max(0, dolu[0] - 1000):dolu[-1] + 6000]
    sf.write(klasor / f'ses-{tur}-{n}.wav', dalga, tts.sample_rate, subtype='PCM_16')
