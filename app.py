from flask import Flask, request, jsonify, session
from flask_cors import CORS
from flask_session import Session
import requests
import sqlite3
import bcrypt

# Initialize the Flask application server
app = Flask(__name__)

# Configure Secure Server-Side Sessions
app.config["SECRET_KEY"] = "ephyra_super_secret_cyber_key_9911"
app.config["SESSION_TYPE"] = "filesystem"
Session(app)

# Enable Cross-Origin Resource Sharing (CORS) with support for credentials/cookies
CORS(app, supports_credentials=True)

def init_db():
    """Initializes the SQLite Database file for user registration."""
    conn = sqlite3.connect("users.db")
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    ''')
    conn.commit()
    conn.close()

init_db()

@app.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    username = data.get('username', '').strip().lower()
    password = data.get('password', '')

    if not username or not password:
        return jsonify({'error': 'Username and password are required'}), 400

    # Securely hash the password string before database writing
    hashed_pw = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

    try:
        conn = sqlite3.connect("users.db")
        cursor = conn.cursor()
        cursor.execute("INSERT INTO users (username, password) VALUES (?, ?)", (username, hashed_pw))
        conn.commit()
        conn.close()
        return jsonify({'success': 'Account created successfully! Please login.'})
    except sqlite3.IntegrityError:
        return jsonify({'error': 'Username already exists. Choose another one.'}), 400

@app.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    username = data.get('username', '').strip().lower()
    password = data.get('password', '')

    conn = sqlite3.connect("users.db")
    cursor = conn.cursor()
    cursor.execute("SELECT password FROM users WHERE username = ?", (username,))
    row = cursor.fetchone()
    conn.close()

    if row and bcrypt.checkpw(password.encode('utf-8'), row[0].encode('utf-8')):
        session["user"] = username
        return jsonify({'success': 'Logged in successfully', 'username': username})
    
    return jsonify({'error': 'Invalid username or password'}), 401

@app.route('/logout', methods=['POST'])
def logout():
    session.pop("user", None)
    return jsonify({'success': 'Logged out successfully'})

def transliterate_text(text, lang_code):
    """Converts romanized characters into corresponding native language scripts."""
    if lang_code == "en":
        return text
        
    mapping = {
        "te": "te-t-i0-und",  # Telugu
        "hi": "hi-t-i0-und",  # Hindi
        "ta": "ta-t-i0-und",  # Tamil
        "kn": "kn-t-i0-und",  # Kannada
        "ml": "ml-t-i0-und",  # Malayalam
        "mr": "mr-t-i0-und",  # Marathi
        "gu": "gu-t-i0-und",  # Gujarati
        "bn": "bn-t-i0-und",  # Bengali
        "pa": "pa-t-i0-und",  # Punjabi
        "ur": "ur-t-i0-und",  # Urdu
        "or": "or-t-i0-und",  # Odia
        "as": "as-t-i0-und"   # Assamese
    }
    
    target_input_tool = mapping.get(lang_code)
    if not target_input_tool:
        return text

    try:
        url = f"https://inputtools.google.com/request?text={text}&itc={target_input_tool}&num=1"
        res = requests.get(url, timeout=5)
        res_data = res.json()
        if res_data[0] == "SUCCESS":
            return res_data[1][0][1][0]
    except Exception:
        pass
    return text

@app.route('/translate', methods=['POST'])
def translate_text():
    try:
        data = request.get_json()
        text_to_translate = data.get('text')
        source_lang = data.get('from')
        target_lang = data.get('to')

        if not text_to_translate:
            return jsonify({'error': 'No text provided'}), 400

        # Step 1: Phonetic roman mapping translation engine check
        native_text = transliterate_text(text_to_translate, source_lang)

        # Step 2: Query translation API
        api_url = "https://api.mymemory.translated.net/get"
        payload = {
            'q': native_text,
            'langpair': f"{source_lang}|{target_lang}"
        }

        response = requests.get(api_url, params=payload)
        response_data = response.json()

        translated_result = response_data.get('responseData', {}).get('translatedText')

        return jsonify({
            'translation': translated_result,
            'transliterated_input': native_text
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(port=5000, debug=True)