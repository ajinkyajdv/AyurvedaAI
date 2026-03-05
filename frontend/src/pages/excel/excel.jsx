import React, { useEffect, useState } from "react";
import "./excel.css";

const ExcelPage = () => {
  const [answers, setAnswers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState(null);
  const [editedAnswer, setEditedAnswer] = useState("");

  const API_BASE = "http://localhost:5000";

  // ---------------- LOAD ALL EXCEL ANSWERS ----------------
  const loadExcelAnswers = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/excel-answers`, {
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setAnswers(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // ---------------- MARK CORRECT ----------------
  const markExcelCorrect = async (id) => {
    const res = await fetch(
      `${API_BASE}/api/excel-answers/${id}/mark-correct`,
      { method: "PUT", credentials: "include" }
    );

    if (res.ok) {
      setAnswers((prev) =>
        prev.map((a) =>
          a.id === id ? { ...a, is_correct: true } : a
        )
      );
    }
  };

  // ---------------- EDIT ANSWER ----------------
  const startEdit = (row) => {
    setEditingId(row.id);
    setEditedAnswer(row.answer);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditedAnswer("");
  };

  const saveEdit = async (id) => {
    const res = await fetch(
      `${API_BASE}/api/excel-answers/${id}/update-answer`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ answer: editedAnswer }),
      }
    );

    if (res.ok) {
      setAnswers((prev) =>
        prev.map((a) =>
          a.id === id ? { ...a, answer: editedAnswer } : a
        )
      );
      cancelEdit();
    }
  };

  const confidenceColor = (confidence) => {
    if (confidence >= 0.7) return "lightgreen";
    if (confidence >= 0.35) return "orange";
    return "red";
  };

  useEffect(() => {
    loadExcelAnswers();
  }, []);

  return (
    <div className="excel-container">
      <div className="excel-header">
        <h2>Excel Answers</h2>
      </div>
      {loading ? (
        <p>Loading...</p>
      ) : (
        <table className="excel-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Document</th>
              <th>Question</th>
              <th>Answer</th>
              <th>Confidence</th>
              <th>Sources</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {answers.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td>
                <td>{r.document_name}</td>

                <td className="question-cell">{r.question}</td>

                <td className="answer-cell">
                  {editingId === r.id ? (
                    <textarea
                      value={editedAnswer}
                      onChange={(e) => setEditedAnswer(e.target.value)}
                      rows={4}
                    />
                  ) : (
                    r.answer
                  )}
                </td>

                <td
                  style={{
                    color: confidenceColor(r.confidence),
                    fontWeight: "bold",
                  }}
                >
                  {r.confidence.toFixed(2)}
                </td>

                <td>{r.sources || "-"}</td>

                <td>
                  {editingId === r.id ? (
                    <>
                      <button onClick={() => saveEdit(r.id)}>💾 Save</button>
                      <button onClick={cancelEdit}>❌ Cancel</button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => startEdit(r)}>✏️ Edit</button>
                      {!r.is_correct && (
                        <button onClick={() => markExcelCorrect(r.id)}>
                          ✅ Mark Correct
                        </button>
                      )}
                      {r.is_correct && (
                        <span style={{ color: "green" }}>✔</span>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default ExcelPage;
