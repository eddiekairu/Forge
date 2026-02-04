import sqlite3
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
import os

# Get the path to our database
DB_PATH = os.path.join(os.path.dirname(__file__), 'data', 'forge_master.db')

def train_fraud_model():
    # 1. Load data from our SQL Ledger
    conn = sqlite3.connect(DB_PATH)
    df = pd.read_sql_query("SELECT amount, time_of_day, is_international, is_fraud FROM transactions", conn)
    conn.close()

    if df.empty:
        return None

    # 2. Features (The clues: Amount, Time, Int) and Target (The answer: Fraud)
    X = df[['amount', 'time_of_day', 'is_international']]
    y = df['is_fraud']

    # 3. Create the Model (RandomForest is great for fraud detection)
    model = RandomForestClassifier(n_estimators=100)
    model.fit(X, y) # This is the "Learning" part
    
    print("FORGE CORE: Neural Model Trained on SQL Ledger.")
    return model

# This function predicts if a NEW transaction is risky
def predict_risk(model, amount, time, is_int):
    # We turn the input into a DataFrame so the model doesn't complain about "feature names"
    X_new = pd.DataFrame([[amount, time, is_int]], 
                         columns=['amount', 'time_of_day', 'is_international'])
    
    prediction = model.predict(X_new)
    # probability gives us [not_fraud_%, fraud_%]
    probability = model.predict_proba(X_new)
    
    # We take probability[0][1] which is the specific chance of fraud
    return int(prediction[0]), float(probability[0][1])

