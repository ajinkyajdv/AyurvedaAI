import pdfplumber
import os
from rag.chunker import chunk_text
from rag.embeddings import embed
from rag.chroma_client import collection
from db import get_db_connection
from processor.excel_processor import run_excel_qa

# Batch size for ChromaDB inserts (improves performance)
BATCH_SIZE = 50


def run():
    """
    Process pending documents: extract text, chunk, embed, and store in ChromaDB.
    Handles errors gracefully and updates document status.
    """
    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute(
            "SELECT document_id, file_path, file_name, file_type FROM documents WHERE status='PENDING'"
        )
        pending_docs = cursor.fetchall()

        for doc_id, path, file_name, file_type in pending_docs:
            try:
                # Check if file exists
                if not os.path.exists(path):
                    print(f"⚠️ File not found: {path}")
                    cursor.execute(
                        "UPDATE documents SET status='ERROR' WHERE document_id=?",
                        (doc_id,)
                    )
                    conn.commit()
                    continue

                if file_type.lower() in ['.xlsx', '.xls']:
                    # Process Excel file for Q&A
                    run_excel_qa(path, file_name)
                    print(f"✅ Processed Q&A from {file_name}")
                else:
                    # Process PDF
                    all_chunks = []
                    all_embeddings = []
                    all_metadatas = []
                    all_ids = []

                    with pdfplumber.open(path) as pdf:
                        for page_no, page in enumerate(pdf.pages, 1):
                            text = page.extract_text()
                            if not text or not text.strip():
                                continue

                            chunks = chunk_text(text)
                            for i, chunk in enumerate(chunks):
                                if chunk.strip():  # Only add non-empty chunks
                                    all_chunks.append(chunk)
                                    all_embeddings.append(embed(chunk))
                                    all_metadatas.append({"file": file_name, "page": page_no})
                                    all_ids.append(f"{doc_id}_{page_no}_{i}")

                    # Batch insert to ChromaDB (much faster than one-by-one)
                    if all_chunks:
                        for i in range(0, len(all_chunks), BATCH_SIZE):
                            batch_chunks = all_chunks[i:i + BATCH_SIZE]
                            batch_embeddings = all_embeddings[i:i + BATCH_SIZE]
                            batch_metadatas = all_metadatas[i:i + BATCH_SIZE]
                            batch_ids = all_ids[i:i + BATCH_SIZE]

                            collection.add(
                                documents=batch_chunks,
                                embeddings=batch_embeddings,
                                metadatas=batch_metadatas,
                                ids=batch_ids
                            )

                        print(f"✅ Indexed {len(all_chunks)} chunks from {file_name}")

                # Update status to INDEXED
                cursor.execute(
                    "UPDATE documents SET status='INDEXED' WHERE document_id=?",
                    (doc_id,)
                )
                conn.commit()

            except Exception as e:
                print(f"❌ Error processing {file_name}: {str(e)}")
                cursor.execute(
                    "UPDATE documents SET status='ERROR' WHERE document_id=?",
                    (doc_id,)
                )
                conn.commit()

    except Exception as e:
        print(f"❌ Fatal error in document processor: {str(e)}")
    finally:
        conn.close()

if __name__ == "__main__":
    run()
