# app.py
from flask import Flask
from flask_login import LoginManager
from flask_cors import CORS
import pyodbc

from routes.auth_routes import auth_bp
from routes.upload_routes import upload_bp
from routes.document_routes import document_bp
#from routes.chat_routes import chat_bp
from routes.rag_chat_routes import rag_chat_bp          # RAG-based chat
from routes.chat_history_routes import chat_history_bp  # Chat history management

from rag.ollama_client import check_ollama_status
from models.user import User
from config.config import DB_DRIVER, DB_SERVER, DB_NAME

app = Flask(__name__)
app.secret_key = "secret123"

CORS(app, supports_credentials=True)

# ---------------- DB CONNECTION ----------------
def get_db_connection():
    return pyodbc.connect(
        f"DRIVER={{{DB_DRIVER}}};"
        f"SERVER={DB_SERVER};"
        f"DATABASE={DB_NAME};"
        "Trusted_Connection=yes"
    )

app.get_db_connection = get_db_connection

# ---------------- LOGIN MANAGER ----------------
login_manager = LoginManager()
login_manager.init_app(app)

# ---------------- USER LOADER ----------------
@login_manager.user_loader
def load_user(user_id):
    conn = app.get_db_connection()
    user = User.get_by_id(user_id, conn)
    conn.close()
    return user

# ---------------- REGISTER BLUEPRINTS ----------------
app.register_blueprint(auth_bp)
app.register_blueprint(upload_bp)
app.register_blueprint(document_bp, url_prefix="/api")
app.register_blueprint(rag_chat_bp)
app.register_blueprint(chat_history_bp)

# ---------------- ROUTES ----------------
@app.route("/")
def home():
    return "Ayurveda AI Backend Running"

@app.route("/health")
def health():
    ollama_status = check_ollama_status()
    return {
        "backend": "running",
        "ollama": ollama_status
    }

if __name__ == "__main__":
    app.run(debug=False, use_reloader=False)

