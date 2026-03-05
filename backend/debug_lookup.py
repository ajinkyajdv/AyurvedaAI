#!/usr/bin/env python3
"""Debug script for Q&A lookup issues"""

from rag.qa_lookup import qa_collection, lookup_qa, extract_keywords

def debug_lookup():
    print("=== Q&A Collection Debug ===")

    # Get collection contents
    results = qa_collection.get(include=['documents', 'metadatas'])
    docs = results['documents']
    metas = results['metadatas']

    print(f"Total Q&A pairs: {len(docs)}")
    print()

    # Check for the specific question
    target_question = "What are nine dimensions of wellness?"
    print(f"Looking for: '{target_question}'")
    print()

    found = False
    for i, doc in enumerate(docs):
        if target_question.lower() in doc.lower():
            print(f"FOUND at index {i}:")
            print(f"  Question: {doc}")
            print(f"  Keywords: {metas[i].get('keywords', 'None')}")
            print(f"  Answer: {metas[i].get('answer', 'None')[:200]}...")
            found = True
            break

    if not found:
        print("Question not found in collection!")
        print("First 5 questions in collection:")
        for i in range(min(5, len(docs))):
            print(f"  {i+1}. {docs[i]}")

    print()
    print("=== Testing Lookup Function ===")

    # Test keyword extraction
    keywords = extract_keywords(target_question)
    print(f"Keywords extracted: {keywords}")

    # Test lookup with different thresholds
    for threshold in [0.9, 0.8, 0.7, 0.6, 0.5]:
        result = lookup_qa(target_question, similarity_threshold=threshold)
        status = "MATCH" if result else "NO MATCH"
        print(f"Threshold {threshold}: {status}")
        if result:
            print(f"  Answer: {result['response'][:100]}...")
            break

if __name__ == "__main__":
    debug_lookup()
