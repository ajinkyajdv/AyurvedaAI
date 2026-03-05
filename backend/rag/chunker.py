from langchain.text_splitter import RecursiveCharacterTextSplitter
from transformers import AutoTokenizer

# Lazy load tokenizer (only load when needed)
_tokenizer = None


def _get_tokenizer():
    """Lazy load tokenizer on first use."""
    global _tokenizer
    if _tokenizer is None:
        _tokenizer = AutoTokenizer.from_pretrained(
            "sentence-transformers/all-MiniLM-L6-v2"
        )
    return _tokenizer


def chunk_text(text: str):
    """
    Split text into chunks using RecursiveCharacterTextSplitter.
    
    Args:
        text: Text to chunk
        
    Returns:
        List of text chunks
    """
    if not text or not text.strip():
        return []
    
    tokenizer = _get_tokenizer()
    splitter = RecursiveCharacterTextSplitter.from_huggingface_tokenizer(
        tokenizer=tokenizer,
        chunk_size=500,
        chunk_overlap=50
    )
    return splitter.split_text(text)