try:
    print("Testing imports step by step...")
    
    import os
    print("✓ os imported")
    
    from typing import TypedDict, Optional
    print("✓ typing imported")
    
    from langgraph.graph import StateGraph, END
    print("✓ langgraph imported")
    
    from langchain_groq import ChatGroq
    print("✓ langchain_groq imported")
    
    from langchain_core.messages import HumanMessage, SystemMessage
    print("✓ langchain_core imported")
    
    from rag import retrieve
    print("✓ rag.retrieve imported")
    
    from tts import text_to_speech
    print("✓ tts.text_to_speech imported")
    
    print("\nAll imports successful. Now testing agent setup...")
    import agent
    print("✓ agent module loaded")
    print(f"  Agent attributes: {[x for x in dir(agent) if not x.startswith('_')]}")
    
except Exception as e:
    import traceback
    print(f"✗ Error: {e}")
    print("\nFull traceback:")
    traceback.print_exc()
