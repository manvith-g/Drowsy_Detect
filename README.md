# 🛡️ DrowsiGuard — Real-Time Drowsiness Monitoring System

A real-time drowsiness detection system that uses **deep learning** and **computer vision** to monitor a user's alertness through their webcam. It analyzes facial expressions and eye states to compute a drowsiness score, triggers audible alerts at various severity levels, and provides a rich analytics dashboard — all running locally in the browser.

---

## 📸 Screenshots

> _Take a screenshot of your running app and replace the path below._

<!-- ![DrowsiGuard Dashboard](screenshots/dashboard.png) -->

---

## ✨ Features

- **Real-time webcam analysis** — captures frames, detects face & eyes, and classifies drowsiness
- **Dual deep learning models** — separate ResNet50 models for face drowsiness and eye state (open/closed)
- **MediaPipe face detection** — precise face mesh landmarks for eye region extraction & EAR computation
- **Temporal fusion engine** — combines predictions with PERCLOS, EMA smoothing, and a hysteresis state machine
- **4-level alert system** — AWAKE → TIRED → SLEEPY → DROWSINESS ALERT with state-based sound alerts
- **Live bounding boxes** — face and eye regions drawn on the video feed with labels
- **Score trend chart** — real-time graphing of drowsiness score, PERCLOS, and raw score
- **Session analytics** — tracks total drowsy time, max score, alert count, and more
- **Alert history log** — records every alert with severity, score, and trigger reason
- **PERCLOS metric** — percentage of eye closure over a 60-second rolling window
- **Inference timing** — shows per-model inference times for performance monitoring

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React + Vite)                  │
│                                                                 │
│  ┌──────────┐    ┌──────────────┐    ┌───────────────────────┐  │
│  │ Webcam   │───▶│ Capture JPEG │───▶│  POST /predict        │  │
│  │ (mirror) │    │ (canvas)     │    │  (every ~100ms)       │  │
│  └──────────┘    └──────────────┘    └───────────┬───────────┘  │
│                                                  │              │
│  ┌───────────────────────────────────────────────┘              │
│  │                                                              │
│  ▼                                                              │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  Dashboard: Score, PERCLOS, Trend Chart, Alerts, Stats   │   │
│  │  + Bounding box overlay canvas                           │   │
│  │  + State-driven audio alerts (Web Audio API)             │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
                    HTTP POST /predict
                              │
┌─────────────────────────────▼───────────────────────────────────┐
│                     BACKEND (Flask + Python)                     │
│                                                                  │
│  ┌────────────┐   ┌──────────────┐   ┌───────────────────────┐  │
│  │ Decode     │──▶│ MediaPipe    │──▶│ Crop Face & Eyes      │  │
│  │ JPEG→BGR   │   │ FaceMesh     │   │ + Compute EAR         │  │
│  └────────────┘   │ Detection    │   └───────────┬───────────┘  │
│                   └──────────────┘               │              │
│                                                  ▼              │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │           ONNX Runtime Inference                          │   │
│  │  ┌─────────────────┐    ┌──────────────────┐             │   │
│  │  │ Face ResNet50    │    │ Eye ResNet50     │             │   │
│  │  │ Drowsy/Non-Drowsy│    │ Open/Closed Eyes │             │   │
│  │  └─────────────────┘    └──────────────────┘             │   │
│  └──────────────────────────────────────────────────────────┘   │
│                              │                                   │
│                              ▼                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │           Temporal Fusion Engine                          │   │
│  │  • Raw score → EMA smoothing → State machine             │   │
│  │  • PERCLOS (60s rolling window)                           │   │
│  │  • Eye closure duration tracking                          │   │
│  │  • Hysteresis transitions                                 │   │
│  │  • Alert severity logic                                   │   │
│  └──────────────────────────────────────────────────────────┘   │
│                              │                                   │
│                    JSON response                                 │
└──────────────────────────────────────────────────────────────────┘
```

---

## 🧠 Scoring & Alert Logic

### Score Computation (0–100)

Each frame updates the drowsiness score based on model predictions:

| Condition | Delta / Frame | Notes |
|-----------|:------------:|-------|
| 👁️ Eyes Closed | **+5.0** × confidence | Fastest contributor |
| 👁️ Eyes Open | **−1.5** × confidence | Gradual recovery |
| 😴 Face Drowsy | **+3.0** × confidence | Secondary signal |
| 😊 Face Non-Drowsy | **−1.0** × confidence | Slow recovery |
| ❌ No Face Detected | **−0.3** | Gentle decay only |

> The score increases **~3× faster** than it decreases — intentionally biased toward safety.

The raw score is smoothed with an **Exponential Moving Average** (α = 0.3):
```
smoothed = 0.3 × raw + 0.7 × previous_smoothed
```

### State Machine (with Hysteresis)

```mermaid
stateDiagram-v2
    [*] --> AWAKE
    AWAKE --> TIRED : score > 25 (3 frames)
    TIRED --> AWAKE : score < 15 (5 frames)
    TIRED --> SLEEPY : score > 50 (3 frames)
    SLEEPY --> TIRED : score < 35 (5 frames)
    SLEEPY --> DROWSINESS_ALERT : score > 75 OR PERCLOS > 40% (3 frames)
    DROWSINESS_ALERT --> SLEEPY : score < 55 (8 frames)
```

Transitions require the condition to hold for **multiple consecutive frames** to prevent flickering.

### PERCLOS Metric

- Tracks eye closure percentage over a **60-second rolling window**
- Eyes considered closed when **EAR < 0.2** (Eye Aspect Ratio)
- PERCLOS > **40%** directly triggers **DROWSINESS ALERT** regardless of score

### 🔊 Sound Alerts

Sounds are generated in-browser using the **Web Audio API** (no audio files needed):

| State | Sound | Behavior |
|-------|-------|----------|
| ✅ AWAKE | None | Silent |
| ⚠️ TIRED | Single soft beep (660Hz) | Once on entry, no repeat |
| 🟠 SLEEPY | Double warning beep (660Hz × 2) | Every 4 seconds |
| 🔴 DROWSINESS ALERT | Triple ascending alarm (880→1100→1320Hz) | Every 1 second |

Sounds **stop immediately** when the state changes.

---

## 📁 Project Structure

```
DrowsiGuard/
├── drowsiness_resnet50.onnx      # Face drowsiness model (ResNet50, ONNX)
├── eye_resnet50.onnx             # Eye state model (ResNet50, ONNX)
├── .gitignore
│
├── backend/                      # Flask API server
│   ├── app.py                    # Main server — routes, pipeline orchestration
│   ├── requirements.txt          # Python dependencies
│   └── utils/
│       ├── face_detection.py     # MediaPipe FaceMesh + EAR computation
│       ├── inference.py          # ONNX Runtime inference engine
│       ├── fusion.py             # Temporal fusion engine (scoring, state machine, PERCLOS)
│       └── preprocessing.py      # Image decoding, cropping, tensor preparation
│
└── frontend/                     # React + Vite dashboard
    ├── package.json
    └── src/
        ├── App.jsx               # Main app layout
        ├── hooks/
        │   ├── useDetection.js   # Detection loop, score history, sound logic
        │   └── useWebcam.js      # Webcam capture & frame export
        ├── utils/
        │   ├── api.js            # Backend API calls
        │   └── beep.js           # Web Audio API sound generation
        └── components/
            ├── WebcamPanel.jsx         # Video feed + bounding box overlay
            ├── StatusCard.jsx          # Current state display (AWAKE/TIRED/etc.)
            ├── FacePredictionCard.jsx   # Face model prediction + confidence
            ├── EyePredictionCard.jsx    # Eye model prediction + confidence
            ├── DrowsinessScoreCard.jsx  # Circular score gauge
            ├── PerclosCard.jsx          # PERCLOS circular gauge
            ├── ScoreTrendChart.jsx      # Real-time line chart
            ├── InferenceTimingCard.jsx  # Per-model timing bars
            ├── SessionStatsCard.jsx     # Session duration, drowsy %, max score
            ├── AlertHistoryCard.jsx     # Alert log with severity & reason
            ├── RecentHistoryCard.jsx    # Last 10 predictions
            ├── EventLog.jsx            # State change events
            ├── ModelInfoCard.jsx        # Model names & info
            ├── ThresholdCard.jsx        # Score threshold reference
            └── Header.jsx              # Top bar with FPS, connection status
```

---

## 🚀 Getting Started

### Prerequisites

- **Python 3.10+**
- **Node.js 18+**
- A **webcam**

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/DrowsiGuard.git
cd DrowsiGuard
```

### 2. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv .venv

# Activate it
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start the server
python app.py
```

The backend runs at `http://localhost:5000`.

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
```

The frontend runs at `http://localhost:5173`.

### 4. Open in Browser

Navigate to `http://localhost:5173`, click **"Start Camera"**, and allow webcam access.

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19, Vite 8, Tailwind CSS 4 |
| **Backend** | Flask, Flask-CORS |
| **Face Detection** | MediaPipe FaceMesh (v0.10.21) |
| **Inference** | ONNX Runtime |
| **Models** | ResNet50 (face drowsiness + eye state) |
| **Audio** | Web Audio API (oscillator-based, no files) |
| **Charts** | Custom SVG (ScoreTrendChart) |

---

## 📡 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check — returns `{ "status": "ok" }` |
| `/predict` | POST | Accepts a JPEG image, returns full prediction JSON |
| `/reset` | POST | Resets the fusion engine & session analytics |

### Sample `/predict` Response

```json
{
  "face_prediction": "Drowsy",
  "face_confidence": 0.85,
  "eye_prediction": "Closed_Eyes",
  "eye_confidence": 0.92,
  "drowsiness_score": 67.3,
  "raw_score": 72.1,
  "perclos": 28.5,
  "eye_closure_duration_s": 1.4,
  "eye_aspect_ratio": 0.15,
  "status": "SLEEPY",
  "beep": false,
  "alert_severity": null,
  "face_bbox": { "x": 120, "y": 80, "w": 200, "h": 200 },
  "left_eye_bbox": { "x": 150, "y": 130, "w": 60, "h": 30 },
  "right_eye_bbox": { "x": 230, "y": 128, "w": 60, "h": 30 },
  "session_analytics": {
    "session_duration_s": 120,
    "total_drowsy_s": 15.3,
    "drowsy_pct": 12.8,
    "max_score": 78.2,
    "avg_score": 23.1,
    "max_eye_closure_s": 2.1,
    "alert_count": 1
  }
}
```

---

## ⚙️ Configuration

### Scoring Parameters (`backend/utils/fusion.py`)

| Parameter | Default | Description |
|-----------|---------|-------------|
| `SCORE_EYE_CLOSED_ADD` | 5.0 | Score increase per frame when eyes closed |
| `SCORE_EYE_OPEN_SUB` | 1.5 | Score decrease per frame when eyes open |
| `SCORE_FACE_DROWSY_ADD` | 3.0 | Score increase per frame for drowsy face |
| `SCORE_FACE_ALERT_SUB` | 1.0 | Score decrease per frame for alert face |
| `EMA_ALPHA` | 0.3 | Smoothing factor (0=no change, 1=no smoothing) |
| `PERCLOS_WINDOW_S` | 60.0 | PERCLOS rolling window in seconds |
| `EAR_CLOSED_THRESHOLD` | 0.2 | EAR below this = eyes closed |
| `ALERT_COOLDOWN_S` | 5.0 | Minimum seconds between backend alerts |

### State Thresholds

| State | Score Range | Entry Condition | Exit Condition |
|-------|:-----------:|-----------------|----------------|
| ✅ AWAKE | 0 – 20 | Default | — |
| ⚠️ TIRED | 21 – 45 | score > 25 for 3 frames | score < 15 for 5 frames |
| 🟠 SLEEPY | 46 – 70 | score > 50 for 3 frames | score < 35 for 5 frames |
| 🔴 ALERT | 71 – 100 | score > 75 for 3 frames OR PERCLOS > 40% | score < 55 for 8 frames |

---

## 📝 License

This project is for educational and research purposes.

---

## 🙏 Acknowledgments

- [MediaPipe](https://mediapipe.dev/) — Face detection and landmarks
- [ONNX Runtime](https://onnxruntime.ai/) — Fast model inference
- [React](https://react.dev/) + [Vite](https://vitejs.dev/) — Frontend framework
- [Tailwind CSS](https://tailwindcss.com/) — Utility-first styling
