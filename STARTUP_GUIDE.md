# AI Group Attendance Management System — Startup & Operations Guide

## Architecture Overview

| Service | Technology | Port | Exposure |
|---|---|---|---|
| **Frontend** | React + Vite | `5173` | Local (`http://localhost:5173`) & Vercel (`https://ai-group-attendance.vercel.app`) |
| **Backend API** | Node.js + Express | `5001` | Local (`http://127.0.0.1:5001`) & Optional ngrok (`https://rut-gigahertz-charity.ngrok-free.dev`) |
| **AI Biometrics Service** | Python FastAPI (YuNet + SFace) | `8000` | **Private / Localhost only** (`127.0.0.1:8000`) |
| **Database** | Local MySQL 8.0 | `3306` | **Private / Localhost only** (`localhost:3306`) |

---

## One-Click Scripts (Project Root)

### 1. `start-all.bat`
Double-click **`start-all.bat`** to start the entire system automatically:
1. Detects the installed MySQL Windows service (`MySQL80` or matching `MySQL*`) and starts it if stopped (requesting UAC Administrator elevation only if required).
2. Waits until MySQL is listening on port `3306`.
3. Starts each service in its own named terminal window (skipping any port already running to avoid duplicates):
   - **AI Service** (`127.0.0.1:8000`) using `ai-service\venv\Scripts\python.exe`
   - **Backend API** (`127.0.0.1:5001`) using `npm start`
   - **Frontend** (`localhost:5173`) using `npm run dev`
4. Waits for real HTTP health checks (`/health`, `/api/health`, `http://127.0.0.1:5173`) rather than fixed delays.
5. Runs `backend\scripts\verify-security.js` automatically.
6. If security verification passes, **automatically** starts ngrok using `ngrok http http://127.0.0.1:5001 --url https://rut-gigahertz-charity.ngrok-free.dev` and verifies both ngrok forwarding and Vercel `/api/health`. If security verification fails, public ngrok startup remains disabled.
7. Opens `http://localhost:5173` (and `https://ai-group-attendance.vercel.app` when public ngrok access is enabled and verified).

### 2. `check-status.bat`
Double-click **`check-status.bat`** to inspect live port and health status (`ONLINE` in green, `OFFLINE` in red):
- MySQL — Port `3306`
- Backend — Port `5001`
- AI Service — Port `8000`
- Frontend — Port `5173`
- ngrok Inspection — Port `4040`
- Local Backend Health API (`http://127.0.0.1:5001/api/health`)
- ngrok & Vercel Health APIs (when ngrok is enabled)

### 3. `stop-all.bat`
Double-click **`stop-all.bat`** for a safe shutdown:
- Terminates **only** the processes launched by this project (tracked in `logs\pids.json`): ngrok, frontend, backend, and AI service.
- Leaves unrelated Node.js or Python processes untouched.
- Leaves MySQL running so other applications are unaffected.

---

## Security Hardening Applied

Before enabling public ngrok tunneling, the following security controls are enforced and verified automatically by `backend\scripts\verify-security.js`:
- **No Universal Password Bypasses**: Removed hardcoded demo password bypasses in `backend/controllers/authController.js`.
- **Protected Biometric & Photo Uploads**: `/uploads` in `backend/app.js` requires JWT authentication (`authenticate`) and role-based authorization (`ADMIN` / `TEACHER`, or owning `STUDENT` only), with directory traversal protection.
- **No Hardcoded Secret Fallbacks**: Removed fallback JWT secret in `backend/utils/jwt.js` and hardcoded DB password fallback in `backend/config/db.js`.
- **Login & Reset Rate Limiting**: Added `express-rate-limit` on `/api/auth/login`, `/api/auth/forgot-password`, and `/api/auth/reset-password` in `backend/routes/authRoutes.js`.
- **Private Internal Services**: MySQL (`3306`) and FastAPI (`8000`) remain bound to localhost and are never exposed via ngrok.

---

## Troubleshooting & Logs

- **Startup & Shutdown Logs**: `logs\startup.log`
- **Tracked Project PIDs**: `logs\pids.json`
- **Security Verification**: Run `node backend\scripts\verify-security.js` or `npm test` inside `backend\`.
