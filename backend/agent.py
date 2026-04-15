# backend/agent.py
import os
from typing import TypedDict, Optional
from langgraph.graph import StateGraph, END
from langchain_core.messages import HumanMessage, SystemMessage
from rag import retrieve
from tts import text_to_speech

SYSTEM_PROMPT = """You are a helpful customer support agent. 
Answer questions using ONLY the provided context. 
If the context doesn't contain the answer, say so honestly.
Keep responses concise — under 100 words — since they will be spoken aloud."""

# ── State definition ──────────────────────────────────────────────
class AgentState(TypedDict):
    transcript: str           # From Whisper
    context: list[dict]       # From ChromaDB retrieval
    response_text: str        # From Groq LLM
    audio_bytes: Optional[bytes]  # From ElevenLabs
    error: Optional[str]

# ── Global agent (lazy initialization) ────────────────────────────
_llm = None
_agent = None

def get_llm():
    """Lazy initialize LLM on first use."""
    global _llm
    if _llm is None:
        from langchain_groq import ChatGroq
        _llm = ChatGroq(
            api_key=os.getenv("GROQ_API_KEY"),
            model="llama-3.3-70b-versatile",
            temperature=0.7,
            max_tokens=512
        )
    return _llm

def get_agent():
    """Lazy initialize agent on first use."""
    global _agent
    if _agent is None:
        _agent = build_agent()
    return _agent

# ── Nodes ─────────────────────────────────────────────────────────
def rag_node(state: AgentState) -> AgentState:
    """Node 2: Retrieve relevant context from ChromaDB."""
    results = retrieve(state["transcript"], n_results=3)
    return {**state, "context": results}

def llm_node(state: AgentState) -> AgentState:
    """Node 3: Generate response using Groq."""
    context_text = "\n\n".join(
        f"[Source: {r['source']}]\n{r['text']}"
        for r in state["context"]
    ) if state["context"] else "No relevant documents found in the knowledge base."

    messages = [
        SystemMessage(content=SYSTEM_PROMPT),
        HumanMessage(content=f"Context:\n{context_text}\n\nQuestion: {state['transcript']}")
    ]

    try:
        llm = get_llm()
        response = llm.invoke(messages)
        return {**state, "response_text": response.content}
    except Exception as e:
        return {**state, "response_text": "I'm sorry, I encountered an error.", "error": str(e)}

def tts_node(state: AgentState) -> AgentState:
    """Node 4: Convert response text to speech via ElevenLabs."""
    try:
        audio = text_to_speech(state["response_text"])
        return {**state, "audio_bytes": audio}
    except Exception as e:
        return {**state, "audio_bytes": None, "error": str(e)}

# ── Build the graph ───────────────────────────────────────────────
def build_agent():
    graph = StateGraph(AgentState)

    graph.add_node("rag", rag_node)
    graph.add_node("llm", llm_node)
    graph.add_node("tts", tts_node)

    graph.set_entry_point("rag")
    graph.add_edge("rag", "llm")
    graph.add_edge("llm", "tts")
    graph.add_edge("tts", END)

    return graph.compile()

async def run_agent(transcript: str) -> dict:
    """Entry point called by the WebSocket handler."""
    agent = get_agent()
    result = agent.invoke({
        "transcript": transcript,
        "context": [],
        "response_text": "",
        "audio_bytes": None,
        "error": None
    })
    return result