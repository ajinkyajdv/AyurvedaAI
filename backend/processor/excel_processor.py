import pandas as pd
from db import get_db_connection
from rag.rag_chain import rag_chain   # <-- USE THE SAME RAG CHAIN
from rag.qa_lookup import lookup_qa


def generate_answer_with_rag(question: str):
    """
    Uses the shared RAG chain to generate answer, confidence, and sources.
    """
    try:
        result = rag_chain.invoke(question)

        answer = result.get("response", "").strip()
        confidence = float(result.get("confidence", 0.0))
        sources = result.get("sources", [])

        # Safety clamp
        confidence = max(0.0, min(1.0, confidence))

        return answer, confidence, sources

    except Exception as e:
        print("RAG error:", e)
        return "I don't know.", 0.0, []


def run_excel_qa(file_path: str, file_name: str):
    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        # ---------------- SET STATUS = PROCESSING ----------------
        cursor.execute(
            "UPDATE documents SET status='PROCESSING' WHERE file_name=?",
            (file_name,)
        )
        conn.commit()

        # ---------------- LOAD EXCEL ----------------
        if file_path.lower().endswith(".xls"):
            xl = pd.ExcelFile(file_path, engine="xlrd")
        else:
            xl = pd.ExcelFile(file_path, engine="openpyxl")

        # ---------------- PROCESS SHEETS ----------------
        for sheet in xl.sheet_names:
            df = xl.parse(sheet)

            if df.shape[1] == 0:
                continue

            # First column = questions (max 200)
            questions = df.iloc[:, 0].dropna().head(200)

            for row_no, q in enumerate(questions, start=1):
                q = str(q).strip()
                if not q:
                    continue

                # ----------- FAST LOOKUP FIRST -----------
                lookup_result = lookup_qa(q)
                if lookup_result:
                    answer = lookup_result.get("response", "")
                    confidence = lookup_result.get("confidence", 0.0)
                    sources = lookup_result.get("sources", [])
                else:
                    # ----------- FALLBACK TO RAG -----------
                    answer, confidence, sources = generate_answer_with_rag(q)
                    # Store new Q&A pair in ChromaDB for future fast lookups
                    lookup_qa.store_qa(q, answer, sources, confidence)

                cursor.execute(
                    """
                    INSERT INTO excel_answers
                    (document_name, sheet_name, row_number, question, answer, confidence, sources, is_correct)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        file_name,
                        sheet,
                        row_no,
                        q,
                        answer,
                        confidence,
                        ", ".join(sources),
                        None
                    )
                )

        # ---------------- SET STATUS = COMPLETED ----------------
        cursor.execute(
            "UPDATE documents SET status='COMPLETED' WHERE file_name=?",
            (file_name,)
        )
        conn.commit()

    except Exception as e:
        print("Excel RAG processing error:", e)

        cursor.execute(
            "UPDATE documents SET status='FAILED' WHERE file_name=?",
            (file_name,)
        )
        conn.commit()

    finally:
        conn.close()
