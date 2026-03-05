"""
LangChain Runnable-based RAG Chain
Maintains compatibility with existing retriever while using LangChain patterns
"""
from langchain_core.runnables import RunnablePassthrough
from typing import Dict, Any
from rag.chroma_client import collection
from rag.ollama_client import ask_ollama


def format_docs_with_metadata(query_result: Dict[str, Any]) -> tuple:
    """
    Format documents and extract sources/confidence from ChromaDB query result.
    
    Returns:
        tuple: (formatted_context, sources, confidence)
    """
    docs = query_result.get("documents", [])
    metas = query_result.get("metadatas", [])
    dists = query_result.get("distances", [])
    
    if not docs or not docs[0]:
        return "", [], 0.0
    
    docs = docs[0]
    metas = metas[0] if metas else []
    dists = dists[0] if dists else []
    
    context = ""
    sources = []
    scores = []
    
    for i, doc_text in enumerate(docs):
        context += doc_text + "\n"
        
        if i < len(metas):
            meta = metas[i]
            file_name = meta.get("file", "Unknown")
            page_num = meta.get("page", "?")
            sources.append(f"{file_name} (page {page_num})")
        
            if i < len(dists):
                # Normalize cosine distance (range 0–2 → similarity 0–1)
                similarity = 1 - (dists[i] / 2)
                similarity = max(0.0, min(1.0, similarity))
                scores.append(similarity)

            # Weighted confidence: top chunks matter more
            if scores:
                weights = [0.8**i for i in range(len(scores))]
                confidence = sum(s * w for s, w in zip(scores, weights)) / sum(weights)
                confidence = round(confidence, 2)
            else:
                confidence = 0.0

    sources = list(dict.fromkeys(sources))
    
    return context.strip(), sources, confidence


def retrieve_with_metadata(question: str, k: int = 3) -> Dict[str, Any]:
    """
    Retrieve documents from ChromaDB with metadata.
    Returns format compatible with LangChain.
    
    Args:
        question: The question to search for
        k: Number of results to retrieve
        
    Returns:
        Dictionary with documents, metadatas, and distances
        
    Raises:
        RuntimeError: If ChromaDB query fails
    """
    try:
        result = collection.query(
            query_texts=[question],
            n_results=k,
            include=["documents", "metadatas", "distances"]
        )
        
        if not result or "documents" not in result:
            raise RuntimeError("Invalid response from ChromaDB")
        
        return {
            "documents": result["documents"],
            "metadatas": result["metadatas"],
            "distances": result["distances"]
        }
    except Exception as e:
        raise RuntimeError(f"ChromaDB query failed: {str(e)}")


def create_rag_chain():
    """
    Create LangChain Runnable-based RAG chain.
    Returns a chain that processes questions and returns (response, sources, confidence).
    Uses LangChain structure but plain string formatting for Ollama compatibility.
    """
    def retrieve_and_format(question: str):
        """Retrieve context and format with metadata"""
        if not question or not question.strip():
            raise ValueError("Question cannot be empty")
        
        try:
            query_result = retrieve_with_metadata(question, k=3)
            context, sources, confidence = format_docs_with_metadata(query_result)
            return {
                "context": context,
                "question": question,
                "sources": sources,
                "confidence": confidence
            }
        except Exception as e:
            raise RuntimeError(f"Failed to retrieve context: {str(e)}")
    
    def generate_answer(inputs: Dict[str, Any]):
        """Generate answer using LLM"""
        # Check if context is empty
        if not inputs.get("context") or not inputs["context"].strip():
            return {
                "response": "I don't know.",
                "sources": inputs.get("sources", []),
                "confidence": inputs.get("confidence", 0.0)
            }
        
        # Format prompt as plain string (matching old working code)
        formatted_prompt = f"""
            You are a knowledgeable AI assistant. Answer the question using ONLY the information provided in the Context section. 
            Do not assume or invent information not present in the context. 

            Context:
            {inputs["context"]}

            Question:
            {inputs["question"]}

            Instructions:
            - Answer clearly and concisely.
            - If the answer cannot be found in the context, respond: "Answer not found in documents."

            """
        
        try:
            # Use existing Ollama client
            answer = ask_ollama(formatted_prompt)
            return {
                "response": answer,
                "sources": inputs.get("sources", []),
                "confidence": inputs.get("confidence", 0.0)
            }
        except Exception as e:
            raise RuntimeError(f"Failed to generate answer: {str(e)}")
    
    # Create the Runnable chain
    chain = (
        RunnablePassthrough() 
        | retrieve_and_format
        | generate_answer
    )
    
    return chain


# Create the chain instance
rag_chain = create_rag_chain()
