# test_tts.py
from dotenv import load_dotenv
load_dotenv()
from tts import text_to_speech

audio = text_to_speech("Hello, I'm your AI support agent. How can I help?")
with open("test_output.mp3", "wb") as f:
    f.write(audio)
# Open test_output.mp3 and verify audio plays correctly