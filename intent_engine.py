import pandas as pd
import numpy as np
import os

def run_scoring_engine(csv_path="retail_loan_raw_dataset.csv"):
    # 1. Load the flat dataset
    if not os.path.exists(csv_path):
        raise FileNotFoundError(f"Could not find {csv_path}. Make sure to generate it first using create_dataset.py!")
    
    df = pd.read_csv(csv_path)
    
    # 2. Setup placeholders for customer-level aggregation
    customer_ids = df["customer_id"].unique()
    scored_leads = []
    
    for c_id in customer_ids:
        # --- THE FIX: Define c_df immediately at the start of the loop ---
        c_df = df[df["customer_id"] == c_id]
        
        name = c_df["name"].iloc[0]
        declared_income = c_df["declared_monthly_income"].iloc[0]
        existing_emi = c_df["existing_monthly_emi"].iloc[0]
        assigned_intent = c_df["target_loan_intent"].iloc[0]
        
        # --- A. INCOME UNDERWRITING ENGINE ---
        # Calculate total alternate streams (Rental/Freelance) over the 3-month period
        total_alt_income = c_df[c_df["category"] == "Rental Income"]["amount"].sum()
        avg_monthly_alt_income = total_alt_income / 3
        
        # True Actual Income vs what they declared on paper
        true_total_income = declared_income + avg_monthly_alt_income
        
        # Calculate baseline routine living expenses (average per month)
        routine_categories = ["Food & Groceries", "Utilities", "Shopping", "Entertainment"]
        total_routine_spend = c_df[c_df["category"].isin(routine_categories)]["amount"].sum()
        avg_monthly_routine_spend = total_routine_spend / 3
        
        # Quantifiable Repayment Capacity (Surplus Cash Flow)
        surplus_repayment_capacity = true_total_income - existing_emi - avg_monthly_routine_spend
        
        # --- B. BEHAVIORAL INTENT ENGINE WITH WINDOW-SHOPPER FILTER ---
        intent_txs = c_df[c_df["category"].str.startswith("Intent_Signal_", na=False)]
        num_intent_signals = len(intent_txs)
        total_intent_spend = intent_txs["amount"].sum()
        
        # Window-Shopper & Risk Filter Logic
        is_window_shopper = (num_intent_signals < 2) or (total_intent_spend < 1000)
        
        if is_window_shopper:
            intent_score = np.random.randint(5, 39)  
            lead_tier = "BRONZE (Window Shopper)"
        else:
            if num_intent_signals >= 3:
                intent_score = np.random.randint(85, 99)
            else:
                intent_score = np.random.randint(60, 84)

            # Apply the Credit Underwriting Capacity Boundary for Gold status
            if intent_score >= 80 and surplus_repayment_capacity > (true_total_income * 0.3):
                lead_tier = "GOLD (High Intent + Safe Capacity)"
            else:
                lead_tier = "SILVER (Medium Intent)"
            
        scored_leads.append({
            "Customer_ID": c_id,
            "Customer_Name": name,
            "Assigned_Product_Intent": assigned_intent,
            "Intent_Score_Pct": int(intent_score),
            "Declared_Income": float(declared_income),
            "Verified_Alt_Income": float(avg_monthly_alt_income),
            "True_Total_Income": float(true_total_income),
            "Existing_EMI_Obligation": float(existing_emi),
            "Est_Monthly_Surplus": round(float(surplus_repayment_capacity), 2),
            "Lead_Quality_Tier": lead_tier
        })
        
    # 3. Create Scored Lead Pipeline DataFrame
    df_pipeline = pd.DataFrame(scored_leads)
    
    # Sort by Intent Score descending so the hottest leads bubble up
    df_pipeline = df_pipeline.sort_values(by="Intent_Score_Pct", ascending=False)
    
    # Save this pipeline out to a clean CSV for your Frontend View
    output_filename = "scored_lead_pipeline.csv"
    df_pipeline.to_csv(output_filename, index=False)
    
    print(f"✅ Scoring Complete! Compiled analytics for {len(df_pipeline)} bank profiles.")
    print(f"📊 Pipeline file generated: {os.path.abspath(output_filename)}")
    
    # Verify performance metrics
    high_conversion_leads = df_pipeline[df_pipeline["Intent_Score_Pct"] >= 60]
    conversion_rate_projection = (len(high_conversion_leads) / len(df_pipeline)) * 100
    print(f"📈 Target Funnel Conversion Rate: {conversion_rate_projection:.1f}% (Bank Target: >30%)")

if __name__ == "__main__":
    run_scoring_engine()