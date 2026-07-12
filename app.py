import sys
import mimetypes
mimetypes.add_type('application/javascript', '.js')
mimetypes.add_type('text/css', '.css')

try:
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')
except AttributeError:
    pass

import os
import json
import pandas as pd
from flask import Flask, jsonify, request, send_from_directory
from mock_transactions import generate_mock_customer_data
from intent_engine import run_scoring_engine

app = Flask(__name__, static_folder='static', static_url_path='/static')

# Serve index.html from static folder
@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')

# Get all scored leads from the CSV pipeline
@app.route('/api/leads', methods=['GET'])
def get_leads():
    csv_path = "scored_lead_pipeline.csv"
    if not os.path.exists(csv_path):
        # If it doesn't exist, run scoring engine to generate it
        try:
            run_scoring_engine()
        except Exception as e:
            return jsonify({"error": f"Scoring engine pipeline could not be initialized: {str(e)}"}), 500
            
    try:
        df = pd.read_csv(csv_path)
        # Convert numeric values to standard float/int for JSON compliance
        leads = df.to_dict(orient='records')
        return jsonify({
            "status": "success",
            "count": len(leads),
            "leads": leads
        })
    except Exception as e:
        return jsonify({"error": f"Failed to read scored lead pipeline: {str(e)}"}), 500

# Get detailed customer profile and merged lead score information
@app.route('/api/customer/<customer_id>', methods=['GET'])
def get_customer(customer_id):
    json_path = "mock_retail_banking_data.json"
    csv_path = "scored_lead_pipeline.csv"
    
    if not os.path.exists(json_path):
        return jsonify({"error": "Mock data file not found. Please regenerate data first."}), 404
        
    try:
        # Load transaction data
        with open(json_path, 'r') as f:
            customers = json.load(f)
            
        customer_data = next((c for c in customers if c['customer_id'] == customer_id), None)
        if not customer_data:
            return jsonify({"error": f"Customer ID {customer_id} not found in database."}), 404
            
        # Try to find their score details in the pipeline CSV to enrich the response
        scoring_details = {}
        if os.path.exists(csv_path):
            df = pd.read_csv(csv_path)
            cust_row = df[df['Customer_ID'] == customer_id]
            if not cust_row.empty:
                scoring_details = cust_row.iloc[0].to_dict()
                # Clean up NaN / INF if any
                for key, val in scoring_details.items():
                    if pd.isna(val):
                        scoring_details[key] = None
        
        # Merge basic metrics, scores, and transaction history
        enriched_profile = {
            "customer_id": customer_data["customer_id"],
            "name": customer_data["name"],
            "declared_monthly_income": customer_data["declared_monthly_income"],
            "target_loan_intent": customer_data["target_loan_intent"],
            "existing_monthly_emi": customer_data["existing_monthly_emi"],
            "transactions": customer_data["transactions"],
            "scoring": scoring_details
        }
        
        return jsonify({
            "status": "success",
            "profile": enriched_profile
        })
    except Exception as e:
        return jsonify({"error": f"Failed to retrieve customer: {str(e)}"}), 500

# Re-run scoring engine on the existing raw dataset CSV
@app.route('/api/run-scoring', methods=['POST'])
def trigger_scoring():
    csv_path = "retail_loan_raw_dataset.csv"
    if not os.path.exists(csv_path):
        return jsonify({"error": "Raw transaction dataset csv does not exist. Please generate/regenerate first."}), 400
    try:
        run_scoring_engine(csv_path=csv_path)
        return jsonify({
            "status": "success",
            "message": "Scoring engine completed successfully."
        })
    except Exception as e:
        return jsonify({"error": f"Scoring engine failure: {str(e)}"}), 500

# Regenerate mock transactions, recreate the raw CSV dataset, and rebuild the pipeline
@app.route('/api/regenerate-data', methods=['POST'])
def trigger_regeneration():
    try:
        # 1. Generate new transactions for 100 customers
        data = generate_mock_customer_data(100)
        with open("mock_retail_banking_data.json", "w") as f:
            json.dump(data, f, indent=4)
            
        # 2. Flatten to raw CSV dataset (mirroring create_dataset.py logic)
        df_master_dataset = pd.json_normalize(
            data, 
            record_path=["transactions"], 
            meta=["customer_id", "name", "declared_monthly_income", "target_loan_intent", "existing_monthly_emi"]
        )
        columns_order = [
            "customer_id", "name", "declared_monthly_income", "target_loan_intent", 
            "existing_monthly_emi", "tx_id", "date", "description", "category", "amount", "type"
        ]
        df_master_dataset = df_master_dataset[columns_order]
        df_master_dataset.to_csv("retail_loan_raw_dataset.csv", index=False)
        
        try:
            df_master_dataset.to_excel("retail_loan_raw_dataset.xlsx", index=False)
        except Exception:
            pass # Keep going if Excel package issue
            
        # 3. Run scoring engine
        run_scoring_engine()
        
        return jsonify({
            "status": "success",
            "message": "Successfully regenerated mock transactions, updated flat dataset, and re-scored all profiles."
        })
    except Exception as e:
        return jsonify({"error": f"Data regeneration pipeline failure: {str(e)}"}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
