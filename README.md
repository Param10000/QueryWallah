# Querywallah

> **Ask Your Database Anything.**

Querywallah is an AI-powered analytics platform that allows users to upload datasets (CSV or SQLite) and ask questions in English, Hindi, or Hinglish. The system translates the natural language query into optimized SQLite-compatible SQL, executes it securely in isolated userspace databases, determines the best visualization chart type, and generates business-focused insights and plain-language SQL explanations.

---

## 🚀 Tech Stack

### Frontend
- **Core:** React 19, Vite, Tailwind CSS
- **Routing:** React Router DOM
- **HTTP Client:** Axios
- **Visualization:** Recharts (Area, Bar, Line, Pie charts)
- **Icons:** Lucide React

### Backend
- **Framework:** Node.js, Express.js
- **Metadata Database:** MongoDB Atlas (Mongoose ODM)
- **Analytical Query Engine:** SQLite (`sqlite3` native drivers)
- **Authentication:** JSON Web Tokens (JWT), bcryptjs
- **AI Integration:** OpenRouter API (Centralized fallback layer)
- **Validation:** Zod (inputs & credentials)
- **File Upload:** Multer

---

## 📂 Project Structure

```
QueryWallah/
├── backend/
│   ├── models/                # MongoDB (Mongoose) Schemas
│   │   ├── user.model.js
│   │   ├── dataset.model.js
│   │   ├── history.model.js
│   │   └── report.model.js
│   ├── middleware/            # JWT Auth & Security Filters
│   │   └── auth.middleware.js
│   ├── services/              # Core Services & AI Agents
│   │   ├── aiService.js       # Centralized OpenRouter API + 4 Fallback models
│   │   ├── db.service.js      # CSV parser, SQLite db imports & executors
│   │   └── security.service.js# SQL security parsing & command blockers
│   ├── routes/                # Express API Endpoints
│   │   ├── auth.routes.js
│   │   ├── dataset.routes.js
│   │   ├── query.routes.js
│   │   └── report.routes.js
│   ├── uploads/               # Git-ignored User Isolated Directories
│   │   ├── temp/              # Temporary CSV/SQLite upload storage
│   │   └── :userId/           # Isolated persistent SQLite databases
│   ├── app.js                 # Express Application Entry
│   └── package.json
└── frontend/
    ├── src/
    │   ├── components/        # Shared Layout Elements (Navbar, Sidebar)
    │   ├── context/           # AuthContext (JWT state & Axios defaults)
    │   ├── pages/             # App Pages (Dashboard, Upload, History, Reports, Settings)
    │   ├── App.jsx            # Routing and Global Workspace bindings
    │   └── index.css          # Inter/Outfit Typography & Tailwind Styles
    └── package.json
```

---

## 🤖 Multi-Agent Architecture

All queries run through a **7-Agent pipeline** orchestrated in the backend. To ensure maximum reliability under rate limits, the AI calls go through a centralized service with **2x retries** and an **automatic model fallback queue**:
1. `deepseek/deepseek-chat-v3-0324:free` (Primary)
2. `qwen/qwen3-235b-a22b:free` (Secondary)
3. `meta-llama/llama-3.3-70b-instruct:free` (Tertiary)
4. `liquid/lfm-2.5-1.2b-instruct:free` (Quaternary fallback safety net)

```
User Query ➔ [Intent Agent] ➔ [SQL Gen Agent] ➔ [Security Agent] ➔ [Execution Agent]
                                                       │                 │
[Explanation Agent] ➔ [Insight Agent] ➔ [Visualization Agent] ➔ (Dashboard UI)
```

### The 7 Agents
* **Agent 1: Intent Agent:** Understands the question (English/Hindi/Hinglish) and extracts dimensions, metrics, filters, and intent.
* **Agent 2: SQL Generation Agent:** Formulates SQLite-compatible SQL statements based on user questions and table schemas.
* **Agent 3: Security Agent:** Scans generated queries to block write commands (`INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `CREATE`, `TRUNCATE`). Only `SELECT` statements are permitted.
* **Agent 4: Execution Agent:** Runs the validated SQL statements on the user's isolated SQLite database.
* **Agent 5: Visualization Agent:** Evaluates data rows and SQL results to select the best chart (Bar, Line, Area, Pie, or None).
* **Agent 6: Insight Agent:** Generates business-focused summaries, trend disclosures, and recommendations. (Does not repeat raw metrics).
* **Agent 7: SQL Explanation Agent:** Translates the generated SQL into plain English for non-technical business users.

---

## 🔒 Multi-Tenant Data Isolation

Data isolation is a core tenant of the architecture:
- **Directory-level Isolation:** Every user gets a private workspace directory (`backend/uploads/:userId/`) named after their MongoDB ObjectID.
- **SQLite Database Encapsulation:** If a user uploads a CSV, it is parsed and imported on-the-fly into an individual, private SQLite database file in their directory. If they upload a SQLite database directly, it is safely moved to this folder.
- **REST Isolation:** Every route query, history log, dataset detail, and saved report is filtered strictly by the user ObjectID parsed from the JWT header.

---

## 🔌 API Endpoints Reference

All endpoints (except login/signup) require a valid JWT token sent in the headers as:
`Authorization: Bearer <token>`

### 🔑 Authentication Routes (`/api/auth`)
* `POST /register`: Registers a new user. Generates an avatar and signs a JWT.
  - **Body:** `{ "name": "...", "email": "...", "password": "..." }`
* `POST /login`: Authenticates credentials. Returns user details and JWT.
  - **Body:** `{ "email": "...", "password": "..." }`
* `GET /profile` `[Protected]`: Retrieves authenticated user details.

### 📁 Dataset Routes (`/api/datasets`)
* `POST /upload` `[Protected]`: Uploads a CSV or SQLite database file (max 50MB). Parses schema structures, detect columns, and sets up SQLite handles.
  - **Form Data:** `file` (binary), `datasetName` (string, optional)
* `GET /` `[Protected]`: Returns all uploaded datasets belonging to the authenticated user.
* `GET /:id` `[Protected]`: Retrieves details, schemas, and relationships for a specific dataset.
* `DELETE /:id` `[Protected]`: Deletes the dataset record from MongoDB and its SQLite database file from the isolated disk storage.

### 🔍 Query & Sandbox Routes (`/api/queries`)
* `POST /ask` `[Protected]`: Feeds questions into the multi-agent pipeline. Translates query to SQL, validates security, runs execution, and compiles insights/explanations.
  - **Body:** `{ "datasetId": "...", "question": "..." }`
* `GET /history` `[Protected]`: Returns previous query execution logs, including questions, SQL snippets, and favorites.
* `DELETE /history/:id` `[Protected]`: Deletes a query log.
* `PUT /history/:id/favorite` `[Protected]`: Toggles the `isFavorite` flag of a query log.
* `POST /rerun/:id` `[Protected]`: Re-runs a historical SQL query immediately without recalling the LLM translator.

### 📊 Saved Reports Routes (`/api/reports`)
* `POST /` `[Protected]`: Saves analytical insights and SQL results as a permanent dashboard report.
  - **Body:** `{ "datasetId": "...", "title": "...", "question": "...", "generatedSQL": "...", "chartType": "...", "insights": "...", "explanation": "..." }`
* `GET /` `[Protected]`: Retrieves all saved reports for the authenticated user.
* `DELETE /:id` `[Protected]`: Deletes a saved report.

---

## ⚙️ Installation & Setup

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (Node 18+ recommended)
- [MongoDB](https://www.mongodb.com/) (Local server or MongoDB Atlas URI)

### 2. Configure Backend
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file based on `.env.example`:
   ```env
   PORT=5000
   NODE_ENV=development
   MONGODB_URI=mongodb://127.0.0.1:27017/querywallah
   JWT_SECRET=your_jwt_secret_token_here
   OPENROUTER_API_KEY=your_openrouter_api_key
   OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
   ```
4. Start the backend developer server:
   ```bash
   npm run dev
   ```

### 3. Configure Frontend
1. Navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```

Open your browser and navigate to **[http://localhost:5173](http://localhost:5173)** to start using Querywallah!
