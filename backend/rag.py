# backend/rag.py
import chromadb
from chromadb.utils import embedding_functions
from pathlib import Path
import re

# Lazy-loaded globals
_client = None
_embedding_fn = None
_collection = None

def get_client():
    """Lazy initialize ChromaDB client."""
    global _client
    if _client is None:
        _client = chromadb.PersistentClient(path="./chroma_db")
    return _client

def get_embedding_fn():
    """Lazy initialize embedding function."""
    global _embedding_fn
    if _embedding_fn is None:
        _embedding_fn = embedding_functions.SentenceTransformerEmbeddingFunction(
            model_name="all-MiniLM-L6-v2"  # Fast, good quality, 80MB download
        )
    return _embedding_fn

def get_collection():
    """Lazy initialize collection."""
    global _collection
    if _collection is None:
        client = get_client()
        embedding_fn = get_embedding_fn()
        _collection = client.get_or_create_collection(
            name="knowledge_base",
            embedding_function=embedding_fn,
            metadata={"hnsw:space": "cosine"}
        )
    return _collection

def chunk_text(text: str, chunk_size: int = 500, overlap: int = 50) -> list[str]:
    """Split text into overlapping chunks for better retrieval."""
    words = text.split()
    chunks = []
    for i in range(0, len(words), chunk_size - overlap):
        chunk = " ".join(words[i:i + chunk_size])
        if chunk.strip():
            chunks.append(chunk)
    return chunks

def add_document(text: str, filename: str) -> int:
    """
    Chunk and embed a document into ChromaDB.
    Returns number of chunks added.
    """
    chunks = chunk_text(text)
    ids = [f"{filename}_chunk_{i}" for i in range(len(chunks))]
    metadatas = [{"source": filename, "chunk": i} for i in range(len(chunks))]

    # ChromaDB deduplicates by ID — safe to re-upload same file
    collection = get_collection()
    collection.upsert(
        documents=chunks,
        ids=ids,
        metadatas=metadatas
    )
    return len(chunks)

def retrieve(query: str, n_results: int = 3) -> list[dict]:
    """
    Semantic search — returns top N most relevant chunks.
    Each result: {"text": "...", "source": "...", "distance": 0.xx}
    """
    collection = get_collection()
    if collection.count() == 0:
        return []

    results = collection.query(
        query_texts=[query],
        n_results=min(n_results, collection.count())
    )

    return [
        {
            "text": doc,
            "source": meta.get("source", "unknown"),
            "distance": dist
        }
        for doc, meta, dist in zip(
            results["documents"][0],
            results["metadatas"][0],
            results["distances"][0]
        )
    ]