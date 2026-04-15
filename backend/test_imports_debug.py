#!/usr/bin/env python
import sys

print('Step 1: Basic imports', flush=True)
import os
from typing import TypedDict, Optional
print('Step 1 OK', flush=True)

print('Step 2: langgraph', flush=True)
from langgraph.graph import StateGraph, END
print('Step 2 OK', flush=True)

print('Step 3: langchain_core', flush=True)
from langchain_core.messages import HumanMessage, SystemMessage
print('Step 3 OK', flush=True)

print('Step 4: rag', flush=True)
from rag import retrieve
print('Step 4 OK', flush=True)

print('Step 5: tts', flush=True)
from tts import text_to_speech
print('Step 5 OK', flush=True)

print('Step 6: fastapi', flush=True)
from fastapi import FastAPI
print('Step 6 OK', flush=True)

print('All imports OK', flush=True)
