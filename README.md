# Research Integrity Evaluation System (Local Edition)

A comprehensive, state-of-the-art system designed to evaluate academic research integrity. This tool analyzes researcher profiles, tracks publications over time, detects potential retractions from the **Retraction Watch** database, evaluates citation impact, and constructs collaboration networks.

Now migrated to run **completely locally** using a local PostgreSQL database and Node.js/Express server!

---

## Key Architectures (Local Edition)

- **Vite & React Frontend**: Modern reactive user interface.
- **Express & TypeScript Backend**: Local high-performance API server.
- **PostgreSQL Database**: A local relational database running on your computer. Fully viewable, editable, and auditable using **pgAdmin 4**.
- **Transparent Mocking Bridge**: Replaces the cloud Supabase client. Queries like `supabase.from('retractions').select(...)` and edge function invocations are seamlessly bridged to your local Express backend with zero performance overhead.

---

## Getting Started

### 1. Prerequisites

Before setting up the project, please ensure you have the following installed on your machine:
- **Node.js** (v18 or higher)
- **PostgreSQL Server & pgAdmin 4** (Already installed on your PC!)

---

### 2. Environment Configurations

1. Open the `.env` file in the root of the project.
2. Edit the PostgreSQL database connection credentials:
   ```env
   PGHOST=localhost
   PGUSER=postgres
   PGPASSWORD=YOUR_POSTGRES_PASSWORD   # <- Replace with your local pgAdmin/Postgres password
   PGPORT=5432
   PGDATABASE=research_guardian         # <- Keep default (automatically created by our script)
   ```
3. Acquire a **SerpAPI Key** to fetch Google Scholar profiles:
   - Sign up for a free account at [SerpAPI](https://serpapi.com/) (includes 100 free searches/month).
   - Paste your key in `.env`:
     ```env
     SERP_API_KEY=your_serpapi_key_here
     ```

---

### 3. Initialize the Local PostgreSQL Database

We have provided a fully automated database setup script that will check your Postgres instance, create the database, table structures, crypto extensions, and optimized search indexes.

Simply run the following command in your terminal:
```sh
npm run db:init
```

Once completed, you can open **pgAdmin 4** and you will see:
- A new database: `research_guardian`
- Three new tables under schemas -> public -> tables:
  1. `retractions`: Holds retraction watch database records.
  2. `retraction_source_state`: Stores CSV state tracking.
  3. `retraction_sync_runs`: Tracks active CSV processing runs.
- Indexes: `idx_retractions_author`, `idx_retractions_doi`, and `idx_retractions_pubmed` to ensure query speeds are lightning-fast.

---

### 4. Run the Application

To start both the front-end Vite development server and the back-end Express server concurrently, run:
```sh
npm run dev
```

Vite will launch the web application (typically at `http://localhost:8080` or `http://localhost:5173`), and the Express backend will start listening for API connections on `http://localhost:3000`.

---

### 5. Import the Retraction Watch Database

The system checks Google Scholar articles against retraction watch records. To enable this, you need to populate your local database:

1. Download the Retraction Watch database CSV file (e.g. from GitLab/Retraction Watch).
2. Open the Research Guardian web interface.
3. Click on the **Database Sync** or **Upload CSV** section.
4. Drag-and-drop or select your downloaded `retraction_watch.csv` file.
5. The local Express server will receive the file, parse the records, and high-speed batch-insert/upsert all rows directly into your local PostgreSQL database!
6. Once completed, all researcher evaluations will automatically perform phonetic and fuzzy matching against your local PostgreSQL database tables!

---

## Project Structure

```
├── server/                     # Local Express & PostgreSQL Server
│   ├── index.ts                # API server endpoints & matching algorithms
│   ├── db.ts                   # PostgreSQL connection pooling setup
│   └── init-db.ts              # Database auto-generation script
│
├── src/                        # React Frontend Core Code
│   ├── components/             # React UI components (Metrics, timelines, graphs)
│   ├── integrations/
│   │   └── supabase/
│   │       └── client.ts       # Transparent Supabase Mock Bridge
│   └── pages/                  # Vite app pages (Dashboard Index, NotFound)
│
├── .env                        # Local database & API credential variables
└── package.json                # Project dependencies & startup scripts
```

---

## Features & Scopes

- **Phonetic Name Matching (Soundex)**: Handles academic name differences by matching pronunciations.
- **String Distance (Jaro-Winkler & Levenshtein)**: Handles minor spelling deviations and initials in publication authorship fields.
- **Definitive DOI & PubMed Matchers**: Cross-checks publication identifiers for 100% accurate database verification.
- **Publication Anomaly Analysis**: Evaluates publication spikes or suspicious outputs per year.
- **Citation Evaluation**: Processes h-index and citation volumes to generate research impact scores.
- **Offline PDF Generation**: Exports complete integrity evaluations as premium PDF records.
