import json
import random
import os
from datetime import datetime, timedelta

def generate_mock_customer_data(num_customers=100):
    """
    Generates a scaled dataset of 100+ distinct banking customers 
    with transactional histories reflecting true income streams, 
    debt commitments, and varying degrees of borrowing intent signals.
    """
    
    first_names = ["Aarav", "Priya", "Rohan", "Sneha", "Amit", "Ananya", "Vikram", "Meera", 
                   "Rahul", "Aditi", "Raj", "Kavya", "Arjun", "Riya", "Yash", "Diya", 
                   "Siddharth", "Isha", "Gaurav", "Pooja", "Varun", "Neha", "Karan", "Tanvi"]
    last_names = ["Sharma", "Patel", "Das", "Kulkarni", "Verma", "Rao", "Singh", "Nair", 
                  "Joshi", "Mehta", "Kumar", "Gupta", "Mishra", "Choudhury", "Reddy", "Pillai", 
                  "Sen", "Bose", "Jadhav", "Bhat"]
    
    loan_types = ["Personal Loan", "Home Loan", "Auto Loan", "Mortgage Loan"]
    categories = ["Food & Groceries", "Utilities", "Investment", "Shopping", "Entertainment"]
    
    customers_dataset = []

    for idx in range(num_customers):
        customer_id = f"CUST_{1000 + idx}"
        name = f"{random.choice(first_names)} {random.choice(last_names)}"
        
        primary_intent = random.choice(loan_types)
        declared_monthly_income = random.randint(40000, 250000)
        
        transactions = []
        start_date = datetime.now() - timedelta(days=90) # Last 90 days of banking files

        # --- 1. INCOME INFLOWS ---
        for m in range(3):
            tx_date = start_date + timedelta(days=m*30)
            transactions.append({
                "tx_id": f"TX_INC_{customer_id}_{m}",
                "date": (tx_date.replace(day=1)).strftime("%Y-%m-%d"),
                "description": f"CORP_SALARY_TRANSFER_REF_{random.randint(10000,99999)}",
                "category": "Salary",
                "amount": float(declared_monthly_income),
                "type": "CREDIT"
            })
            
            # Hidden / Alternate Income Sources (40% chance) - Key for accurate income underwriting
            if random.random() < 0.4:
                transactions.append({
                    "tx_id": f"TX_ALT_{customer_id}_{m}",
                    "date": (tx_date.replace(day=10)).strftime("%Y-%m-%d"),
                    "description": "UPI / INWARD / PROPERTY_RENT_OR_FREELANCE",
                    "category": "Rental Income",
                    "amount": float(random.choice([15000, 20000, 25000, 35000])),
                    "type": "CREDIT"
                })

        # --- 2. DEBT OBLIGATIONS (EMIs) ---
        has_existing_emi = random.random() < 0.5
        existing_emi_amount = float(random.randint(5000, 25000)) if has_existing_emi else 0.0
        if has_existing_emi:
            for m in range(3):
                tx_date = start_date + timedelta(days=m*30)
                transactions.append({
                    "tx_id": f"TX_EMI_{customer_id}_{m}",
                    "date": (tx_date.replace(day=5)).strftime("%Y-%m-%d"),
                    "description": "ACH_DEBIT / RUNNING_LOAN_EMI_REPAYMENT",
                    "category": "Debt Obligation",
                    "amount": existing_emi_amount,
                    "type": "DEBIT"
                })

        # --- 3. HIGH INTENT BEHAVIORAL TRIGGERS ---
        # 65% of profiles show active intent indicators, 35% remain baseline consumers
        has_high_intent = random.random() < 0.65 
        
        for d in range(90):
            current_tx_date = start_date + timedelta(days=d)
            
            # Clusters the intent triggers heavily within the last 30 days
            if d > 60 and has_high_intent: 
                if primary_intent == "Home Loan" and random.random() < 0.12:
                    trigger = random.choice([
                        {"desc": "POS / MAGICBRICKS_PREMIUM_SUB", "amt": 4999.0},
                        {"desc": "ACH / RE_CONSULTANT_TOKEN_FEE", "amt": 25000.0},
                        {"desc": "ECOM / STAMP_DUTY_REGISTRATION_LOOKUP", "amt": 1500.0},
                        {"desc": "POS / ASIAN_PAINTS_DECOR_SURVEY", "amt": 3500.0}
                    ])
                    transactions.append({
                        "tx_id": f"TX_INT_{customer_id}_{d}", "date": current_tx_date.strftime("%Y-%m-%d"),
                        "description": trigger["desc"], "category": "Intent_Signal_Home",
                        "amount": trigger["amt"], "type": "DEBIT"
                    })
                    
                elif primary_intent == "Auto Loan" and random.random() < 0.12:
                    trigger = random.choice([
                        {"desc": "POS / AUTO_DEALER_BOOKING_ADVANCE", "amt": 15000.0},
                        {"desc": "ECOM / CARWALE_COMPARE_PRO", "amt": 499.0},
                        {"desc": "POS / RTO_ROAD_TAX_ESTIMATE", "amt": 4500.0},
                        {"desc": "POS / MARUTI_SUZUKI_SHOWROOM", "amt": 10000.0}
                    ])
                    transactions.append({
                        "tx_id": f"TX_INT_{customer_id}_{d}", "date": current_tx_date.strftime("%Y-%m-%d"),
                        "description": trigger["desc"], "category": "Intent_Signal_Auto",
                        "amount": trigger["amt"], "type": "DEBIT"
                    })

                elif primary_intent == "Personal Loan" and random.random() < 0.12:
                    trigger = random.choice([
                        {"desc": "POS / HOSPITAL_MEDICAL_EMERGENCY_BILL", "amt": 45000.0},
                        {"desc": "POS / JEWELLERY_WEDDING_ADV", "amt": 50000.0},
                        {"desc": "ECOM / MAKEMYTRIP_HOLIDAY_PACK", "amt": 75000.0}
                    ])
                    transactions.append({
                        "tx_id": f"TX_INT_{customer_id}_{d}", "date": current_tx_date.strftime("%Y-%m-%d"),
                        "description": trigger["desc"], "category": "Intent_Signal_Personal",
                        "amount": trigger["amt"], "type": "DEBIT"
                    })
                
                elif primary_intent == "Mortgage Loan" and random.random() < 0.12:
                    trigger = random.choice([
                        {"desc": "POS / VALUER_ASSOCIATES_FEES", "amt": 8000.0},
                        {"desc": "ECOM / LEGAL_PROPERTY_SEARCH_FEE", "amt": 6000.0}
                    ])
                    transactions.append({
                        "tx_id": f"TX_INT_{customer_id}_{d}", "date": current_tx_date.strftime("%Y-%m-%d"),
                        "description": trigger["desc"], "category": "Intent_Signal_Mortgage",
                        "amount": trigger["amt"], "type": "DEBIT"
                    })

            # --- 4. BASELINE TRANSACTION SPENDS ---
            if random.random() < 0.25:
                transactions.append({
                    "tx_id": f"TX_GEN_{customer_id}_{d}",
                    "date": current_tx_date.strftime("%Y-%m-%d"),
                    "description": f"UPI / GENERAL_MERCHANT_SPEND / {random.randint(100,999)}",
                    "category": random.choice(categories),
                    "amount": float(random.randint(150, 4500)),
                    "type": "DEBIT"
                })

        customers_dataset.append({
            "customer_id": customer_id,
            "name": name,
            "declared_monthly_income": float(declared_monthly_income),
            "target_loan_intent": primary_intent,
            "existing_monthly_emi": existing_emi_amount,
            "transactions": transactions
        })

    return customers_dataset

if __name__ == "__main__":
    total_profiles = 100
    data = generate_mock_customer_data(total_profiles)
    
    file_name = "mock_retail_banking_data.json"
    with open(file_name, "w") as f:
        json.dump(data, f, indent=4)
        
    print(f" Success! Generated transaction histories for {total_profiles} customers.")
    print(" File Location:", os.path.abspath(file_name))