# Vehicle Vault 🚗💨

Vehicle Vault is a premium, mobile-first, dark automotive-themed web application designed to help users track their vehicles, manage fuel & other expenses, log detailed service histories, log odometer readings, and set timely reminders. 

## Features

- **Auth System**: Email/password signup, login, and secure password resets powered directly by Supabase Auth.
- **Multiple Vehicles Support**: Add multiple vehicles, upload photos, set custom specs (Brand, Model, Year, Color, Fuel Type, Transmission, Reg Number), and select a primary vehicle.
- **Interactive Switcher**: Instantly switch vehicles from the top menu or dashboard.
- **Odometer Logger**: Track mileage, add notes, log odometer correction entries, and check chronological mileage history.
- **Service History**: Log maintenance tasks (General, Oil Change, Tyre, Brake, AC, etc.) with dates, cost, workshop name, parts notes, and next service projections.
- **Expense Tracker**: Categorized expenses (Fuel, Service, Repair, Toll, Insurance, Parking, etc.) with detailed charts (recharts) showing monthly breakdowns and category pies.
- **Reminders Manager**: Stay on top of Insurance renewals, PUC tests, services, and road tax with active priority indicators.
- **User Profile**: Custom avatars (with Supabase Storage upload), contact number updates, and account management.

## Tech Stack

- **Core**: React 18, TypeScript, Vite
- **Router**: React Router DOM v6
- **Styling**: Vanilla CSS (Premium design system tokens, responsive mobile-first shell)
- **Database, Auth & Storage**: Supabase (Serverless PostgreSQL database with row-level security)
- **Visuals**: Recharts (for expense summaries), Lucide React (icons)

## Quick Start

### 1. Prerequisite - Supabase Database Setup

1. Create a free account at [Supabase](https://supabase.com).
2. Create a new project.
3. Open the **SQL Editor** in Supabase and paste the contents of the `supabase/schema.sql` file. Run the script to initialize tables, row-level security (RLS) policies, storage buckets (`vehicle-images` and `avatars`), and triggers.

### 2. Environment Configuration

1. In the root directory, rename `.env.example` to `.env`.
2. Fill in your Supabase Project URL and API Key:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key-here
   ```

### 3. Install and Run Locally

1. Open a terminal inside the project directory:
   ```bash
   cd vehicle-vault
   ```
2. Install npm packages:
   ```bash
   npm install
   ```
3. Start the Vite local development server:
   ```bash
   npm run dev
   ```
4. Open the link displayed in the terminal (typically `http://localhost:5173`) in your browser.

### 4. Build for Production

To create a optimized static production bundle:
```bash
npm run build
```
The output files will be created in the `dist/` directory, ready to be hosted on Netlify, Vercel, or GitHub Pages.
