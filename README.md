# FaceTrack: real-time facial-recognition attendance and on-site security

> **Software Engineering Internship, LafargeHolcim (Meknès, Morocco), June 2025**
> Facial recognition application built with **MongoDB · Express.js · React.js · Node.js · face-api.js**

FaceTrack watches a webcam feed and does the following in real time:

- **detects, recognises and tracks** every face to record **employee attendance** and **movement** between zones of the site
- uses **gesture tracking** (blink, head turn, smile on demand) so a **printed photo or a phone screen cannot be used to check in** for someone else
- sends **security alerts** (fraud attempt, unknown person, restricted zone, drowsiness) to the dashboards as they happen, over WebSockets

[![CI](https://github.com/Mereyem02/reconnaissance_Faciale_Project/actions/workflows/ci.yml/badge.svg)](https://github.com/Mereyem02/reconnaissance_Faciale_Project/actions/workflows/ci.yml)

---

## ✨ Features

| Area | What it does |
|---|---|
| **Real-time face detection & recognition** | face-api.js (TinyFaceDetector + 68-point landmarks + 128-d face descriptors) runs in the browser at ~4 fps. Each face is matched against the enrolled employees (Euclidean distance, configurable threshold). |
| **Multi-face tracking** | A centroid tracker gives each person a stable ID across frames. A majority vote over the last frames smooths the identity, so one bad frame does not mislabel anyone. |
| **Attendance** | An enrolled employee seen at the camera is checked in automatically, once per day. Late arrivals are flagged, check-out can be recorded, and a daily present/absent view is available. |
| **Movement monitoring** | The camera image is split into named zones (e.g. *Entrée · Hall · Sortie*). Each zone change is saved to a movement log for each employee. Entering a zone that is not in the employee's `authorizedZones` raises an alert. |
| **Gesture tracking against fraud (liveness)** | Before a check-in is accepted, the person must perform **2 random gestures** within 12 s: *blink* (eye-aspect-ratio close→open cycle), *turn head left/right* (nose offset from the face centre), *smile* (expression net). A static photo cannot do this. The **server refuses any check-in that did not pass**. A failed attempt creates a `SPOOF_ATTEMPT` alert with a snapshot. |
| **Security alerts** | `SPOOF_ATTEMPT`, `UNKNOWN_FACE` (unidentified person for more than 4 s), `UNAUTHORIZED_ZONE`, `MULTIPLE_FACES` (tailgating during a check-in), `DROWSINESS` (eyes closed for more than 3 s). Alerts appear instantly on every dashboard (toast + badge) and can be resolved. |
| **Face enrollment** | Captures 5 webcam samples, or uses the uploaded photo, and stores only the descriptors, so recognition does not re-process images at runtime. |
| **Dashboard & reports** | KPIs, a 7-day attendance chart, a live activity feed, and per-employee history (attendance, movements, alerts). Attendance reports can be exported to **PDF** and **CSV**. |
| **Security** | JWT auth on every API route and on the Socket.IO handshake, bcrypt-hashed passwords, rate-limited login, Helmet, CORS allow-list, input validation, upload type/size limits. |
| **DevOps** | Docker images + `docker compose`, and a GitHub Actions CI pipeline (tests + build + Docker build). |

---

## 🏗️ Architecture

```mermaid
flowchart LR
  subgraph Browser["React (Vite) – camera station / dashboard"]
    CAM[Webcam] --> FA[face-api.js<br/>detect · landmarks · descriptors · expressions]
    FA --> TR[FaceTracker<br/>stable IDs · zones]
    FA --> LV[Liveness<br/>random gesture challenge]
    TR --> UI[Overlay & live log]
    LV --> UI
  end

  TR -- "POST /movements" --> API
  LV -- "POST /attendance/check-in<br/>(livenessVerified)" --> API
  UI -- "POST /alerts" --> API

  subgraph Server["Node.js · Express 5"]
    API[REST API + JWT] --> DB[(MongoDB<br/>Mongoose)]
    API --> IO[Socket.IO]
  end

  IO -- "attendance:new · movement:new · alert:new" --> Dash[Dashboards]
```

Recognition runs **on the client** (no video leaves the camera station). Only identities, events and, for alerts, a small JPEG snapshot are sent to the API.

### How the anti-fraud gesture check works

```
known face, not yet checked in today
        │
        ▼
random challenge, e.g. [BLINK, TURN_LEFT]          12 s timeout
        │  per frame: EAR = (|p2−p6| + |p3−p5|) / (2·|p1−p4|)
        │             yaw = (nose.x − jawLeft.x) / faceWidth − 0.5
        │             smile = expressions.happy
        ├── all gestures done ──► POST /attendance/check-in {livenessVerified:true} ✔
        └── timeout / identity changed ──► SPOOF_ATTEMPT alert + snapshot, 30 s cooldown ✖
```

The logic is in [`client/src/lib/gestures.js`](client/src/lib/gestures.js) (pure functions, unit-tested). Tracking is in [`client/src/lib/tracker.js`](client/src/lib/tracker.js).

---

## 🧰 Tech stack

- **Front-end:** React 18, Vite, React Router, Tailwind CSS, face-api.js, Recharts, Framer Motion, Socket.IO client, jsPDF
- **Back-end:** Node.js, Express 5, Mongoose 8, Socket.IO, JWT, bcrypt, Multer, Helmet, express-rate-limit
- **Database:** MongoDB
- **Tooling:** Docker / Docker Compose, GitHub Actions, Vitest, `node:test` + Supertest, Postman/Bruno-friendly REST API

---

## 🚀 Getting started

### Option A: Docker (recommended)

```bash
cp .env.example .env          # then set a strong JWT_SECRET
docker compose up --build
docker compose exec server npm run seed
```

Open **http://localhost:8080** and log in with `ADMIN_ID` / `ADMIN_PASSWORD` from `.env` (default `admin` / `ChangeMe!2025`).

### Option B: local Node.js

Requirements: Node.js 20+, MongoDB 6+ (local or Atlas).

```bash
cp .env.example .env                # edit MONGO_URI and JWT_SECRET
npm run install:all
npm run seed                        # creates the admin and demo employees
npm run dev:server                  # API on http://localhost:5000
npm run dev:client                  # UI on http://localhost:5173 (second terminal)
```

### First run

1. **Employés → Ajouter**: create an employee, optionally with a photo.
2. **Enregistrer le visage**: capture 5 webcam samples.
3. **Surveillance en direct → Démarrer la caméra**: the employee is recognised, asked to perform two gestures, and checked in. Try it with a photo of the employee on your phone: the check-in is refused and an alert appears on the dashboard.

> Browsers only allow camera access on `localhost` or over **HTTPS**. Deploy behind TLS for real use.

---

## ⚙️ Configuration (`.env`)

| Variable | Default | Description |
|---|---|---|
| `PORT` | `5000` | API port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/facetrack` | MongoDB connection string |
| `JWT_SECRET` | — (**required in production**) | Secret used to sign tokens |
| `JWT_EXPIRES_IN` | `8h` | Session length |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed front-end origin(s), comma-separated |
| `FACE_MATCH_THRESHOLD` | `0.5` | Max descriptor distance accepted for a check-in |
| `WORKDAY_START` | `08:30` | Arrivals after this time are flagged late |
| `ADMIN_ID` / `ADMIN_PASSWORD` | `admin` / `ChangeMe!2025` | Account created by the seed script |
| `VITE_API_URL` (client) | `http://localhost:5000` | API URL used by the front-end |

---

## 📡 REST API

All routes except `/api/auth/login` and `/api/health` require `Authorization: Bearer <token>`.

| Method | Route | Description |
|---|---|---|
| `POST` | `/api/auth/login` | `{ identifiant, motdepasse }` → `{ token, admin }` |
| `GET` | `/api/auth/me` | Current admin |
| `GET` | `/api/employees?q=` | List / search employees |
| `POST` / `PUT` | `/api/employees[/:id]` | Create / update (multipart, optional `photo`) |
| `DELETE` | `/api/employees/:id` | Delete |
| `PUT` | `/api/employees/:id/face` | `{ descriptors: number[128][] }`: enroll the face |
| `GET` | `/api/employees/descriptors` | Recognition gallery for camera stations |
| `GET` | `/api/employees/:id` | Employee + attendance, movements, alerts |
| `POST` | `/api/attendance/check-in` | `{ employeeId, livenessVerified, challenge, distance, camera }` (refused with 403 and a `SPOOF_ATTEMPT` alert if liveness was not verified) |
| `POST` | `/api/attendance/check-out` | `{ employeeId }` |
| `GET` | `/api/attendance/today` | Present / absent / late for today |
| `GET` | `/api/attendance?from=&to=&employee=` | History |
| `POST` | `/api/movements` | `{ employeeId?, label, trackId, camera, fromZone?, toZone }` (raises `UNAUTHORIZED_ZONE` if needed) |
| `GET` | `/api/movements?employee=&camera=` | Movement log |
| `GET` / `POST` | `/api/alerts` | List (filters `resolved`, `type`) / create |
| `PATCH` | `/api/alerts/:id/resolve` | Mark as handled |
| `GET` | `/api/stats/overview` | Dashboard KPIs and 7-day trend |

**Socket.IO events** (authenticated with the same JWT): `attendance:new`, `attendance:updated`, `movement:new`, `alert:new`, `alert:resolved`, `employee:updated`, `employee:deleted`.

---

## 📁 Project structure

```
├── client/                      React front-end (Vite + Tailwind)
│   ├── public/models/           face-api.js model weights
│   └── src/
│       ├── components/          FaceRecognition (live camera), FaceEnrollment, Layout, …
│       ├── lib/                 gestures.js (liveness), tracker.js (tracking), api, socket
│       ├── pages/               Dashboard, LiveMonitoring, Attendance, Employees, Alerts, Reports
│       └── context/ hooks/      Auth context, useFetch, useRealtime
├── server/                      Express API
│   ├── config/ middleware/      env, MongoDB, JWT auth, errors, uploads
│   ├── models/                  Employee, Attendance, Movement, Alert, Admin
│   ├── controllers/ routes/
│   ├── scripts/seed.js          Admin + demo data
│   └── tests/                   node:test + Supertest
├── docker-compose.yml
└── .github/workflows/ci.yml
```

---

## 🧪 Tests

```bash
npm test                 # runs both suites
npm --prefix server test # API: auth guard, validation, face matching, time utils
npm --prefix client test # liveness state machine, EAR/yaw maths, face tracker
```

---

## 🔒 Privacy & limitations

- Face data is **biometric personal data**. In Morocco it falls under **Law 09-08** and requires a declaration/authorisation from the **CNDP**. Tell employees about the processing, keep data only as long as needed, and restrict who can access the dashboard.
- Employee photos are stored on the server (`server/public/images`, git-ignored). Descriptors are never returned by the employee list endpoints.
- Gesture-based liveness stops photos and static screens. A live video replay could in theory follow the random gestures, so high-security sites should add a depth or IR camera.
- Zones are defined as vertical strips of one camera image. A multi-camera site uses one station per camera, each with its own location name.

---

## 👩‍💻 Author

**Mereyem Elhaouzi**, Computer Engineering student at ENSA Oujda

[GitHub](https://github.com/Mereyem02) · [GitLab](https://gitlab.com/mereyemelhaouzi407) · [LinkedIn](https://linkedin.com/in/mereyem-elhaouzi) · [Portfolio](https://mereyem-portfolio-3d.vercel.app/)

## 📄 License

MIT
