# Research Integrity Evaluation System

A comprehensive tool for analyzing researcher profiles to identify publication patterns, retractions, citation quality, collaboration networks, and research field expertise. This system provides a detailed integrity score and visual insights to help evaluate the reliability and impact of academic research.

## Features

- **Researcher Analysis**: Analyze individual researchers using their Google Scholar ID or Profile URL.
- **Batch Analysis**: Support for analyzing multiple researchers simultaneously.
- **Integrity Scoring**: Automated scoring system (0-100) based on weighted criteria:
  - Publication Number Anomalies
  - Retraction History
  - Citation Quality
- **Interactive Visualizations**:
  - Publication Timeline
  - Collaboration Networks
  - Research Field Distribution
  - Citation Trends (Highest/Lowest cited papers)
  - Journal Quality Analysis (Q1-Q4 tiers)
- **Risk Detection**: Automatic detection of retractions and publication anomalies.
- **PDF Reporting**: Export detailed analysis reports for offline review.

## Tech Stack

This project is built with a modern web stack:

- **Frontend**:
  - [Vite](https://vitejs.dev/) - Build tool
  - [React](https://react.dev/) - UI Library
  - [TypeScript](https://www.typescriptlang.org/) - Type safety
  - [shadcn-ui](https://ui.shadcn.com/) - UI Components
  - [Tailwind CSS](https://tailwindcss.com/) - Styling
  - [Recharts](https://recharts.org/) - Data Visualization
  - [Lucide React](https://lucide.dev/) - Icons

- **Backend / Services**:
  - [Supabase](https://supabase.com/) - Backend as a Service
  - [Supabase Edge Functions](https://supabase.com/docs/guides/functions) - Serverless compute (Deno)
  - [SERP API](https://serpapi.com/) - Google Scholar Data Source

## Setup & Installation

### Prerequisites

- Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)
- Supabase CLI installed (for local function development)

### Installation

1. **Clone the repository**
   ```sh
   git clone <YOUR_GIT_URL>
   cd <YOUR_PROJECT_NAME>
   ```

2. **Install dependencies**
   ```sh
   npm install
   ```

3. **Environment Setup**
   The application relies on Supabase Edge Functions which require the `SERP_API_KEY` environment variable.
   
   If running locally with Supabase:
   ```sh
   cp .env.example .env
   # Add your SERP_API_KEY to .env
   ```

4. **Start the development server**
   ```sh
   npm run dev
   ```

## Usage

1. Open the application in your browser (usually `http://localhost:8080`).
2. **Single Analysis**: Enter a Google Scholar ID or Profile URL in the input field and click "Analyze".
3. **Batch Analysis**: Switch to the "Batch Analysis" tab to input multiple IDs/URLs.
4. **Review Results**: Explore the generated dashboard containing scores, timelines, and network graphs.
5. **Export**: Click the "Export PDF" button to save the report.

## Deployment

This project can be deployed to any static hosting service (Vercel, Netlify, etc.) combined with a Supabase backend.

1. Build the project:
   ```sh
   npm run build
   ```
2. Deploy the `dist` folder.
3. Ensure your Supabase project is set up and the `analyze-researcher` function is deployed with the `SERP_API_KEY` secret set.

## License

[MIT](LICENSE)
