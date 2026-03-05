import React, { useEffect, useState } from "react";
import "./History.css";

const History = () => {
  const [historyItems, setHistoryItems] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");   // ✅ NEW
  const API_BASE = "http://localhost:5000";

  useEffect(() => {
    loadCorrectHistory();
  }, []);

  const loadCorrectHistory = async () => {
    try {
      let correctQnA = [];

      // Fetch correct chat messages
      const convRes = await fetch(`${API_BASE}/api/conversations`, {
        credentials: "include",
      });

      if (convRes.ok) {
        const conversations = await convRes.json();

        for (const conv of conversations) {
          const msgRes = await fetch(
            `${API_BASE}/api/conversations/${conv.conversation_id}`,
            { credentials: "include" }
          );

          if (!msgRes.ok) continue;
          const data = await msgRes.json();

          (data.messages || []).forEach((m) => {
            if (m.is_correct === true) {
              correctQnA.push({
                conversation_id: conv.conversation_id,
                question: m.question,
                answer: m.answer,
                source: "chat",
              });
            }
          });
        }
      }

      // Fetch correct Excel answers
      const excelRes = await fetch(`${API_BASE}/api/excel-answers`, {
        credentials: "include",
      });

      if (excelRes.ok) {
        const excelAnswers = await excelRes.json();
        excelAnswers.forEach((a) => {
          if (a.is_correct === true) {
            correctQnA.push({
              question: a.question,
              answer: a.answer,
              source: "excel",
              document_name: a.document_name,
              row_number: a.row,
            });
          }
        });
      }

      setHistoryItems(correctQnA);
    } catch (err) {
      console.error("History load error:", err);
    }
  };

  // ✅ FILTER LOGIC
  const filteredItems = historyItems.filter((item) =>
    item.question.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <div className="dashboard-logo">Ayurveda AI</div>
      </header>

      <div className="dashboard-main">
        <section className="chat-area">
          <h2 style={{ marginBottom: "16px" }}>Correct Answers History</h2>

          {/* ✅ SEARCH BAR */}
          <input
            type="text"
            placeholder="Search your question..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: "100%",
              padding: "10px",
              marginBottom: "16px",
              borderRadius: "6px",
              border: "1px solid #ccc",
            }}
          />

          {/* ✅ RESULT LIST */}
          {filteredItems.length === 0 ? (
            <p>No matching questions found.</p>
          ) : (
            <div className="messages">
              {filteredItems.map((item, idx) => (
<div key={idx} className="message bot">
  <div className="qa-row">
    <div className="qa-label">Q:</div>
    <div>{item.question}</div>
  </div>
  <div className="qa-row">
    <div className="qa-label">A:</div>
    <div>{item.answer}</div>
  </div>
  {item.source === "excel" && (
    <div style={{ fontSize: "0.9em", color: "#666", marginTop: "4px" }}>
      <em>Source: Excel ({item.document_name}, Row {item.row_number})</em>
    </div>
  )}
  {item.source === "chat" && (
    <div style={{ fontSize: "0.9em", color: "#666", marginTop: "4px" }}>
      <em>Source: Chat Conversation</em>
    </div>
  )}
</div>

              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default History;
