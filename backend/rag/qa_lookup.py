"""
Fast Q&A Lookup Module
Provides keyword + semantic search for stored Q&A pairs to bypass full RAG pipeline
"""
import chromadb
from chromadb.config import Settings
import os
from typing import Optional, Dict, Any, List
from rag.embeddings import embed
import re
import json
import pyodbc
from config.config import DB_DRIVER, DB_SERVER, DB_NAME

# Ensure persist directory exists
persist_dir = "chroma_db"
os.makedirs(persist_dir, exist_ok=True)

client = chromadb.PersistentClient(path=persist_dir)

# Separate collection for Q&A pairs
qa_collection = client.get_or_create_collection("qa_pairs")


def extract_keywords(text: str) -> List[str]:
    """Extract keywords from text by removing stop words and punctuation"""
    stop_words = {'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'can', 'what', 'how', 'why', 'when', 'where', 'who', 'which'}
    # Remove punctuation and convert to lowercase
    text = re.sub(r'[^\w\s]', '', text.lower())
    words = text.split()
    keywords = [word for word in words if word not in stop_words and len(word) > 2]
    return list(set(keywords))  # Remove duplicates


def store_qa(question: str, answer: str, sources: Optional[List[str]] = None, confidence: float = 1.0):
    """Store a Q&A pair in ChromaDB for fast lookup"""
    try:
        keywords = extract_keywords(question)
        metadata = {
            "answer": answer,
            "sources": str(sources) if sources else "",
            "confidence": str(confidence),
            "keywords": ",".join(keywords)
        }

        # Use question as document for semantic search
        qa_collection.add(
            documents=[question],
            metadatas=[metadata],
            ids=[f"qa_{len(qa_collection.get()['ids'])}"]
        )
    except Exception as e:
        print(f"Error storing Q&A: {str(e)}")


def lookup_qa(question: str, similarity_threshold: float = 0.8) -> Optional[Dict[str, Any]]:
    """Lookup Q&A using keyword + semantic search. Returns None if no good match."""
    try:
        keywords = extract_keywords(question)

        # Get more results for manual keyword filtering
        results = qa_collection.query(
            query_texts=[question],
            n_results=10,  # Get more results to filter manually
            include=["documents", "metadatas", "distances"]
        )

        if not results or not results["distances"] or not results["distances"][0]:
            return None

        # Filter results by keywords manually (since ChromaDB $in doesn't work on comma-separated strings)
        filtered_indices = []
        for i, metadata in enumerate(results["metadatas"][0]):
            stored_keywords_str = metadata.get("keywords", "")
            if stored_keywords_str:
                stored_keywords = stored_keywords_str.split(",")
                # Check if at least one keyword matches
                if keywords and any(kw in stored_keywords for kw in keywords):
                    filtered_indices.append(i)
            elif not keywords:  # If no keywords to match, include all
                filtered_indices.append(i)

        # If keyword filtering found matches, use those; otherwise use all results
        candidate_indices = filtered_indices if filtered_indices else list(range(len(results["distances"][0])))

        if not candidate_indices:
            return None

        # Find best match among candidates
        best_idx = min(candidate_indices, key=lambda i: results["distances"][0][i])
        best_distance = results["distances"][0][best_idx]
        best_similarity = 1 - (best_distance / 2)  # Convert cosine distance to similarity

        if best_similarity >= similarity_threshold:
            metadata = results["metadatas"][0][best_idx]
            # Safely parse sources JSON
            sources = []
            if metadata.get("sources"):
                try:
                    sources = json.loads(metadata["sources"])
                except (json.JSONDecodeError, TypeError):
                    # If JSON parsing fails, try to eval as list literal
                    try:
                        sources = eval(metadata["sources"])
                        if not isinstance(sources, list):
                            sources = []
                    except:
                        sources = []
            return {
                "response": metadata["answer"],
                "sources": sources,
                "confidence": float(metadata["confidence"])
            }

        return None
    except Exception as e:
        print(f"Error in Q&A lookup: {str(e)}")
        return None


def populate_qa_from_messages():
    """Populate Q&A collection from existing messages table (only if collection is empty)"""
    try:
        # Check if collection already has data
        existing_count = len(qa_collection.get()['ids'])
        if existing_count > 0:
            print(f"Q&A collection already has {existing_count} entries, skipping population")
            return

        conn = pyodbc.connect(
            f"DRIVER={{{DB_DRIVER}}};"
            f"SERVER={DB_SERVER};"
            f"DATABASE={DB_NAME};"
            "Trusted_Connection=yes"
        )
        cursor = conn.cursor()

        cursor.execute("""
            SELECT question, answer, sources, confidence
            FROM messages
            WHERE question IS NOT NULL AND answer IS NOT NULL
        """)

        messages = cursor.fetchall()
        conn.close()

        for msg in messages:
            question, answer, sources_str, confidence = msg
            sources = json.loads(sources_str) if sources_str else []
            store_qa(question, answer, sources, float(confidence) if confidence else 0.0)

        print(f"Populated {len(messages)} Q&A pairs from chat history")
    except Exception as e:
        print(f"Error populating Q&A from messages: {str(e)}")


# Populate Q&A collection from existing messages on startup (only if empty)
populate_qa_from_messages()
