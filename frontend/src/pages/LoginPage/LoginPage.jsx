import React, { useState } from "react";
import { useNavigate } from "react-router-dom"; // <--- import this
import "./LoginPage.css";

const LoginPage = () => {
  const [isSignup, setIsSignup] = useState(false);
  const navigate = useNavigate(); // <--- initialize

  const handleSubmit = async (e) => {
    e.preventDefault();

    const email = e.target.email.value;
    const password = e.target.password.value;

    if (isSignup) {
      const name = e.target.name.value;

      try {
        const response = await fetch("http://localhost:5000/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        });

        const data = await response.json();
        alert(data.message);
        if (response.ok) setIsSignup(false); // switch to login
      } catch (error) {
        console.error("Error:", error);
        alert("Something went wrong!");
      }
    } else {
      try {
        const response = await fetch("http://localhost:5000/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
          credentials: "include", // important for session
        });

        const data = await response.json();
        if (response.ok) {
          alert(data.message);
          navigate("/dashboard"); // <--- redirect to dashboard
        } else {
          alert(data.message);
        }
      } catch (error) {
        console.error("Error:", error);
        alert("Something went wrong!");
      }
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <h2>{isSignup ? "Create Account" : "Welcome Back"}</h2>
        <p>
          {isSignup
            ? "Register to start using Ayurveda AI"
            : "Login to continue to Ayurveda AI"}
        </p>

        <form onSubmit={handleSubmit}>
          {isSignup && (
            <div className="input-group">
              <label>Full Name</label>
              <input type="text" name="name" placeholder="Enter your name" required />
            </div>
          )}

          <div className="input-group">
            <label>Email</label>
            <input type="email" name="email" placeholder="Enter your email" required />
          </div>

          <div className="input-group">
            <label>Password</label>
            <input type="password" name="password" placeholder="Enter your password" required />
          </div>

          {isSignup && (
            <div className="input-group">
              <label>Confirm Password</label>
              <input type="password" name="confirmPassword" placeholder="Confirm your password" required />
            </div>
          )}

          <button type="submit" className="login-submit">
            {isSignup ? "Sign Up" : "Login"}
          </button>
        </form>

        <div className="login-footer">
          {isSignup ? (
            <>
              Already have an account?
              <span onClick={() => setIsSignup(false)}> Login</span>
            </>
          ) : (
            <>
              Don’t have an account?
              <span onClick={() => setIsSignup(true)}> Sign Up</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
