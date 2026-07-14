from flask import Flask, request, jsonify, session, send_file
from flask_cors import CORS
from flask_session import Session
from gtts import gTTS
import io
import re
import requests
import sqlite3
import bcrypt
import random
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

app = Flask(__name__)

app.config["SECRET_KEY"] = "ephyra_super_secret_cyber_key_9911"
app.config["SESSION_TYPE"] = "filesystem"
Session(app)

CORS(app, supports_credentials=True, resources={r"/*": {"origins": "*"}})

LANG_NAME_MAP = {
    "te": "Telugu", "hi": "Hindi", "ta": "Tamil", "kn": "Kannada", 
    "ml": "Malayalam", "mr": "Marathi", "gu": "Gujarati", "bn": "Bengali", 
    "pa": "Punjabi", "ur": "Urdu", "or": "Odia", "as": "Assamese", "en": "English"
}

OTP_SESSIONS = {}

SENDER_EMAIL = "ephyraapp@gmail.com"
SENDER_PASSWORD = "YOUR_16_LETTER_GOOGLE_APP_PASSWORD" 

def init_db():
    conn = sqlite3.connect("users.db")
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            email_id TEXT NOT NULL
        )
    ''')
    conn.commit()
    conn.close()

init_db()

def send_real_email(recipient_email, otp_code):
    try:
        msg = MIMEMultipart()
        msg['From'] = SENDER_EMAIL
        msg['To'] = recipient_email
        msg['Subject'] = "Ephyra - Password Reset Code"

        body = f"""Hello,

You requested a password reset for your Ephyra AI Platform account.
Your 4-digit recovery verification code is:

👉 {otp_code} 👈

Enter this code on the password recovery screen to set your new password.

Regards,
Ephyra System
"""
        msg.attach(MIMEText(body, 'plain'))

        server = smtplib.SMTP('smtp.gmail.com', 587)
        server.starttls() 
        server.login(SENDER_EMAIL, SENDER_PASSWORD)
        server.sendmail(SENDER_EMAIL, recipient_email, msg.as_string())
        server.quit()
        return True
    except Exception as e:
        print(f"❌ SMTP Email Sending Error: {str(e)}")
        return False

@app.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    username = data.get('username', '').strip().lower()
    password = data.get('password', '')
    email = data.get('email_id', '').strip().lower()

    if not username or not password or not email:
        return jsonify({'error': 'Username, password, and Email ID are required'}), 400
    
    if not re.match(r"[^@]+@[^@]+\.[^@]+", email):
        return jsonify({'error': 'Please enter a valid Gmail / Email address'}), 400

    hashed_pw = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    try:
        conn = sqlite3.connect("users.db")
        cursor = conn.cursor()
        cursor.execute("INSERT INTO users (username, password, email_id) VALUES (?, ?, ?)", (username, hashed_pw, email))
        conn.commit()
        conn.close()
        return jsonify({'success': 'Account created successfully! Please login.'})
    except sqlite3.IntegrityError:
        return jsonify({'error': 'Username already exists.'}), 400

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

@app.route('/forgot-password/request', methods=['POST'])
def request_email_otp():
    data = request.get_json() or {}
    username = data.get('username', '').strip().lower()
    email = data.get('email_id', '').strip().lower()

    if not username or not email:
        return jsonify({'error': 'Username and Email ID fields are required'}), 400

    conn = sqlite3.connect("users.db")
    cursor = conn.cursor()
    cursor.execute("SELECT email_id FROM users WHERE username = ?", (username,))
    row = cursor.fetchone()
    conn.close()

    if not row or row[0] != email:
        return jsonify({'error': 'Username or associated recovery email mismatch.'}), 400

    generated_otp = str(random.randint(1000, 9999))
    OTP_SESSIONS[email] = {"otp": generated_otp, "username": username}

    email_success = send_real_email(email, generated_otp)

    print("\n" + "="*50)
    print(f"📧 EPHYRA MAIL LOG")
    print(f"📩 Sent To: {email}")
    print(f"🔑 Code Generated: {generated_otp}")
    print(f"📡 Status: {'SENT SUCCESSFULLY' if email_success else 'TERMINAL ONLY (App Password Missing)'}")
    print("="*50 + "\n")

    return jsonify({'success': 'A 4-digit verification code has been sent to your recovery Gmail address!'})

@app.route('/forgot-password/verify', methods=['POST'])
def verify_email_otp_and_update():
    data = request.get_json() or {}
    email = data.get('email_id', '').strip().lower()
    entered_otp = data.get('otp', '').strip()
    new_password = data.get('new_password', '')

    if not email or not entered_otp or not new_password:
        return jsonify({'error': 'Email, 4-digit code, and new password are required'}), 400

    if email not in OTP_SESSIONS or OTP_SESSIONS[email]["otp"] != entered_otp:
        return jsonify({'error': 'Invalid 4-digit verification code.'}), 400

    username = OTP_SESSIONS[email]["username"]
    hashed_pw = bcrypt.hashpw(new_password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

    conn = sqlite3.connect("users.db")
    cursor = conn.cursor()
    cursor.execute("UPDATE users SET password = ? WHERE username = ?", (hashed_pw, username))
    conn.commit()
    conn.close()

    OTP_SESSIONS.pop(email, None)
    return jsonify({'success': 'Password updated successfully! You can now log in.'})

@app.route('/logout', methods=['POST'])
def logout():
    session.pop("user", None)
    return jsonify({'success': 'Logged out successfully'})

def get_google_transliteration(text, target_lang):
    if target_lang == "en":
        return text
    try:
        url = f"https://inputtools.google.com/request?text={text}&itc={target_lang}-t-i0-und&num=1&cp=0&cs=1&ie=utf-8&oe=utf-8&app=demopage"
        res = requests.get(url, timeout=4.0)
        res_data = res.json()
        if res_data[0] == "SUCCESS":
            return res_data[1][0][1][0]
    except Exception:
        pass
    return text

def analyze_linguistic_metrics(input_text, native_text, source_lang_code):
    orig_words = [w.strip(".,!?\"'()") for w in re.split(r'[\s.,!?]+', input_text) if w.strip()]
    native_words = [w.strip(".,!?\"'()") for w in re.split(r'[\s.,!?]+', native_text) if w.strip()]

    native_label = LANG_NAME_MAP.get(source_lang_code, "Native")

    if not orig_words:
        return {
            "language_usage": {"English": 0, native_label: 0},
            "regional_vector": [],
            "dominant_signature": "EMPTY INPUT"
        }

    regional_vector = []
    english_count = 0
    native_count = 0

    for idx, orig_word in enumerate(orig_words):
        if not orig_word:
            continue
        corresponding_native = native_words[idx] if idx < len(native_words) else orig_word
        
        if source_lang_code == "en":
            lang_tag = "ENG"
            english_count += 1
        else:
            is_pure_latin = bool(re.match(r"^[a-zA-Z]+$", orig_word))
            script_changed = orig_word != corresponding_native

            if is_pure_latin and not script_changed:
                lang_tag = "ENG"
                english_count += 1
            else:
                lang_tag = source_lang_code.upper()
                native_count += 1
            
        regional_vector.append([orig_word, lang_tag])

    total_words = len(regional_vector) or 1
    eng_pct = round((english_count / total_words) * 100)
    native_pct = round((native_count / total_words) * 100)

    language_usage = {}
    if source_lang_code == "en":
        language_usage["English"] = 100
    else:
        language_usage["English"] = eng_pct
        language_usage[native_label] = native_pct

    if source_lang_code == "en" or eng_pct == 100:
        dominant_signature = "PURE ENGLISH SIGNATURE"
    elif native_pct == 100:
        dominant_signature = f"PURE {native_label.upper()} SIGNATURE"
    elif eng_pct > native_pct:
        dominant_signature = f"DOMINANT LANGUAGE: ENGLISH ({eng_pct}%)"
    elif native_pct > eng_pct:
        dominant_signature = f"DOMINANT LANGUAGE: {native_label.upper()} ({native_pct}%)"
    else:
        dominant_signature = "BALANCED LINGUISTIC MIX"

    return {
        "language_usage": language_usage,
        "regional_vector": regional_vector,
        "dominant_signature": dominant_signature
    }

@app.route('/translate', methods=['POST'])
def translate_text():
    try:
        data = request.get_json() or {}
        text_to_translate = data.get('text', '').strip()
        source_lang = data.get('from', 'en')
        target_lang = data.get('to', 'en')

        if not text_to_translate:
            return jsonify({'error': 'No text provided'}), 400

        if text_to_translate == "ping":
            return jsonify({'success': 'pong'})

        has_native_chars = not re.match(r"^[a-zA-Z0-9\s.,!?\"'()]+$", text_to_translate)
        
        if has_native_chars or source_lang == "en":
            transliterated_script = text_to_translate
        else:
            transliterated_script = get_google_transliteration(text_to_translate, source_lang)

        metrics_payload = analyze_linguistic_metrics(text_to_translate, transliterated_script, source_lang)

        api_url = "https://api.mymemory.translated.net/get"
        payload = {
            'q': transliterated_script,
            'langpair': f"{source_lang}|{target_lang}"
        }

        response = requests.get(api_url, params=payload, timeout=5.0)
        translated_result = response.json().get('responseData', {}).get('translatedText', '').strip()

        if translated_result.lower() == transliterated_script.lower() and source_lang != target_lang:
            payload['langpair'] = f"autodetect|{target_lang}"
            alt_res = requests.get(api_url, params=payload, timeout=5.0)
            translated_result = alt_res.json().get('responseData', {}).get('translatedText', '').strip() or translated_result

        return jsonify({
            'transliteration': transliterated_script,
            'translation': translated_result,
            'metrics': metrics_payload
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/tts', methods=['GET'])
def text_to_speech():
    try:
        text_to_speak = request.args.get('text', '').strip()
        lang_code = request.args.get('lang', 'en').strip()
        if not text_to_speak:
            return "Missing speech text parameters", 400

        fp = io.BytesIO()
        tts = gTTS(text=text_to_speak, lang=lang_code, slow=False)
        tts.write_to_fp(fp)
        fp.seek(0)
        return send_file(fp, mimetype="audio/mp3")
    except Exception as e:
        return str(e), 500

if __name__ == '__main__':
    app.run(port=5000, debug=True)