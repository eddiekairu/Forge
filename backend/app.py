import sqlite3
from flask import Flask, jsonify, request
from flask_cors import CORS
import os
import pandas as pd
from openai import OpenAI
from dotenv import load_dotenv

# Import the Forge Neural Engine functions
from ml_engine import train_fraud_model, predict_risk

# 1. SETUP & SECURITY
load_dotenv()
# Initialize OpenAI (Client exists even if credits are 0)
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

app = Flask(__name__)
CORS(app)

DB_PATH = os.path.join(os.path.dirname(__file__), 'data', 'forge_master.db')

# 2. DATABASE INITIALIZATION
def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # 1. CREATE TABLES
    cursor.execute('''CREATE TABLE IF NOT EXISTS assets 
                      (id INTEGER PRIMARY KEY, name TEXT, location TEXT, status TEXT, lat REAL, lon REAL)''')
    cursor.execute('''CREATE TABLE IF NOT EXISTS transactions 
                      (id INTEGER PRIMARY KEY, sender TEXT, amount REAL, 
                       time_of_day INTEGER, is_international INTEGER, is_fraud INTEGER)''')
    
    # 2. SEED ASSETS (This fixes the blank Object Explorer)
    cursor.execute("SELECT count(*) FROM assets")
    if cursor.fetchone()[0] == 0:
        assets_seed = [
            ('Kairu Logistics', 'Nairobi', 'Active', -1.286, 36.817),
            ('Mombasa Port Hub', 'Mombasa', 'Active', -4.043, 39.668),
            ('Lamu Link', 'Lamu', 'High-Risk', -2.271, 40.902)
        ]
        cursor.executemany("INSERT INTO assets (name, location, status, lat, lon) VALUES (?, ?, ?, ?, ?)", assets_seed)

    # 3. SEED TRANSACTIONS
    cursor.execute("SELECT count(*) FROM transactions")
    if cursor.fetchone()[0] == 0:
        tx_seed = [
            ('Kairu', 500.0, 14, 0, 0),    
            ('Unknown_Node', 95000.0, 3, 1, 1), 
            ('Bakari', 1200.0, 10, 0, 0)
        ]
        cursor.executemany("INSERT INTO transactions (sender, amount, time_of_day, is_international, is_fraud) VALUES (?, ?, ?, ?, ?)", tx_seed)
        
    conn.commit()
    conn.close()
    print("FORGE CORE: SQL Master Seeded.")

# 3. STARTUP SEQUENCE (The "Forge Heartbeat")
init_db()
# Train the Local Neural Engine on startup
forge_model = train_fraud_model()

# 4. API ROUTES

@app.route('/api/preview-data', methods=['GET'])
def preview_data():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM assets")
    data = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify({"status": "success", "data": data})
@app.route('/api/transactions', methods=['GET'])
def get_transactions():
    try:
        global forge_model
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM transactions")
        rows = [dict(row) for row in cursor.fetchall()]
        
        for row in rows:
            # If the model failed to train, we skip the prediction to prevent a crash
            if forge_model:
                is_fraud, prob_list = predict_risk(forge_model, row['amount'], row['time_of_day'], row['is_international'])
                # SCALAR FIX: Ensure we get the float value correctly
                fraud_chance = float(prob_list)
                row['ml_risk_score'] = round(fraud_chance * 100, 2)
                row['ml_verdict'] = "FRAUD" if is_fraud == 1 else "SECURE"
            else:
                row['ml_risk_score'] = 0
                row['ml_verdict'] = "UNVERIFIED"

        conn.close()
        return jsonify({"status": "success", "data": rows})
    except Exception as e:
        print(f"PIPELINE_ERROR: {str(e)}")
        return jsonify({"status": "error", "message": str(e)})

@app.route('/api/ai-investigate', methods=['POST'])
def ai_investigate():
    try:
        asset_id = request.json.get('id')
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM assets WHERE id = ?", (asset_id,))
        asset = dict(cursor.fetchone())
        conn.close()

        # Try Cloud AI (OpenAI) first, fallback to Local Logic if credits are empty
        try:
            prompt = f"Analyze risk for {asset['name']} in {asset['location']}. Status: {asset['status']}."
            response = client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[{"role": "user", "content": prompt}]
            )
            analysis = response.choices.message.content
        except Exception:
            if asset['status'] == 'High-Risk':
                analysis = f"[OFFLINE MODE] Forge Neural Engine detected anomalous behavior for {asset['name']}. Strategic intervention recommended."
            else:
                analysis = f"[OFFLINE MODE] {asset['name']} is verified secure."

        return jsonify({"status": "success", "analysis": analysis})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)})

@app.route('/api/add-asset', methods=['POST'])
def add_asset():
    try:
        new_data = request.json
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("INSERT INTO assets (name, location, status, lat, lon) VALUES (?, ?, ?, ?, ?)",
                       (new_data['name'], new_data['location'], new_data['status'], new_data['lat'], new_data['lon']))
        conn.commit()
        conn.close()
        return jsonify({"status": "success"})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)})

@app.route('/api/alerts', methods=['GET'])
def get_alerts():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM assets WHERE status = 'High-Risk'")
    data = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify({"status": "success", "alerts": data})

@app.route('/api/chat', methods=['POST'])
def forge_chat():
    query = request.json.get('query', '').lower()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    if "risk" in query:
        cursor.execute("SELECT * FROM assets WHERE status = 'High-Risk'")
        msg = "Filtering for high-risk entities."
    elif "nairobi" in query:
        cursor.execute("SELECT * FROM assets WHERE location = 'Nairobi'")
        msg = "Locating Nairobi-based assets."
    else:
        cursor.execute("SELECT * FROM assets")
        msg = "Displaying all synchronized assets."
        
    data = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify({"status": "success", "answer": msg, "data": data})
@app.route('/api/ontology/search', methods=['GET'])
def ontology_search():
    query = request.args.get('q', '').lower()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    # Search Assets (Semantic Objects)
    cursor.execute("SELECT * FROM assets WHERE name LIKE ? OR location LIKE ?", (f'%{query}%', f'%{query}%'))
    assets = [dict(row) for row in cursor.fetchall()]

    # Search Transactions (Linked Events)
    cursor.execute("SELECT * FROM transactions WHERE sender LIKE ?", (f'%{query}%',))
    transactions = [dict(row) for row in cursor.fetchall()]
    
    conn.close()
    return jsonify({
        "status": "success",
        "results": {
            "objects": assets,
            "events": transactions
        }
    })
@app.route('/api/ontology/explore', methods=['GET'])
def ontology_explore():
    # We search for a name, e.g., 'Kairu'
    target = request.args.get('target', '')
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    # 1. Find the Object (The Asset)
    cursor.execute("SELECT * FROM assets WHERE name LIKE ?", (f'%{target}%',))
    obj = [dict(row) for row in cursor.fetchall()]

    # 2. Find Linked Events (The Transactions)
    # This is the "Link" part of the Ontology
    cursor.execute("SELECT * FROM transactions WHERE sender LIKE ?", (f'%{target}%',))
    events = [dict(row) for row in cursor.fetchall()]
    
    conn.close()
    return jsonify({
        "status": "success",
        "object": obj[0] if obj else None,
        "linked_events": events
    })
import pandas as pd # Ensure pandas is imported

@app.route('/api/lakehouse/archive', methods=['POST'])
def archive_to_parquet():
    try:
        conn = sqlite3.connect(DB_PATH)
        # Pull all transactions to archive them
        df = pd.read_sql_query("SELECT * FROM transactions", conn)
        conn.close()
        
        # Save as a Lakehouse Parquet file
        parquet_file = os.path.join(os.path.dirname(DB_PATH), 'transaction_lake.parquet')
        df.to_parquet(parquet_file, engine='pyarrow')
        
        return jsonify({"status": "success", "message": f"Archived {len(df)} rows to Lakehouse."})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)})
import requests

@app.route('/api/ingest/agent', methods=['POST'])
def run_market_agent():
    try:
        # SIMULATING INGEST: Fetching dummy market data (Exchange rates/News)
        # In a real build, this connects to SAP, IoT, or CBK API
        response = requests.get("https://api.exchangerate-api.com")
        market_data = response.json()
        kes_rate = market_data['rates']['KES']
        
        # LOGGING THE INGEST IN THE LEDGER
        add_log_to_db(f"AGENT_ALPHA: Ingested KES Exchange Rate: {kes_rate}")
        
        return jsonify({
            "status": "success", 
            "message": f"Data Agent Synchronized. Current USD/KES: {kes_rate}",
            "rate": kes_rate
        })
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)})

# Simple helper for internal logging
def add_log_to_db(msg):
    print(f"[LOG] {msg}") # We can later save this to a 'logs' table


if __name__ == '__main__':
    app.run(debug=True, port=5001, host='0.0.0.0')
