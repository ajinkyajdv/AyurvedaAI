from rag.chroma_client import collection

def retrieve_context(question, k=3):
    """
    Retrieve relevant document chunks for a question from ChromaDB.

    Args:
        question (str): The user question to search for.
        k (int): Number of top results to retrieve.

    Returns:
        context (str): Concatenated text of top-k document chunks.
        sources (list[str]): List of "filename (page X)" for reference.
        confidence (float): Average similarity score of top-k chunks.
    """
    # Query ChromaDB
    result = collection.query(
        query_texts=[question],
        n_results=k,
        include=["documents", "metadatas", "distances"]
    )

    docs = result["documents"][0]
    metas = result["metadatas"][0]
    dists = result["distances"][0]

    context = ""
    sources = []
    scores = []

    for doc_text, meta, dist in zip(docs, metas, dists):
        # Concatenate text for LLM context
        context += doc_text + "\n"
        # Store file and page info
        file_name = meta.get("file", "Unknown")
        page_num = meta.get("page", "?")
        sources.append(f"{file_name} (page {page_num})")
        # Similarity score for confidence
        scores.append(1 - dist)

    # Average confidence
    confidence = round(sum(scores) / len(scores), 2) if scores else 0.0
    confidence = max(0.0, min(1.0, confidence))  # Ensure confidence is between 0 and 1
    # Remove duplicate sources
    sources = list(dict.fromkeys(sources))

    return context, sources, confidence
