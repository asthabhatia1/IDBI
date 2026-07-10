import json
import pandas as pd

# 1. Load the generated JSON file
with open("mock_retail_banking_data.json", "r") as f:
    raw_data = json.load(f)

# 2. Extract key metrics for each customer profile
profile_summaries = []
for customer in raw_data:
    txs = customer["transactions"]
    
    # Calculate behavioral metrics using transaction flags
    has_home_intent = any(t["category"] == "Intent_Signal_Home" for t in txs)
    has_auto_intent = any(t["category"] == "Intent_Signal_Auto" for t in txs)
    has_personal_intent = any(t["category"] == "Intent_Signal_Personal" for t in txs)
    has_mortgage_intent = any(t["category"] == "Intent_Signal_Mortgage" for t in txs)
    
    # Calculate actual alternate streams (e.g., total rental income detected)
    detected_rental_income = sum(t["amount"] for t in txs if t["category"] == "Rental Income")
    # Average monthly alternate stream (since data spans 3 months)
    avg_monthly_rental = detected_rental_income / 3 
    
    profile_summaries.append({
        "Customer_ID": customer["customer_id"],
        "Name": customer["name"],
        "Declared_Income": customer["declared_monthly_income"],
        "Detected_Rental_Income": avg_monthly_rental,
        "Total_Actual_Income": customer["declared_monthly_income"] + avg_monthly_rental,
        "Existing_EMI": customer["existing_monthly_emi"],
        "Assigned_Intent": customer["target_loan_intent"],
        "Triggered_Home_Signals": has_home_intent,
        "Triggered_Auto_Signals": has_auto_intent,
        "Triggered_Personal_Signals": has_personal_intent,
        "Triggered_Mortgage_Signals": has_mortgage_intent
    })

# 3. Create the profile dataframe
df_profiles = pd.DataFrame(profile_summaries)

# View the first few records
print("--- Customer Profiles Summary ---")
print(df_profiles.head())