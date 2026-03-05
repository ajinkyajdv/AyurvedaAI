import React from 'react';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage/LandingPage';
import LoginPage from './pages/LoginPage/LoginPage';
import Dashboard from "./pages/Dashboard/Dashboard";
import History from "./pages/History/History";
import KB from "./pages/KB/KB";
import Excel from "./pages/excel/excel";

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/kb" element={<KB />} />
        <Route path="/history" element={<History />} />
        <Route path="/excel" element={<Excel />} />
      </Routes>
    </Router>
  );
}

export default App;
