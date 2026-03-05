import chromadb
from chromadb.config import Settings
import os

# Ensure persist directory exists
persist_dir = "chroma_db"
os.makedirs(persist_dir, exist_ok=True)

client = chromadb.PersistentClient(path=persist_dir)

collection = client.get_or_create_collection("documents")
