import pyodbc
from config.config import DB_DRIVER, DB_SERVER, DB_NAME

def get_db_connection():
    return pyodbc.connect(
        f"DRIVER={{{DB_DRIVER}}};"
        f"SERVER={DB_SERVER};"
        f"DATABASE={DB_NAME};"
        "Trusted_Connection=yes"
    )
