# backend/tts.py
import os
from elevenlabs import ElevenLabs, VoiceSettings

client = ElevenLabs(api_key=os.getenv("ELEVENLABS_API_KEY"))

# Default voice — Rachel is available on free tier
# Find more IDs at: https://api.elevenlabs.io/v1/voices
DEFAULT_VOICE_ID = "21m00Tcm4TlvDq8ikWAM"

def text_to_speech(text: str, voice_id: str = DEFAULT_VOICE_ID) -> bytes:
    """
    Converts text to MP3 audio bytes.
    Free tier: 10,000 chars/month — keep responses concise.
    """
    audio_generator = client.text_to_speech.convert(
        voice_id=voice_id,
        text=text,
        model_id="eleven_turbo_v2",  # Fastest model, English only
        voice_settings=VoiceSettings(
            stability=0.5,
            similarity_boost=0.75,
            style=0.0,
            use_speaker_boost=True
        )
    )
    # The API returns a generator — collect all chunks
    return b"".join(audio_generator)

def get_available_voices() -> list[dict]:
    """Returns list of available voices for the Settings panel."""
    voices = client.voices.get_all()
    return [
        {"id": v.voice_id, "name": v.name, "category": v.category}
        for v in voices.voices
    ]