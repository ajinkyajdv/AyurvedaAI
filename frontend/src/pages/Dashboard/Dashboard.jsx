import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./Dashboard.css";

const Dashboard = () => {
  const [conversations, setConversations] = useState([]);
  const [currentConversationId, setCurrentConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [file, setFile] = useState(null);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editAnswer, setEditAnswer] = useState("");

  const navigate = useNavigate();
  const messagesEndRef = useRef(null);
  const API_BASE = "http://localhost:5000";

  // ---------------- LOAD CONVERSATIONS ----------------
  const loadConversations = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/conversations`, {
        credentials: "include",
      });
      if (res.ok) setConversations(await res.json());
    } catch (err) {
      console.error(err);
    }
  };

  // ---------------- LOAD SINGLE CONVERSATION ----------------
  const loadConversation = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/api/conversations/${id}`, {
        credentials: "include",
      });
      if (!res.ok) return;

      const data = await res.json();
      const formatted = [];

      (data.messages || []).forEach((m) => {
        formatted.push({
          message_id: `u_${m.message_id}`,
          sender: "user",
          question: m.question,
        });
        formatted.push({ ...m, sender: "bot" });
      });

      setMessages(formatted);
      setCurrentConversationId(id);
    } catch (err) {
      console.error(err);
    }
  };

  // ---------------- NEW CHAT ----------------
  const handleNewChat = async () => {
    const res = await fetch(`${API_BASE}/api/conversations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ title: "New Chat" }),
    });
    const data = await res.json();
    setCurrentConversationId(data.conversation_id);
    setMessages([]);
    loadConversations();
  };

  // ---------------- SEND MESSAGE ----------------
  const handleSend = async () => {
    if (!input.trim()) return;

    let convId = currentConversationId;
    if (!convId) {
      const res = await fetch(`${API_BASE}/api/conversations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title: input.slice(0, 40) }),
      });
      const data = await res.json();
      convId = data.conversation_id;
      setCurrentConversationId(convId);
    }

    const question = input;
    setInput("");

    setMessages((p) => [...p, { sender: "user", question }]);

    const res = await fetch(`${API_BASE}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ question }),
    });

    const data = await res.json();

    if (res.ok) {
      setMessages((p) => [
        ...p,
        { sender: "bot", answer: data.response, sources: data.sources, confidence: data.confidence },
      ]);

      // Save the message to the database
      const saveRes = await fetch(`${API_BASE}/api/conversations/${convId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          question,
          answer: data.response,
          sources: data.sources || [],
          confidence: data.confidence || 0.0,
        }),
      });

      if (saveRes.ok) {
        const savedMessage = await saveRes.json();
        setMessages((p) => {
          const newMessages = [...p];
          const lastMessage = newMessages[newMessages.length - 1];
          if (lastMessage.sender === "bot") {
            newMessages[newMessages.length - 1] = { ...lastMessage, message_id: savedMessage.message_id };
          }
          return newMessages;
        });
      }
    } else {
      // Handle error from /ask
      setMessages((p) => [
        ...p,
        { sender: "bot", answer: `Error: ${data.error || 'Failed to get response'}`, sources: [], confidence: 0.0 },
      ]);
    }

    loadConversations();
  };

  // ---------------- FILE UPLOAD ----------------
  const handleUpload = async () => {
    if (!file) return alert("Select a file first");
    const fd = new FormData();
    fd.append("file", file);

    const res = await fetch(`${API_BASE}/upload`, {
      method: "POST",
      credentials: "include",
      body: fd,
    });

    const data = await res.json();
    alert(data.message);
    setFile(null);
  };

  // ---------------- LOGOUT ----------------
  const handleLogout = async () => {
    await fetch(`${API_BASE}/logout`, { credentials: "include" });
    navigate("/");
  };

  // ---------------- DELETE CONVERSATION ----------------
  const handleDeleteConversation = async (conversationId) => {
    if (!confirm("Are you sure you want to delete this conversation?")) return;
    try {
      const res = await fetch(`${API_BASE}/api/conversations/${conversationId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        setConversations(prev => prev.filter(c => c.conversation_id !== conversationId));
        if (currentConversationId === conversationId) {
          setCurrentConversationId(null);
          setMessages([]);
        }
      } else {
        alert("Failed to delete conversation");
      }
    } catch (err) {
      console.error(err);
      alert("Error deleting conversation");
    }
  };

  // ---------------- MARK AS CORRECT ----------------
  const handleMarkCorrect = async (messageId) => {
    try {
      const res = await fetch(`${API_BASE}/api/messages/${messageId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ is_correct: true }),
      });
      if (res.ok) {
        setMessages(prev => prev.map(msg =>
          msg.message_id === messageId ? { ...msg, is_correct: true } : msg
        ));
      } else {
        alert("Failed to mark as correct");
      }
    } catch (err) {
      console.error(err);
      alert("Error marking as correct");
    }
  };

  // ---------------- EDIT MESSAGE ----------------
  const handleEditStart = (messageId, currentAnswer) => {
    setEditingMessageId(messageId);
    setEditAnswer(currentAnswer);
  };

  const handleSaveEdit = async () => {
    if (!editAnswer.trim()) return alert("Answer cannot be empty");
    try {
      const res = await fetch(`${API_BASE}/api/messages/${editingMessageId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ answer: editAnswer }),
      });
      if (res.ok) {
        setMessages(prev => prev.map(msg =>
          msg.message_id === editingMessageId ? { ...msg, answer: editAnswer } : msg
        ));
        setEditingMessageId(null);
        setEditAnswer("");
      } else {
        alert("Failed to save edit");
      }
    } catch (err) {
      console.error(err);
      alert("Error saving edit");
    }
  };

  const handleCancelEdit = () => {
    setEditingMessageId(null);
    setEditAnswer("");
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="dashboard-container">
      {/* HEADER */}
      <header className="dashboard-header">
        <div className="dashboard-logo">Ayurveda AI</div>
        <div className="header-actions">
          <button className="nav-btn" onClick={() => navigate("/kb")}>Knowledge Base</button>
          <button className="nav-btn" onClick={() => navigate("/excel")}>EXCEL Answers</button>
          <button className="nav-btn" onClick={() => navigate("/history")}>Validated Q & A</button>          
          <button className="login-btn" onClick={handleLogout}>Logout</button>
        </div>
      </header>

      <div className="dashboard-main">
        {/* SIDEBAR */}
        <aside className="chat-history">
          <button className="new-chat-btn" onClick={handleNewChat}>
            + New Chat
          </button>

          {conversations.map((c) => (
            <div
              key={c.conversation_id}
              className={`conversation-item ${currentConversationId === c.conversation_id ? "active" : ""}`}
            >
              <span
                className="conversation-title"
                onClick={() => loadConversation(c.conversation_id)}
              >
                {c.title}
              </span>

              <button
                className="delete-conv-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteConversation(c.conversation_id);
                }}
              >
                ✖
              </button>
            </div>
          ))}
        </aside>

        {/* CHAT AREA */}
        <section className="chat-area">
          <div className="messages">
            {/* Placeholder when no messages */}
            {messages.length === 0 && (
              <div className="chat-placeholder">
                💬 Start a conversation with Ayurveda AI...
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`message ${m.sender}`}>
                {m.sender === "user" ? m.question : (
                  <>
                    {editingMessageId === m.message_id ? (
                    <div className="bot-message-wrapper">
                      <div className="bot-avatar">🤖</div>

                      <div className="bot-message-block">
                        {/* Edit box styled same as original message */}
                        <textarea
                          className="edit-textarea"
                          value={editAnswer}
                          onChange={(e) => setEditAnswer(e.target.value)}
                          rows={4}
                        />
                        <div className="edit-buttons">
                          <button className="save-edit-btn" onClick={handleSaveEdit}>Save</button>
                          <button className="cancel-edit-btn" onClick={handleCancelEdit}>Cancel</button>
                        </div>
                      </div>
                    </div>
                    ) : (
                      <>
                        <div className="bot-message-wrapper">
                          {/* Robot avatar outside the message box */}
                          <div className="bot-avatar">🤖</div>

                          {/* Bot message block */}
                          <div className="bot-message-block">
                            <div className="bot-response">{m.answer}</div>

                            {/* Sources & Confidence */}
                            {(m.sources?.length > 0 || m.confidence !== undefined) && (
                              <div className="bot-meta">
                                {m.sources?.length > 0 && (
                                  <div>
                                    <strong>Sources:</strong> {m.sources.join(", ")}
                                  </div>
                                )}
                                {m.confidence !== undefined && (
                                  <div
                                    className={`confidence-label ${
                                      m.confidence >= 0.70
                                        ? "confidence-high"
                                        : m.confidence >= 0.35
                                        ? "confidence-medium"
                                        : "confidence-low"
                                    }`}
                                  >
                                    <strong>Confidence:</strong> {m.confidence.toFixed(2)}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="message-actions">
                          <button className="edit-btn" onClick={() => handleEditStart(m.message_id, m.answer)}>Edit</button>
                          {m.is_correct ? (
                            <div className="correct-label"><strong>Correct</strong></div>
                          ) : (
                            <button className="mark-correct-btn" onClick={() => handleMarkCorrect(m.message_id)}>Mark as Correct</button>
                          )}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* INPUT BAR */}
          <div className="input-bar">
            <input type="file" onChange={(e) => setFile(e.target.files[0])} />
            <button onClick={handleUpload}>Upload</button>

            <input
              className="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Type your message..."
            />
            <button className="send-btn" onClick={handleSend}>Send</button>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Dashboard;
