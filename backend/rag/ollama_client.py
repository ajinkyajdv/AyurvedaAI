import requests
from typing import Optional

# Timeout settings
OLLAMA_TIMEOUT = 120  # 2 minutes for generation
OLLAMA_STATUS_TIMEOUT = 5  # 5 seconds for status check


def ask_ollama(prompt: str, timeout: int = OLLAMA_TIMEOUT) -> str:
    """
    Send prompt to Ollama and get response.
    
    Args:
        prompt: The prompt to send to Ollama
        timeout: Request timeout in seconds
        
    Returns:
        Generated response text
        
    Raises:
        requests.RequestException: If request fails
        ValueError: If response is invalid
    """
    try:
        response = requests.post(
            "http://localhost:11434/api/generate",
            json={
                "model": "llama3:latest",
                "prompt": prompt,
                "stream": False
            },
            timeout=timeout
        )
        response.raise_for_status()
        
        result = response.json()
        if "response" not in result:
            raise ValueError("Invalid response from Ollama: missing 'response' field")
        
        return result["response"]
    except requests.Timeout:
        raise requests.RequestException(f"Ollama request timed out after {timeout} seconds")
    except requests.RequestException as e:
        raise requests.RequestException(f"Failed to communicate with Ollama: {str(e)}")


def check_ollama_status() -> str:
    """
    Check if Ollama service is running.
    
    Returns:
        'running' if Ollama is available, 'not running' otherwise
    """
    try:
        response = requests.get(
            'http://localhost:11434/api/tags',
            timeout=OLLAMA_STATUS_TIMEOUT
        )
        return 'running' if response.status_code == 200 else 'not running'
    except Exception:
        return 'not running'
