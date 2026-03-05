import React, { useEffect, useState } from "react";
import "./KB.css";

const KB = () => {
  const [file, setFile] = useState(null);
  const [message, setMessage] = useState("");
  const [documents, setDocuments] = useState([]);
  const API_BASE = "http://localhost:5000";

  // ---------------- LOAD DOCUMENTS FROM DB ----------------
  const loadDocuments = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/documents`, {
        credentials: "include",
      });
      if (res.ok) {
        setDocuments(await res.json());
      }
    } catch (err) {
      console.error("Failed to load documents", err);
    }
  };

  // ---------------- UPLOAD & INDEX PDF ----------------
  const handleUpload = async () => {
    if (!file) return alert("Please select a PDF file");

    if (file.type !== "application/pdf") {
      return alert("Only PDF files are allowed");
    }

    const formData = new FormData();
    formData.append("file", file);

    try {
      // Show message immediately
      setMessage("Uploading and indexing... ⏳");

      const res = await fetch(`${API_BASE}/upload`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const data = await res.json();

      if (res.ok) {
        // Clear file input
        setFile(null);
        // Refresh document list after upload
        loadDocuments();
      } else {
        setMessage(data.error || "Upload failed ❌");
      }
    } catch (err) {
      setMessage("Server error ❌");
    }
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  return (
    <div className="kb-container">
      <h2>Knowledge Base</h2>

      {/* UPLOAD SECTION */}
      <div className="kb-upload">
        <input
          type="file"
          accept="application/pdf"
          onChange={(e) => setFile(e.target.files[0])}
        />
        <button onClick={handleUpload}>Upload & Index</button>
      </div>

      {message && <p className="kb-message">{message}</p>}

      {/* DOCUMENT TABLE */}
      <h3>Indexed Documents</h3>
      <table className="kb-table">
        <thead>
          <tr>
            <th>File Name</th>
            <th>Uploaded At</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {documents.length === 0 ? (
            <tr>
              <td colSpan="4">No documents indexed</td>
            </tr>
          ) : (
            documents.map((doc) => (
              <tr key={doc.id}>
                <td>{doc.filename}</td>
                <td>{doc.created_at}</td>
                <td>{doc.status}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export default KB;
