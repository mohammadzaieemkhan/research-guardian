# Research Integrity Evaluation System (Local Edition)

Research Guardian is a comprehensive, state-of-the-art academic intelligence platform designed to evaluate research integrity, analyze publication spikes, map citations, trace retraction histories, and visualize collaboration networks. 

Migrated to run **completely locally and securely**, this application connects a React/Vite front-end to a private Express/Node.js microservice backed by a local **PostgreSQL database**. All cloud features have been bridged locally to ensure maximum speed, data privacy, and direct integration with custom database files.

---

## 💎 Key Architectures (Local Edition)

- **Vite & React Frontend**: Fast, elegant reactive web app designed as an advanced Power BI-style dashboard with neat micro-animations.
- **Express & TypeScript Backend**: Local high-performance API server running matching algorithms and database lookups.
- **PostgreSQL Database**: A local relational database running on your computer. Fully viewable, editable, and auditable using **pgAdmin 4**.
- **Transparent Mocking Bridge**: Replaces remote cloud clients. Queries like `supabase.from('retractions').select(...)` and edge function invocations are seamlessly bridged to your local Express backend with zero performance overhead.
- **No-Key Security Protocol**: Sensitive configuration credentials (`.env`) are fully ignored in Git and kept safe on your local drive.

---

## 🛠️ Installation & Setup

### 1. Prerequisites
- **Node.js** (v18 or higher)
- **PostgreSQL Server & pgAdmin 4** (Already installed on your machine!)

---

### 2. Environment Configurations
1. Create a `.env` file in the root of the project (copy settings from [.env.example](file:///.env.example)):
   ```env
   # Local PostgreSQL Database Credentials (managed via pgAdmin 4)
   PGHOST=localhost
   PGUSER=postgres
   PGPASSWORD=YOUR_POSTGRES_PASSWORD   # <- Replace with your local pgAdmin/Postgres password
   PGPORT=5432
   PGDATABASE=research_guardian         # <- Keep default (automatically created by our script)

   # Google Scholar Scraping API Key (Sign up at https://serpapi.com/ to get 100 free searches/month)
   SERP_API_KEY=your_serpapi_key_here

   # Local Retraction Watch Dataset CSV File Path
   # Points directly to the local location of your retraction_watch.csv dataset file
   RETRACTION_CSV_PATH=C:\Users\Mohammad Zaieem Khan\Music\RIS\retraction_watch.csv
   ```
2. Save the file. The `.env` file is excluded from Git commits for security.

---

### 3. Initialize the Local PostgreSQL Database
Run the automated database setup script to check your Postgres instance, create the database, table structures, crypto extensions, and optimized indexes:
```sh
npm run db:init
```

Once completed, you can open **pgAdmin 4** to see:
- A new database: `research_guardian`
- Three new tables:
  1. `retractions`: Holds retraction watch database records.
  2. `retraction_source_state`: Stores CSV state tracking.
  3. `retraction_sync_runs`: Tracks active CSV processing runs.
- Indexes: `idx_retractions_author`, `idx_retractions_doi`, and `idx_retractions_pubmed` to ensure query speeds are lightning-fast.

---

### 4. Direct CSV Database Import (Retraction Watch Data)
To import and connect the **Retraction Watch CSV database** file directly from your local filesystem into the PostgreSQL instance:

1. Put the CSV file at the path configured in your `.env` (e.g., `C:\Users\Mohammad Zaieem Khan\Music\RIS\retraction_watch.csv`).
2. Run the high-speed batch importer command in your terminal:
   ```sh
   npm run db:load-csv
   ```
3. The script will parse the file using a high-speed parser (`papaparse`), map column headers, and execute batch inserts/upserts (chunks of 250 records) directly into your local database.
4. **Speed & Efficiency**: Imports over **67,792 records** in seconds, complete with index optimizations.

---

### 5. Run the Application
Start both the front-end Vite development server and the back-end Express server concurrently:
```sh
npm run dev
```

Vite will launch the web application (typically at `http://localhost:8080`), and the Express backend will start listening for API connections on `http://localhost:3000`.

---

## ⚡ Main Features & Technical Scopes

### 1. 🛡️ Advanced Retraction Watch Verification
- **Phonetic Name Matching (Soundex)**: Evaluates authors phonetically to resolve spelling alterations and foreign letter transcripts.
- **String Distance Algorithms**: Computes **Jaro-Winkler** and **Levenshtein** similarity scores to accurately match researcher names in co-author lists, accounting for middle initials or shortened names.
- **DOI & PubMed Cross-Referencing**: Ensures 100% accurate retraction matches by directly cross-checking publication identifiers against database indexes.
- **Disambiguation Interface**: If multiple possible matches are found, an interactive checklist lets the user review and confirm which retractions belong to the evaluated researcher.

### 2. 📊 Power BI-Style Academic Dashboard
- **Score Card Tile**: Instantly highlights the calculated **Research Integrity Score** (0-100) and displays a green/yellow/red risk classification.
- **Metrics Strip**: KPI tiles show publication totals, cumulative citations, h-index, and retraction counts side-by-side.
- **Symmetrical 2-Column Loading**: Displays a gorgeous **Evidence Board** progress flow beside a live **Retraction Verification** state card while the backend parses records.
- **Dual Column Stacked Layout**: Arranges academic analytics side-by-side to prevent vertical gaps:
  - *Grid Row 1*: Publication Timeline (Bar chart) & Score Breakdown (Progress list).
  - *Grid Row 2*: Research Fields Distribution (Horizontal Bar Chart) & Journal Quality Analysis (Tiers Q1-Q4 breakdown & top venues table).
  - *Grid Row 3*: Citation Distribution (Bar Chart) & Highest Cited Paper (with its Yearly Citation Trend line chart).
  - *Grid Row 4*: Collaboration Network (Co-author node map) & Retraction Timeline.
- **Aspect Ratio Controls**: Uses custom `maxBarSize` limits in charts to ensure bars remain elegant, readable, and properly proportioned on wide screens.

### 3. 📂 Batch & Comparative Analysis
- Evaluates **multiple researchers** simultaneously.
- Renders an interactive comparison matrix showing top scores, highest citation counts, publication counts, and total retractions.
- Generates ranking systems and comparison charts.

### 4. 📄 Premium PDF Report Exports
- Users can instantly export detailed researcher integrity profiles as beautifully styled PDF files directly from the web browser.

---

## 📁 Project Structure

```
├── server/                     # Local Express & PostgreSQL Server
│   ├── index.ts                # API server endpoints, Soundex, & Jaro-Winkler matchers
│   ├── db.ts                   # PostgreSQL connection pooling setup
│   ├── init-db.ts              # Database table generator & index setups
│   └── load-csv.ts             # High-speed local CSV batch database importer
│
├── src/                        # React Frontend Core Code
│   ├── components/             # React UI components (KPIs, timelines, charts)
│   │   ├── AnalysisProgressGraph.tsx    # Evidence Board step list
│   │   ├── CitationAnalysis.tsx         # Citation bar chart & trend line
│   │   ├── RetractionAlert.tsx          # Confirmed retraction list (scroll limited)
│   │   └── ...
│   ├── integrations/
│   │   └── supabase/
│   │       └── client.ts       # Transparent Supabase Mock Bridge
│   └── pages/                  # Vite app pages (Dashboard Index, NotFound)
│
├── .env                        # Local database & API credentials (Excluded from Git!)
├── .env.example                # Template for environment settings
├── tailwind.config.ts          # Stylesheet tokens
└── package.json                # Project dependencies & startup scripts
```

---

## 🔒 Security & Git Compliance

To maintain strict security protocols, the application enforces the following rules:
1. **Untracked Environment Settings**: The `.env` file is excluded from Git index tracking (`git rm --cached .env`) to prevent leakage of local passwords and API tokens.
2. **Template Distribution**: [.env.example](file:///.env.example) serves as the secure distribution template.
3. **Local Database Isolation**: Database tables and indexes are stored entirely on the local user instance, with no data transmitted to cloud syncs.
