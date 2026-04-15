# test_stt.py  (run from backend/)
from stt import transcribe_audio

with open("test_audio.wav", "rb") as f:
    result = transcribe_audio(f.read())

print(result["text"])