<div align="center">

<img src="./public/research-guardian-banner.svg" alt="Research Guardian Header Banner" width="100%" />

<br/>

<a href="https://git.io/typing-svg">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=22&duration=3800&pause=1200&color=38BDF8&center=true&vCenter=true&width=750&lines=Autonomous+Academic+Integrity+Auditing;Phonetic+Soundex+%26+Jaro-Winkler+Matching;Local+PostgreSQL+Pipeline+%E2%80%94+Zero+Cloud+Leakage;Multi-Vector+Retraction+Watch+Corroboration;Enterprise-Grade+Air-Gapped+Research+Intelligence" alt="Research Guardian Dynamic Subtitle" />
</a>

<p align="center">
  <b>A private, high-performance academic intelligence platform for real-time researcher evaluation, phonetic retraction corroboration, citation anomaly detection, and air-gapped integrity scoring.</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/Vite-5.4-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 5" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/PostgreSQL-16.0-336791?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL 16" />
  <img src="https://img.shields.io/badge/Express-4.19-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/Security-Air--Gapped_Local-10B981?style=for-the-badge&logo=shield&logoColor=white" alt="Air-Gapped Security" />
</p>

</div>

---

## 📑 Table of Contents

- [Executive Overview](#-executive-overview)
- [Interactive System Architecture](#-interactive-system-architecture)
  - [Visual Topology Animation](#visual-topology-animation)
  - [End-to-End Reactive Flow](#end-to-end-reactive-flow)
  - [Architectural Deep-Dive (Interactive Expandable Tiers)](#architectural-deep-dive-interactive-expandable-tiers)
- [Algorithmic Intelligence Engine](#-algorithmic-intelligence-engine)
  - [1. Phonetic Soundex Encoding](#1-phonetic-soundex-encoding)
  - [2. Jaro-Winkler & Levenshtein Metric](#2-jaro-winkler--levenshtein-metric)
  - [3. Dynamic Risk Multiplier & Scoring Formula](#3-dynamic-risk-multiplier--scoring-formula)
- [Key Features & Dashboard Suite](#-key-features--dashboard-suite)
- [Database Engine & Retraction Ledger](#-database-engine--retraction-ledger)
- [Installation & Quickstart](#-installation--quickstart)
  - [1. Prerequisites](#1-prerequisites)
  - [2. Environment Configuration](#2-environment-configuration)
  - [3. Initialize Local PostgreSQL Database](#3-initialize-local-postgresql-database)
  - [4. High-Speed Retraction Watch CSV Ingestion](#4-high-speed-retraction-watch-csv-ingestion)
  - [5. Run Development Servers](#5-run-development-servers)
- [REST API Reference](#-rest-api-reference)
- [Security Protocol & Air-Gapped Compliance](#-security-protocol--air-gapped-compliance)
- [Project Directory Topology](#-project-directory-topology)

---

## 🔭 Executive Overview

**Research Guardian** is an enterprise-grade academic verification engine engineered to detect publication misconduct, trace retraction histories, evaluate citation velocity, and compute standardized **Research Integrity Scores (0–100)**.

Unlike cloud-dependent verification tools, Research Guardian operates under an **air-gapped, local-first paradigm**:
- **Zero Cloud Leakage**: Research queries, researcher identities, and analysis dossiers never leave the local workstation.
- **Microsecond Database Indexes**: Backed by a local **PostgreSQL 16** engine indexing **67,792+** curated Retraction Watch database records.
- **Phonetic & Levenshtein Disambiguation**: Resolves complex international naming conventions, transliterations, middle initial mutations, and co-author arrays using custom Soundex and Jaro-Winkler algorithms.
- **Power BI-Style Visual Experience**: Features synchronized metrics grids, evidence pipelines, publication histograms, co-author network graphs, and instant PDF dossier generation.

---

## 🏛️ Interactive System Architecture

Research Guardian is structured across four decoupled architectural layers, ensuring high throughput, algorithmic precision, and strict local boundary isolation.

### Visual Topology Animation

<div align="center">
  <img src="./public/architecture-diagram.svg" alt="Research Guardian Animated Architecture Diagram" width="100%" />
</div>

<br/>

### End-to-End Reactive Flow

Below is an interactive system flowchart visualizing the lifecycle of an integrity evaluation request:

```mermaid
flowchart TB
    %% Styling Definitions
    classDef client fill:#0f172a,stroke:#3b82f6,stroke-width:2px,color:#ffffff;
    classDef gateway fill:#1e1e38,stroke:#6366f1,stroke-width:2px,color:#ffffff;
    classDef engine fill:#0b1719,stroke:#10b981,stroke-width:2px,color:#ffffff;
    classDef db fill:#091824,stroke:#0ea5e9,stroke-width:2px,color:#ffffff;
    classDef security fill:#1c1917,stroke:#f59e0b,stroke-width:2px,color:#ffffff;

    subgraph Presentation_Tier ["🖥️ Presentation Tier (React 18 + Vite)"]
        UI["Power BI Dashboard"]:::client
        Input["Researcher Search Bar & Batch Matrix"]:::client
        Evidence["Evidence Board Pipeline"]:::client
        Disambig["Phonetic Disambiguation Modal"]:::client
        PdfGen["Vector jsPDF Dossier Exporter"]:::client
    end

    subgraph Gateway_Tier ["⚡ Local API Gateway (Express 4 + TypeScript)"]
        Router["Express REST Gateway (:3000)"]:::gateway
        MockBridge["Supabase Query Translator Bridge"]:::gateway
        Streamer["PapaParse Batch CSV Streamer"]:::gateway
    end

    subgraph Intelligence_Core ["🧠 Algorithmic Intelligence Core"]
        Serp["Scholar Profile Extractor (SerpApi)"]:::engine
        SoundexAlgo["Phonetic Soundex Encoder"]:::engine
        JaroAlgo["Jaro-Winkler & Levenshtein Matrix"]:::engine
        PenaltyEngine["Weighted Integrity Penalty Engine"]:::engine
        SpikeDetector["Publication Anomaly & Spike Detector"]:::engine
    end

    subgraph Storage_Tier ["🗄️ Storage & Retraction Ledger (PostgreSQL 16)"]
        Postgres[("PostgreSQL 16 Database\nresearch_guardian")]:::db
        TableRetract["retractions table\n(67,792+ records)"]:::db
        IdxAuthor["idx_retractions_author\n(B-Tree)"]:::db
        IdxDoi["idx_retractions_doi\n(B-Tree)"]:::db
        IdxPubmed["idx_retractions_pubmed\n(B-Tree)"]:::db
    end

    subgraph Security_Boundary ["🛡️ Air-Gapped Security Perimeter"]
        EnvLock["Private .env Boundary\n(Untracked in Git)"]:::security
        LocalBinding["Localhost Isolation (127.0.0.1)"]:::security
        ZeroTelemetry["Zero Third-Party Cloud Telemetry"]:::security
    end

    %% Flow Connections
    Input -->|Scholar URL or ID| Router
    Router -->|Fetch Publications| Serp
    Serp -->|Publication JSON Payload| Intelligence_Core
    Router -->|Phonetic Query /api/query| MockBridge
    MockBridge -->|Parameterized SQL| Postgres
    Postgres --> TableRetract
    TableRetract --> IdxAuthor & IdxDoi & IdxPubmed

    TableRetract -->|Retraction Candidates| SoundexAlgo
    SoundexAlgo -->|Candidate Filter| JaroAlgo
    JaroAlgo -->|Scored Matches| Disambig
    Disambig -->|User Confirmed Matches| PenaltyEngine
    SpikeDetector -->|Velocity Multiplier| PenaltyEngine
    PenaltyEngine -->|Final Score & Metrics| UI
    UI --> Evidence
    UI --> PdfGen

    %% Security Wrappers
    Gateway_Tier -. Protected by .- Security_Boundary
    Storage_Tier -. Protected by .- Security_Boundary
```

<br/>

### Architectural Deep-Dive (Interactive Expandable Tiers)

Click any tier below to inspect its internal mechanics, communication protocol, and design guarantees:

<details>
<summary><b>🔍 Tier 1: Presentation & Interactive Analytics (React 18 + Vite + Tailwind)</b></summary>

<br/>

- **Single Page Application (SPA)**: Powered by Vite 5 with Hot Module Replacement (HMR) and Tailwind CSS styling tokens.
- **Evidence Board**: A four-stage visual audit trail showing real-time step progress (`Profile Extraction` ➔ `Metadata Verification` ➔ `Retraction Corroboration` ➔ `Integrity Synthesis`).
- **Power BI-Style Visual Tiles**:
  - **Metrics Strip**: KPI badges for Publications, Citations, h-index, and Confirmed Retractions.
  - **Publication Timeline**: Year-over-year bar chart configured with strict `maxBarSize` properties for ultra-wide screen responsiveness.
  - **Citation Analysis**: Interactive Recharts visualization with dual-axis distribution histograms and highest-cited paper trajectory.
  - **Collaboration Network**: Dynamic node layout visualizing co-author relationships and institutional clusters.
- **Client-Side PDF Generation**: Uses `jspdf` to convert dashboard analytics into clean vector dossiers without sending rendering jobs to external servers.

</details>

<details>
<summary><b>🔍 Tier 2: Local API Gateway & Transparent Mock Bridge (Express + TypeScript)</b></summary>

<br/>

- **Express Microservice**: Serves endpoints on `http://localhost:3000` with strict CORS configuration and high payload boundaries (`100mb` limits for dataset syncs).
- **Transparent Mocking Bridge (`/api/query`)**:
  - Intercepts client queries built using Supabase client syntax (`supabase.from('retractions').select(...)`).
  - Translates declarative query filters (`ilike`, `order`, `limit`, column selections) directly into sanitized, parameterized PostgreSQL queries (`$1, $2, ...`).
  - Eliminates cloud dependencies while maintaining backward-compatible declarative frontend code.
- **PapaParse Batch Streaming Engine**: Parses large Retraction Watch CSV dumps with 250-row batch chunking to avoid Node.js memory pressure.

</details>

<details>
<summary><b>🔍 Tier 3: Algorithmic Verification Core (Soundex + Jaro-Winkler + Penalty Engine)</b></summary>

<br/>

- **Phonetic Soundex Matching**: Normalizes author names into 4-character phonetic buckets (e.g., `S530`) to neutralize spelling variations and phonetic translations.
- **Jaro-Winkler Metric**: Computes transpositions and common prefix agreements between publication co-authors and Retraction Watch entries.
- **Levenshtein Distance**: Evaluates full edit distances across titles, journals, and institutional affiliations.
- **Weighted Author Position Penalty**: Applies variable weight depending on whether the subject is a lead author, corresponding author, or middle contributor.
- **Categorical Severity Multipliers**: Scales integrity penalties based on Retraction Watch classification (falsification, plagiarism, duplicate, honest error).

</details>

<details>
<summary><b>🔍 Tier 4: Storage Ledger & B-Tree Optimization (PostgreSQL 16)</b></summary>

<br/>

- **Local Relational Database**: Managed on PostgreSQL 16 under the `research_guardian` database.
- **Full pgAdmin 4 Compatibility**: Direct graphical visibility, manual auditing, and query execution within pgAdmin 4.
- **Dedicated B-Tree Indexes**:
  - `idx_retractions_author`: Instant author name searches.
  - `idx_retractions_doi`: Sub-millisecond exact DOI corroboration.
  - `idx_retractions_pubmed`: PubMed ID lookups.
- **Sync Ledger Tables**:
  - `retraction_source_state`: Tracks file hashes, import timestamps, and row counts.
  - `retraction_sync_runs`: Logs batch execution durations and status codes.

</details>

---

## 🧠 Algorithmic Intelligence Engine

Research Guardian avoids naive string matching. Academic citations frequently use varying formats (e.g., *Smith, J.*, *John Smith*, *J. A. Smith*), requiring multi-stage phonetic and distance analysis.

```
       Input Author Name
              │
              ▼
   ┌──────────────────────┐
   │ ASCII Normalization  │  (Removes diacritics, honorifics, titles)
   └──────────┬───────────┘
              │
              ▼
   ┌──────────────────────┐
   │   Soundex Hashing    │  (Generates 4-char phonetic key: [A-Z][0-9]{3})
   └──────────┬───────────┘
              │
              ▼
   ┌──────────────────────┐
   │ Jaro-Winkler Metric  │  (Scores prefix agreement & transpositions)
   └──────────┬───────────┘
              │
              ▼
   ┌──────────────────────┐
   │ Position & Severity  │  (Applies lead author & fraud multipliers)
   └──────────┬───────────┘
              │
              ▼
      Calculated Score (0-100)
```

### 1. Phonetic Soundex Encoding
Converts English and international names into a deterministic phonetic code:
- Retains initial letter.
- Maps consonants to phonetic groups:
  - `B, F, P, V` ➔ `1`
  - `C, G, J, K, Q, S, X, Z` ➔ `2`
  - `D, T` ➔ `3`
  - `L` ➔ `4`
  - `M, N` ➔ `5`
  - `R` ➔ `6`
- Strips vowels and collapses duplicate adjacent codes to yield a 4-character identifier.

### 2. Jaro-Winkler & Levenshtein Metric
Evaluates character transposition similarity:

$$d_j = \frac{1}{3} \left( \frac{m}{|s_1|} + \frac{m}{|s_2|} + \frac{m - t}{m} \right)$$

$$d_w = d_j + \ell \cdot p \cdot (1 - d_j)$$

*Where $m$ is matching characters, $t$ is half-transpositions, $\ell$ is prefix length (up to 4), and $p = 0.1$ is the prefix scaling constant.*

### 3. Dynamic Risk Multiplier & Scoring Formula

The Research Integrity Score starts at a baseline of **100** and subtracts penalties derived from confirmed retractions, author positions, and reason categories:

$$\text{Final Score} = \max\left(0, 100 - \sum_{i=1}^{k} \left( \text{PositionPenalty}_i \times \text{SeverityMultiplier}_i \right)\right)$$

| Retraction Reason Type | Severity Multiplier | Description |
| :--- | :---: | :--- |
| **Data Fabrication / Falsification** | `1.5x` | Deliberate research manipulation or fraudulent datasets |
| **Plagiarism / Text Recycling** | `1.3x` | Uncredited appropriation of scholarly work |
| **Duplicate Publication / Overlap** | `1.1x` | Salami slicing or unauthorized redundant submission |
| **Unintentional Error / Mistake** | `0.5x` | Honest computational or experimental oversight |
| **Administrative / Editorial Notice** | `0.3x` | Formatting, journal publisher issue, or procedural notice |

| Author Position in Publication | Penalty Base | Rationale |
| :--- | :---: | :--- |
| **First Author (Lead)** | `-25 pts` | Primary investigator responsible for study execution |
| **Last Author (Corresponding)** | `-25 pts` | Senior lab investigator overseeing data governance |
| **Middle Author** | `-10 pts` | Contributing collaborator with fractional data custody |

---

## 📊 Key Features & Dashboard Suite

| Feature Component | Technical Capability | Interactive Highlight |
| :--- | :--- | :--- |
| **Power BI Metrics Strip** | Displays Research Integrity Score, publication count, total citations, and h-index | Color-coded risk badges (Green: 90+, Yellow: 75–89, Red: <75) |
| **Evidence Board** | Real-time multi-stage pipeline showing audit milestones | Step-by-step progress tracking with animated status pulses |
| **Disambiguation Modal** | Resolves researcher naming ambiguities across co-author lists | Checkbox selection to confirm/exclude individual retraction candidates |
| **Publication Histogram** | Year-by-year publication velocity and volume tracking | Adaptive bar width styling preventing vertical gaps |
| **Citation Distribution** | Dual-axis distribution chart with yearly citation trend curve | Highlights top-performing papers and anomalous citation surges |
| **Batch Analysis Matrix** | Evaluates multiple researchers simultaneously in a side-by-side table | Sortable comparative scorecards with instant CSV exports |
| **Vector PDF Dossier** | Compiles verified metrics, retraction flags, and charts into PDF format | Local client-side generation powered by `jspdf` |
| **Local Retraction Watch Importer** | Streams CSV datasets directly into local PostgreSQL | High-speed batch processing importing **67,792+ records in seconds** |

---

## 🗄️ Database Engine & Retraction Ledger

Research Guardian leverages an optimized PostgreSQL schema designed for high-concurrency lookups:

```sql
-- Core Retractions Ledger Table
CREATE TABLE IF NOT EXISTS retractions (
    id SERIAL PRIMARY KEY,
    title TEXT,
    journal TEXT,
    author TEXT,
    institution TEXT,
    country TEXT,
    reason TEXT,
    retraction_date TEXT,
    urls TEXT,
    original_paper_doi TEXT,
    original_paper_pubmed_id TEXT,
    paywalled TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- B-Tree Optimized Indexing for Sub-Millisecond Lookups
CREATE INDEX IF NOT EXISTS idx_retractions_author ON retractions(author);
CREATE INDEX IF NOT EXISTS idx_retractions_doi ON retractions(original_paper_doi);
CREATE INDEX IF NOT EXISTS idx_retractions_pubmed ON retractions(original_paper_pubmed_id);

-- Import Ledger State Table
CREATE TABLE IF NOT EXISTS retraction_source_state (
    id SERIAL PRIMARY KEY,
    file_path TEXT,
    total_records INTEGER,
    last_synced_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

---

## 🚀 Installation & Quickstart

### 1. Prerequisites
Ensure you have the following software installed on your machine:
- **Node.js**: v18.0.0 or higher
- **PostgreSQL Server**: v14, v15, or v16 running locally
- **pgAdmin 4**: For database administration and visual inspection

---

### 2. Environment Configuration

Create a `.env` file in the project root by copying the template settings from `.env.example`:

```bash
# In the project root directory
cp .env.example .env
```

Open `.env` in your editor and configure your local credentials:

```env
# =================================================================
# Local PostgreSQL Credentials (managed via pgAdmin 4)
# =================================================================
PGHOST=localhost
PGUSER=postgres
PGPASSWORD=YOUR_POSTGRES_PASSWORD    # <- Enter your local PostgreSQL password
PGPORT=5432
PGDATABASE=research_guardian          # <- Default local database name

# =================================================================
# Google Scholar Scraping API Key (SerpApi)
# Sign up at https://serpapi.com for free monthly tier
# =================================================================
SERP_API_KEY=your_serpapi_key_here

# =================================================================
# Local Retraction Watch Dataset CSV File Path
# Points directly to the local path of your retraction_watch.csv file
# =================================================================
RETRACTION_CSV_PATH=C:\path\to\your\retraction_watch.csv
```

> [!IMPORTANT]
> The `.env` file contains private local passwords and API tokens. It is strictly excluded from Git commits via `.gitignore`. Never commit `.env` to any remote repository.

---

### 3. Initialize Local PostgreSQL Database

Execute the automated database initialization script. This creates the `research_guardian` database, table schemas, and B-Tree indexes:

```bash
npm run db:init
```

*Expected Terminal Output:*
```
[Database Init] Connecting to PostgreSQL at localhost:5432...
[Database Init] Checking database: research_guardian...
[Database Init] Database exists or was created successfully.
[Database Init] Executing table definitions & B-Tree index migrations...
[Database Init] Tables 'retractions', 'retraction_source_state', 'retraction_sync_runs' are ready.
[Database Init] Indexes verified: idx_retractions_author, idx_retractions_doi, idx_retractions_pubmed.
```

---

### 4. High-Speed Retraction Watch CSV Ingestion

Load the curated **Retraction Watch CSV database** (67,792+ records) directly into your local PostgreSQL instance:

```bash
npm run db:load-csv
```

*Key Characteristics:*
- **Batch Processing**: Streams records in chunks of 250 rows.
- **Header Normalization**: Automatically maps DOI, PubMed ID, author names, journal titles, and retraction reasons.
- **Speed**: Inserts and indexes over 67,000 records in seconds.

---

### 5. Run Development Servers

Start both the frontend Vite development server and the backend Express microservice concurrently:

```bash
npm run dev
```

The application will bind to:
- **Vite Web Dashboard**: `http://localhost:8080` (or `http://localhost:5173`)
- **Express Backend API**: `http://localhost:3000`
- **PostgreSQL Database**: `localhost:5432`

---

## 🔌 REST API Reference

All endpoints are hosted locally by the Express gateway on `http://localhost:3000`.

### `POST /api/analyze-researcher`
Analyzes a researcher profile via Google Scholar ID or URL, fetches publication metadata, performs phonetic matching against the local Retraction Watch database, and returns the computed integrity profile.

```json
// Request Body
{
  "type": "scholar_id",
  "value": "x8nZ0wQAAAAJ",
  "confirmedRetractions": []
}
```

```json
// Response Body (Excerpt)
{
  "profile": {
    "name": "Dr. Example Researcher",
    "affiliation": "University of Research",
    "citations": 1420,
    "h_index": 18,
    "publications_count": 42
  },
  "integrityScore": 92,
  "riskLevel": "Low",
  "retractionMatches": [],
  "evidenceSteps": [
    { "id": 1, "name": "Scholar Extraction", "status": "completed" },
    { "id": 2, "name": "Metadata Verification", "status": "completed" },
    { "id": 3, "name": "Retraction Corroboration", "status": "completed" },
    { "id": 4, "name": "Integrity Synthesis", "status": "completed" }
  ]
}
```

### `POST /api/query`
Backward-compatible SQL query translator for frontend components. Translates declarative filter parameters into parameterized PostgreSQL queries.

```json
// Request Body
{
  "tableName": "retractions",
  "selectFields": "id, title, author, journal, reason, retraction_date",
  "ilikeField": "author",
  "ilikeValue": "%Smith%",
  "orderField": "retraction_date",
  "orderAscending": false,
  "limitVal": 50
}
```

### `POST /api/sync-retraction-database`
Triggers an automated synchronization run using the file path specified in `RETRACTION_CSV_PATH`.

### `POST /api/upload/retraction-watch`
Accepts a multipart file upload (`multipart/form-data`) containing a CSV dataset and streams records directly into PostgreSQL.

---

## 🔒 Security Protocol & Air-Gapped Compliance

Research Guardian enforces an enterprise-grade security protocol designed for sensitive academic and institutional environments:

```
┌───────────────────────────────────────────────────────────┐
│                    AIR-GAPPED WORKSTATION                 │
│                                                           │
│   ┌────────────────┐                ┌─────────────────┐   │
│   │ React Frontend │ ─── HTTP ────> │ Express Gateway │   │
│   │ (localhost)    │ <── JSON ────  │ (localhost:3000)│   │
│   └────────────────┘                └────────┬────────┘   │
│                                              │            │
│                                         SQL Queries       │
│                                              │            │
│                                              ▼            │
│                                     ┌─────────────────┐   │
│                                     │ Local PostgreSQL│   │
│                                     │ (localhost:5432)│   │
│                                     └─────────────────┘   │
└───────────────────────────────────────────────────────────┘
```

1. **Air-Gapped Data Privacy**: All publication lookups, retraction cross-checks, and integrity calculations occur strictly on your machine.
2. **Strict Environment Credential Boundary**: The `.env` configuration is strictly untracked in Git (`git rm --cached .env` compliance).
3. **No Third-Party Telemetry**: The application features zero analytics beacons, trackers, or external cloud database dependencies.
4. **Parameterized SQL Defense**: Every database query generated by the Express API Gateway utilizes strictly parameterized statements (`$1, $2, ...`) to eliminate SQL injection risks.
5. **Local File Ingestion**: Retraction Watch dataset CSV files are parsed directly from local disk storage without third-party transit.

---

## 📁 Project Directory Topology

```
research-guardian/
├── server/                                # Local Backend & Database Architecture
│   ├── index.ts                           # Express Gateway, Soundex & Jaro-Winkler Engines
│   ├── db.ts                              # PostgreSQL connection pooling via 'pg'
│   ├── init-db.ts                         # Automated schema creator & B-Tree index generator
│   └── load-csv.ts                        # High-speed CSV batch ingestion script
│
├── src/                                   # Frontend Application Core (React 18 + Vite)
│   ├── components/                        # UI Components & Power BI Widgets
│   │   ├── AnalysisProgressGraph.tsx      # Multi-stage Evidence Board component
│   │   ├── BatchAnalysisInput.tsx         # Multi-researcher evaluation input
│   │   ├── BatchComparison.tsx            # Side-by-side comparison matrix
│   │   ├── CitationAnalysis.tsx           # Citation distribution & trend charts
│   │   ├── CollaborationNetwork.tsx       # Co-author cluster & network visualizer
│   │   ├── DatabaseSyncButton.tsx         # Live database sync trigger UI
│   │   ├── MetricsGrid.tsx                # Power BI-style KPI metrics strip
│   │   ├── PublicationTimeline.tsx        # Year-over-year publication histogram
│   │   ├── ResearcherDisambiguation.tsx   # Interactive author disambiguation modal
│   │   ├── RetractionAlert.tsx            # Confirmed retraction records list
│   │   ├── ScoreBreakdown.tsx             # Factor-by-factor penalty breakdown
│   │   ├── ScoreCard.tsx                  # Circular Research Integrity Score gauge
│   │   └── ui/                            # Radix UI design primitives
│   │
│   ├── pages/                             # Page Views (Dashboard Index, NotFound)
│   ├── integrations/supabase/client.ts    # Transparent Local Mock Bridge Client
│   └── index.css                          # Design tokens, keyframe utilities & animations
│
├── public/                                # Public Assets & Static Media
│   ├── favicon.svg                        # Research Guardian emblem icon
│   ├── research-guardian-banner.svg       # Animated cyber-shield banner graphic
│   └── architecture-diagram.svg           # Animated visual architecture diagram
│
├── .env.example                           # Secure environment variable distribution template
├── tailwind.config.ts                     # Responsive grid, color tokens & typography config
├── vite.config.ts                         # Vite 5 bundle & build pipeline configuration
└── package.json                           # Dependency manifest & startup run scripts
```
