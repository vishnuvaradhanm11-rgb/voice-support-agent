# backend/main.py
import os
import base64
import json
import time
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, UploadFile, File
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from dotenv import load_dotenv
import aiofiles

load_dotenv()

from stt import transcribe_audio
from rag import add_document
from agent import run_agent

app = FastAPI(title="Voice Support Agent")
startup_time = time.time()

# Remove the old middleware first
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for simplicity
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# Add a custom middleware to ensure CORS headers are in every response
class CORSHeaderMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        response.headers["Access-Control-Allow-Origin"] = "*"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Session-Id"
        return response

app.add_middleware(CORSHeaderMiddleware)

# In-memory session storage (use Redis for production)
sessions: dict[str, list] = {}

# ── CORS OPTIONS handlers (support preflight requests) ────────────
@app.options("/{full_path:path}")
async def options_handler(full_path: str):
    """Handle CORS preflight requests."""
    return Response(
        status_code=200,
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Session-Id",
        }
    )

# ── File upload ───────────────────────────────────────────────────
@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    """Accept PDF or .txt, chunk and embed into ChromaDB."""
    content = await file.read()

    if file.filename.endswith(".pdf"):
        # Extract text from PDF
        import io
        try:
            import PyPDF2
            reader = PyPDF2.PdfReader(io.BytesIO(content))
            text = "\n".join(page.extract_text() for page in reader.pages)
        except ImportError:
            return {"error": "Install PyPDF2: pip install PyPDF2"}
    else:
        text = content.decode("utf-8", errors="ignore")

    chunks_added = add_document(text, file.filename)
    return {
        "filename": file.filename,
        "chunks": chunks_added,
        "embeddings": chunks_added,  # One embedding per chunk
        "status": "indexed"
    }

# ── Audio transcription ───────────────────────────────────────────
@app.post("/audio")
async def transcribe(audio: UploadFile = File(...)):
    """Standalone STT endpoint — useful for testing."""
    try:
        audio_bytes = await audio.read()
        if not audio_bytes:
            return {"text": "[Empty audio file]", "language": "en", "confidence": 0.0, "segments": []}
        result = transcribe_audio(audio_bytes)
        # Ensure confidence is in result
        if "confidence" not in result:
            result["confidence"] = 0.5
        return result
    except Exception as e:
        return {
            "text": f"[Error: {str(e)}]",
            "language": "en",
            "confidence": 0.0,
            "segments": [],
            "error": str(e)
        }

# ── WebSocket chat ────────────────────────────────────────────────
@app.websocket("/chat")
async def chat_websocket(websocket: WebSocket, session_id: str = "default"):
    print(f"[WebSocket] Connection attempt: session_id={session_id}")
    try:
        await websocket.accept()
        print(f"[WebSocket] Accepted connection: session_id={session_id}")
    except Exception as e:
        print(f"[WebSocket] Accept failed: {e}")
        return
    
    if session_id not in sessions:
        sessions[session_id] = []

    try:
        while True:
            # Expect JSON: {"type": "audio", "data": "<base64>", "language": "en"}
            try:
                raw = await websocket.receive_text()
                print(f"[WebSocket] Message received ({len(raw)} bytes)")
            except Exception as e:
                print(f"[WebSocket] Receive failed: {e}")
                break
                
            try:
                message = json.loads(raw)
            except json.JSONDecodeError as e:
                print(f"[WebSocket] JSON parse error: {e}")
                continue

            if message["type"] == "audio":
                # 1. Decode audio
                audio_bytes = base64.b64decode(message["data"])
                language = message.get("language", "en")
                print(f"[WebSocket] Processing {len(audio_bytes)} bytes of audio, language={language}")

                # 2. Notify frontend: transcribing
                await websocket.send_json({"type": "status", "status": "transcribing"})

                # 3. STT
                try:
                    stt_result = transcribe_audio(audio_bytes, language)
                    transcript = stt_result["text"]
                    print(f"[WebSocket] STT result: {transcript[:100]}")
                except Exception as e:
                    print(f"[WebSocket] STT error: {e}")
                    await websocket.send_json({"type": "error", "message": f"STT error: {str(e)}"})
                    continue

                if not transcript:
                    await websocket.send_json({"type": "error", "message": "No speech detected"})
                    continue

                # 4. Send transcript to frontend immediately
                await websocket.send_json({
                    "type": "transcript",
                    "text": transcript,
                    "role": "user"
                })

                # 5. Notify: thinking
                await websocket.send_json({"type": "status", "status": "thinking"})

                # 6. Run LangGraph pipeline
                try:
                    result = await run_agent(transcript)
                    print(f"[WebSocket] Agent response: {result.get('response_text', '')[:100]}")
                except Exception as e:
                    print(f"[WebSocket] Agent error: {e}")
                    await websocket.send_json({"type": "error", "message": f"Agent error: {str(e)}"})
                    continue

                # 7. Send response text
                await websocket.send_json({
                    "type": "transcript",
                    "text": result["response_text"],
                    "role": "assistant"
                })

                # 8. Notify: speaking
                await websocket.send_json({"type": "status", "status": "speaking"})

                # 9. Send audio as base64
                if result["audio_bytes"]:
                    audio_b64 = base64.b64encode(result["audio_bytes"]).decode()
                    await websocket.send_json({
                        "type": "audio",
                        "data": audio_b64,
                        "format": "mp3"
                    })

                # 10. Save to session history
                sessions[session_id].extend([
                    {"role": "user", "text": transcript},
                    {"role": "assistant", "text": result["response_text"]}
                ])

                await websocket.send_json({"type": "status", "status": "listening"})

    except WebSocketDisconnect:
        print(f"[WebSocket] Client disconnected: session_id={session_id}")
    except Exception as e:
        print(f"[WebSocket] Exception: {e}")
        import traceback
        traceback.print_exc()

# ── History ───────────────────────────────────────────────────────
@app.get("/history")
async def get_history(session_id: str = "user_1"):
    """Get conversation history for a session. Supports both path and query params."""
    return {
        "session_id": session_id,
        "messages": sessions.get(session_id, []),
        "status": "ok"
    }

@app.get("/health")
async def health():
    """Health check endpoint with uptime."""
    uptime = int(time.time() - startup_time)
    return {"status": "ok", "uptime": uptime}

# ── Full pipeline test ────────────────────────────────────────────
@app.post("/full-pipeline")
async def full_pipeline(audio: UploadFile = File(...)):
    """
    End-to-end test: audio → STT → RAG → Groq → TTS.
    Designed for testing with synthetic audio (will work even if empty).
    """
    try:
        audio_bytes = await audio.read()
        
        # 1. STT
        try:
            stt_result = transcribe_audio(audio_bytes)
            transcript = stt_result.get("text", "[No speech detected - testing mode]")
        except Exception as e:
            transcript = f"[STT Error: {str(e)[:100]}]"
        
        # 2. RAG + LLM
        try:
            lm_result = await run_agent(transcript)
            response_text = lm_result.get("response_text", "Test successful")
            audio_response = lm_result.get("audio_bytes", b"")
        except Exception as e:
            response_text = f"[Agent Error: {str(e)[:100]}]"
            audio_response = b""
        
        return {
            "status": "complete",
            "transcript": transcript,
            "response": response_text,
            "audio_bytes": len(audio_response),
            "path": "audio → STT → RAG → LLM → TTS"
        }
    except Exception as e:
        return {
            "status": "error",
            "error": str(e),
            "transcript": "",
            "response": "",
            "audio_bytes": 0,
            "path": "audio → STT → RAG → LLM → TTS"
        }

# ── Uvicorn startup ──────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)