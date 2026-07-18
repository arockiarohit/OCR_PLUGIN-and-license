import json
import os
import sys
from datetime import datetime

LICENSE_FILE = "server_licenses.json"

def get_valid_date(prompt: str) -> str:
    while True:
        date_str = input(prompt).strip()
        try:
            datetime.strptime(date_str, "%Y-%m-%d")
            return date_str
        except ValueError:
            print("[ERROR] Invalid date format! Please use YYYY-MM-DD (e.g., 2026-12-31).")

def main():
    print("=======================================")
    print("      Add New Client License           ")
    print("=======================================")
    
    # Load existing database
    if os.path.exists(LICENSE_FILE):
        with open(LICENSE_FILE, "r", encoding="utf-8") as f:
            try:
                licenses = json.load(f)
            except json.JSONDecodeError:
                print("[ERROR] server_licenses.json is corrupted or not valid JSON.")
                sys.exit(1)
    else:
        licenses = {}

    client_name = input("Enter Client Name (e.g. John Doe): ").strip()
    machine_id = input("Enter Machine ID (Client's hardware ID): ").strip().upper()
    valid_from = get_valid_date("Enter Valid From Date (YYYY-MM-DD): ")
    valid_to = get_valid_date("Enter Expiry Date (YYYY-MM-DD): ")
    
    website_input = input("Enter Allowed Website Domain (Leave blank for NO domain restriction): ").strip()
    
    if not machine_id or not valid_from or not valid_to:
        print("\n[ERROR] Machine ID and Dates are required!")
        sys.exit(1)

    # Build client data
    client_data = {
        "client_name": client_name,
        "valid_from": valid_from,
        "valid_to": valid_to,
        "status": "active"
    }

    if website_input:
        client_data["website"] = website_input

    # Add or Update
    if machine_id in licenses:
        print(f"\n[WARNING] Machine ID {machine_id} already exists. Updating their record...")
    
    licenses[machine_id] = client_data

    # Save to file
    with open(LICENSE_FILE, "w", encoding="utf-8") as f:
        json.dump(licenses, f, indent=4)
        
    print(f"\n[SUCCESS] Added {client_name} successfully!")
    print("The central server will instantly apply these changes.")
    print("=======================================")

if __name__ == "__main__":
    main()
