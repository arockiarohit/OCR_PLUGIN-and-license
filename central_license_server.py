from fastapi import FastAPI, HTTPException, Depends
from fastapi.staticfiles import StaticFiles
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from pydantic import BaseModel
import json
import os
import secrets
from datetime import datetime
from urllib.parse import urlparse
import uvicorn
from typing import Optional

# --- ADMIN CONFIGURATION ---
ADMIN_USERNAME = "admin"
ADMIN_PASSWORD = "admin123"
# ---------------------------

app = FastAPI(title="Central License Server")
security = HTTPBasic()

LICENSE_FILE = "server_licenses.json"

class ValidationRequest(BaseModel):
    machine_id: str
    origin: Optional[str] = None

class AddLicenseRequest(BaseModel):
    machine_id: str
    client_name: str
    valid_from: str
    valid_to: str
    status: str
    website: Optional[str] = None

def get_current_admin(credentials: HTTPBasicCredentials = Depends(security)):
    correct_username = secrets.compare_digest(credentials.username, ADMIN_USERNAME)
    correct_password = secrets.compare_digest(credentials.password, ADMIN_PASSWORD)
    if not (correct_username and correct_password):
        raise HTTPException(
            status_code=401,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Basic"},
        )
    return credentials.username

def load_licenses():
    if not os.path.exists(LICENSE_FILE):
        return {}
    with open(LICENSE_FILE, "r", encoding="utf-8") as f:
        try:
            return json.load(f)
        except json.JSONDecodeError:
            return {}

def save_licenses(data):
    with open(LICENSE_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=4)

# --- CORE LICENSE VALIDATION ---

@app.post("/validate")
async def validate_license(req: ValidationRequest):
    licenses = load_licenses()
    machine_id = req.machine_id.upper()
    
    if machine_id not in licenses:
        return {"allowed": False, "reason": "No active subscription. (Machine ID not registered)"}

    client_data = licenses[machine_id]

    if client_data.get("status", "").lower() != "active":
        return {"allowed": False, "reason": "No active subscription. (Status disabled)"}

    try:
        valid_from = datetime.strptime(client_data["valid_from"], "%Y-%m-%d").date()
        valid_to = datetime.strptime(client_data["valid_to"], "%Y-%m-%d").date()
        today = datetime.now().date()

        if today < valid_from:
            return {"allowed": False, "reason": "No active subscription. (Subscription has not started yet)"}
        
        if today > valid_to:
            return {"allowed": False, "reason": "No active subscription. (Subscription expired)"}
            
    except ValueError:
        return {"allowed": False, "reason": "No active subscription. (Invalid date format on server)"}

    enforced_website = client_data.get("website")
    if enforced_website:
        if not req.origin:
            return {"allowed": False, "reason": "No active subscription. (Missing Origin for domain check)"}
        
        request_domain = urlparse(req.origin).netloc
        if not request_domain:
            request_domain = req.origin 

        license_domain_clean = enforced_website.split(":")[0].lower()
        request_domain_clean = request_domain.split(":")[0].lower()

        if license_domain_clean != request_domain_clean:
             return {"allowed": False, "reason": "No active subscription. (Unauthorized domain)"}

    return {"allowed": True, "client_name": client_data.get("client_name")}

# --- ADMIN API ---

@app.get("/api/licenses")
def api_get_licenses(admin: str = Depends(get_current_admin)):
    return load_licenses()

@app.post("/api/licenses")
def api_add_license(req: AddLicenseRequest, admin: str = Depends(get_current_admin)):
    try:
        datetime.strptime(req.valid_from, "%Y-%m-%d")
        datetime.strptime(req.valid_to, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format. Use YYYY-MM-DD")
        
    licenses = load_licenses()
    licenses[req.machine_id.upper()] = {
        "client_name": req.client_name,
        "valid_from": req.valid_from,
        "valid_to": req.valid_to,
        "status": req.status
    }
    if req.website:
        licenses[req.machine_id.upper()]["website"] = req.website
        
    save_licenses(licenses)
    return {"message": "License added successfully"}

@app.delete("/api/licenses/{machine_id}")
def api_delete_license(machine_id: str, admin: str = Depends(get_current_admin)):
    licenses = load_licenses()
    if machine_id.upper() in licenses:
        del licenses[machine_id.upper()]
        save_licenses(licenses)
        return {"message": "License deleted successfully"}
    raise HTTPException(status_code=404, detail="License not found")

# --- STATIC DASHBOARD ---
static_dir = os.path.join(os.path.dirname(__file__), "static")
if not os.path.exists(static_dir):
    os.makedirs(static_dir)

app.mount("/admin", StaticFiles(directory=static_dir, html=True), name="admin")

if __name__ == "__main__":
    print("Starting Central License Server on port 8002...")
    uvicorn.run(app, host="0.0.0.0", port=8002)
