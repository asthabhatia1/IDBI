import sys
import os
import shutil
import mimetypes

mimetypes.add_type('application/javascript', '.js')
mimetypes.add_type('text/css', '.css')

# Allow importing existing Python modules from the repo root
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

import json
import pandas as pd
from flask import Flask, jsonify, send_from_directory
from mock_transactions import generate_mock_customer_data
from intent_engine import run_scoring_engine

app = Flask(__name__)

TMP = '/tmp'


def data_path(filename):
    """Return /tmp path if a fresh copy exists there, else fall back to repo root."""
    tmp = os.path.join(TMP, filename)
    repo = os.path.join(ROOT, filename)
    return tmp if os.path.exists(tmp) else repo


# ── Static file serving ──────────────────────────────────────────────────────

@app.route('/')
def index():
    return send_from_directory(os.path.join(ROOT, 'public'), 'index.html')

@app.route('/<path:filename>')
def static_files(filename):
    return send_from_directory(os.path.join(ROOT, 'public'), filename)


# ── API: Leads pipeline ───────────────────────────────────────────────────────

@app.route('/api/leads')
def get_leads():
    csv_path = data_path('scored_lead_pipeline.csv')
    if not os.path.exists(csv_path):
        try:
            _run_scoring()
            csv_path = os.path.join(TMP, 'scored_lead_pipeline.csv')
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    try:
        df = pd.read_csv(csv_path)
        return jsonify({'status': 'success', 'count': len(df), 'leads': df.to_dict(orient='records')})
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── API: Customer detail ──────────────────────────────────────────────────────

@app.route('/api/customer/<customer_id>')
def get_customer(customer_id):
    json_path = data_path('mock_retail_banking_data.json')
    csv_path  = data_path('scored_lead_pipeline.csv')
    try:
        with open(json_path) as f:
            customers = json.load(f)
        customer_data = next((c for c in customers if c['customer_id'] == customer_id), None)
        if not customer_data:
            return jsonify({'error': f'Customer {customer_id} not found'}), 404
        scoring_details = {}
        if os.path.exists(csv_path):
            df  = pd.read_csv(csv_path)
            row = df[df['Customer_ID'] == customer_id]
            if not row.empty:
                scoring_details = {k: (None if pd.isna(v) else v)
                                   for k, v in row.iloc[0].to_dict().items()}
        return jsonify({'status': 'success',
                        'profile': {**customer_data, 'scoring': scoring_details}})
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── Shared scoring helper ─────────────────────────────────────────────────────

def _run_scoring():
    """Run the existing scoring engine; outputs to /tmp to satisfy read-only filesystem."""
    raw_src = data_path('retail_loan_raw_dataset.csv')
    raw_tmp = os.path.join(TMP, 'retail_loan_raw_dataset.csv')
    if not os.path.exists(raw_tmp):
        shutil.copy2(raw_src, raw_tmp)
    orig = os.getcwd()
    os.chdir(TMP)
    try:
        run_scoring_engine(csv_path=raw_tmp)
    finally:
        os.chdir(orig)


# ── API: Run scoring engine ───────────────────────────────────────────────────

@app.route('/api/run-scoring', methods=['POST'])
def trigger_scoring():
    try:
        _run_scoring()
        return jsonify({'status': 'success', 'message': 'Scoring engine completed.'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ── API: Regenerate mock data + rescore ───────────────────────────────────────

@app.route('/api/regenerate-data', methods=['POST'])
def trigger_regeneration():
    try:
        data = generate_mock_customer_data(100)
        with open(os.path.join(TMP, 'mock_retail_banking_data.json'), 'w') as f:
            json.dump(data, f)
        df = pd.json_normalize(
            data, record_path=['transactions'],
            meta=['customer_id', 'name', 'declared_monthly_income',
                  'target_loan_intent', 'existing_monthly_emi']
        )
        cols = ['customer_id', 'name', 'declared_monthly_income', 'target_loan_intent',
                'existing_monthly_emi', 'tx_id', 'date', 'description', 'category', 'amount', 'type']
        df[cols].to_csv(os.path.join(TMP, 'retail_loan_raw_dataset.csv'), index=False)
        _run_scoring()
        return jsonify({'status': 'success', 'message': 'Data regenerated and rescored.'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500
