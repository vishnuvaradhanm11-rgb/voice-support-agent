# backend/stt.py
import whisper
import tempfile
import os
import io
import numpy as np
from scipy.io import wavfile

# Lazy load model
_model = None

def get_model():
    """Lazy load Whisper model."""
    global _model
    if _model is None:
        print("[STT] Loading Whisper model...")
        _model = whisper.load_model("base")
    return _model

def transcribe_audio(audio_bytes: bytes, language: str = "en") -> dict:
    """
    Takes audio bytes (typically WAV format from browser AudioContext).
    Returns: {"text": "...", "language": "en", "confidence": 0.5-1.0, "segments": [...]}
    """
    try:
        print(f"[STT] Processing {len(audio_bytes)} bytes of audio")
        
        # Try to load WAV directly using scipy
        try:
            wav_data = io.BytesIO(audio_bytes)
            sample_rate, audio_data = wavfile.read(wav_data)
            print(f"[STT] WAV loaded: {len(audio_data)} samples at {sample_rate}Hz")
            
            # Convert to float32 in range [-1, 1]
            if audio_data.dtype == np.int16:
                audio_float = audio_data.astype(np.float32) / 32768.0
            else:
                audio_float = audio_data.astype(np.float32)
            
            # Normalize to [-1, 1]
            if np.max(np.abs(audio_float)) > 1:
                audio_float = audio_float / np.max(np.abs(audio_float))
            
            # Get model and transcribe
            model = get_model()
            result = model.transcribe(
                audio_float,
                language=language,
                fp16=False,
                verbose=False
            )
            
            segments = result.get("segments", [])
            if segments and "no_speech_prob" in segments[0]:
                avg_confidence = 1.0 - sum(s.get("no_speech_prob", 0) for s in segments) / len(segments)
            else:
                avg_confidence = 0.9 if result["text"].strip() else 0.1
            
            print(f"[STT] Transcription: {result['text'][:100]}")
            
            return {
                "text": result["text"].strip(),
                "language": result["language"],
                "confidence": avg_confidence,
                "segments": result.get("segments", [])
            }
            
        except Exception as e:
            print(f"[STT] Direct WAV reading failed: {e}, trying temp file...")
            
            # Fallback: save to temp file
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
                tmp.write(audio_bytes)
                tmp_path = tmp.name
            
            try:
                model = get_model()
                result = model.transcribe(
                    tmp_path,
                    language=language,
                    fp16=False,
                    verbose=False
                )
                
                return {
                    "text": result["text"].strip(),
                    "language": result["language"],
                    "confidence": 0.9 if result["text"].strip() else 0.1,
                    "segments": result.get("segments", [])
                }
            finally:
                os.unlink(tmp_path)
            
    except Exception as e:
        print(f"[STT] Error: {e}")
        import traceback
        traceback.print_exc()
        return {
            "text": "[Audio processing failed - please try again]",
            "language": language,
            "confidence": 0.0,
            "segments": [],
            "error": str(e)
        }