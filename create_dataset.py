import json
import os
import pandas as pd

# 1. Load the raw JSON file we created earlier
json_file_path = "mock_retail_banking_data.json"

if not os.path.exists(json_file_path):
    print(f"❌ Error: Could not find '{json_file_path}'. Make sure you ran mock_transactions.py first!")
    exit()

with open(json_file_path, "r") as f:
    raw_data = json.load(f)

# 2. Flatten the nested JSON structure into an Excel-friendly flat table
# This maps every single transaction line-item (approx 3,000+ rows for 100 customers) 
# into a row, while keeping the customer's personal details attached to it.
df_master_dataset = pd.json_normalize(
    raw_data, 
    record_path=["transactions"], 
    meta=["customer_id", "name", "declared_monthly_income", "target_loan_intent", "existing_monthly_emi"]
)

# 3. Reorder columns to make it look highly professional and readable
columns_order = [
    "customer_id", "name", "declared_monthly_income", "target_loan_intent", 
    "existing_monthly_emi", "tx_id", "date", "description", "category", "amount", "type"
]
df_master_dataset = df_master_dataset[columns_order]

# 4. Save to CSV and Excel formats
csv_filename = "retail_loan_raw_dataset.csv"
excel_filename = "retail_loan_raw_dataset.xlsx"

df_master_dataset.to_csv(csv_filename, index=False)

try:
    # Requires 'openpyxl' package: pip install openpyxl
    df_master_dataset.to_excel(excel_filename, index=False)
    print(f"📊 Excel file created successfully: {os.path.abspath(excel_filename)}")
except ImportError:
    print("⚠️  Tip: Run 'pip install openpyxl' to export to native .xlsx format as well.")

print(f"📝 CSV file created successfully: {os.path.abspath(csv_filename)}")
print(f"📈 Total transaction logs compiled into dataset: {df_master_dataset.shape[0]} rows.")