import React from "react";
import { useNavigate } from "react-router-dom";
import "./LandingPage.css";
import botImage from "./healthcare-bot.png";

const LandingPage = () => {
  const navigate = useNavigate();

  return (
    <div className="landing-container">
      <header className="header">
        <div className="logo">Ayurveda AI</div>
        <button className="login-btn" onClick={() => navigate("/login")}>
          Login
        </button>
      </header>

      <main className="hero">
        <div className="hero-left">
          <h1>
            Healthcare <br />
            Chatbot <span>Q&amp;A</span>
          </h1>
          <p>Get instant answers to your health questions using Ayurveda AI.</p>

          <button className="explore-btn" onClick={() => navigate("/login")}>
            Explore →
          </button>
        </div>

        <div className="hero-right">
          <img src={botImage} alt="Healthcare AI" />
        </div>
      </main>
    </div>
  );
};

export default LandingPage;
