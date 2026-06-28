# 🚗 VehicleVault

> **An AI-powered full-stack vehicle management platform that combines Bluetooth-assisted trip tracking, GPS distance monitoring, automated odometer updates, expense management, service history, smart reminders, and vehicle analytics into one modern application.**

---

## 📌 Overview

VehicleVault is a modern vehicle intelligence platform built to simplify vehicle ownership and maintenance management.

The application enables users to manage multiple vehicles, monitor mileage, track fuel and maintenance expenses, maintain service records, receive timely reminders, and gain valuable insights through analytics. It also incorporates a Bluetooth-assisted trip tracking workflow with automatic odometer update logic and an AI-powered assistant for intelligent vehicle recommendations.

Built using **React.js**, **TypeScript**, **Supabase**, **PostgreSQL**, **Vite**, and **Gemini AI**, VehicleVault provides a secure, scalable, and responsive experience across devices.

---

# ✨ Features

## 🔐 Authentication & Security

- Secure authentication using Supabase Auth
- Email & Password Sign Up / Login
- Password Reset
- User-specific data isolation
- Secure cloud database storage

---

## 🚘 Multi-Vehicle Management

- Add and manage multiple vehicles
- Store vehicle specifications
- Upload vehicle images
- Set a primary vehicle
- Separate records for every vehicle

---

## 📡 Smart Trip Tracking

- Bluetooth-assisted trip tracking workflow
- GPS distance monitoring
- Automatic trip detection logic
- Intelligent odometer update workflow
- Reduced manual mileage entry
- Improved mileage accuracy

---

## 📈 Odometer Management

- Automatic mileage synchronization
- Manual odometer updates
- Historical mileage records
- Mileage correction support
- Vehicle usage analytics

---

## 💰 Expense Management

- Fuel expense tracking
- Service expense management
- Repair expense tracking
- Toll & Parking expense tracking
- Insurance expense tracking
- Monthly expense reports
- Expense categorization
- Interactive charts and analytics

---

## 🔧 Service History

- Complete maintenance records
- Service history timeline
- Workshop information
- Service notes
- Repair cost tracking
- Upcoming maintenance planning

---

## ⏰ Smart Reminder System

- Insurance renewal reminders
- Service due reminders
- PUC renewal reminders
- Road tax reminders
- Priority-based notifications

---

## 🤖 AI Assistant

Powered by **Gemini AI**

- Vehicle maintenance recommendations
- Intelligent vehicle insights
- Context-aware assistance
- Future-ready AI integration

---

## 👤 User Profile

- Profile management
- Avatar upload
- Contact information updates
- Account management

---

## 📊 Analytics Dashboard

- Monthly expense analysis
- Mileage trends
- Vehicle usage statistics
- Expense category visualization
- Interactive reports

---

## 📱 User Experience

- Mobile-first responsive design
- Premium dark theme UI
- Fast and lightweight interface
- Clean dashboard
- Optimized user workflow

---

# 🛠 Tech Stack

## Frontend

- React.js
- TypeScript
- Vite
- React Router DOM

## Backend

- Supabase
- PostgreSQL
- Supabase Authentication
- Supabase Storage

## Data Visualization

- Recharts

## AI

- Gemini AI

## UI

- Lucide React
- Custom Responsive CSS

---

# 📂 Project Structure

```
vehicle-vault/
│
├── src/
│   ├── components/
│   ├── pages/
│   ├── hooks/
│   ├── services/
│   ├── utils/
│   └── assets/
│
├── supabase/
│   └── schema.sql
│
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
└── vite.config.ts
```

---

# ⚙️ Environment Variables

Create a `.env` file in the project root.

```env
VITE_SUPABASE_URL=your_supabase_project_url

VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

---

# 🚀 Installation

### Clone Repository

```bash
git clone https://github.com/nakul2707/VehicleVault.git
```

### Move into Project

```bash
cd VehicleVault
```

### Install Dependencies

```bash
npm install
```

### Start Development Server

```bash
npm run dev
```

The application will run at:

```
http://localhost:5173
```

---

# 🗄 Database Setup

1. Create a Supabase account.
2. Create a new Supabase project.
3. Open the SQL Editor.
4. Execute:

```
supabase/schema.sql
```

5. Configure the `.env` file.
6. Run the application.

---

# 📋 Major Modules

| Module | Description |
|---------|-------------|
| Authentication | Secure Login & Signup |
| Vehicle Management | Manage Multiple Vehicles |
| Trip Tracking | Bluetooth-assisted trip tracking workflow |
| Odometer Logger | Mileage Tracking |
| Expense Tracker | Fuel & Maintenance Expenses |
| Service History | Complete Maintenance Records |
| Reminder System | Smart Notifications |
| Analytics Dashboard | Reports & Insights |
| AI Assistant | Gemini-powered recommendations |

---

# 🎯 Future Enhancements

- Real OBD-II Bluetooth integration
- Live GPS tracking
- Fuel efficiency prediction using Machine Learning
- Predictive maintenance recommendations
- AI-powered vehicle health scoring
- Cloud synchronization
- PDF report generation
- Push notifications
