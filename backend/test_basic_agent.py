import os
from typing import TypedDict, Optional
from langgraph.graph import StateGraph, END
from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage, SystemMessage
from rag import retrieve
from tts import text_to_speech

print("All imports OK")

llm = ChatGroq(
    api_key=os.getenv("GROQ_API_KEY"),
    model="llama-3.3-70b-versatile",
    temperature=0.7,
    max_tokens=512
)

print("LLM created OK")

print("Defining AgentState...")
class AgentState(TypedDict):
    transcript: str
    context: list[dict]
    response_text: str
    audio_bytes: Optional[bytes]
    error: Optional[str]

print("AgentState defined OK")

print("Defining nodes...")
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
        SystemMessage(content="Test"),
        HumanMessage(content=f"Context:\n{context_text}\n\nQuestion: {state['transcript']}")
    ]

    try:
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

print("Nodes defined OK")

print("Building agent graph...")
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

print("build_agent function defined OK")

print("Compiling agent...")
try:
    agent = build_agent()
    print("Agent compiled successfully!")
except Exception as e:
    print(f"Error compiling agent: {e}")
    import traceback
    traceback.print_exc()

print("Defining run_agent...")
async def run_agent(transcript: str) -> dict:
    """Entry point called by the WebSocket handler."""
    result = agent.invoke({
        "transcript": transcript,
        "context": [],
        "response_text": "",
        "audio_bytes": None,
        "error": None
    })
    return result

print("run_agent defined OK")

print("\n✓ All good! Agent module would work fine if imported.")
