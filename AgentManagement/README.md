# Agent Management System

MERN stack application for managing agents and distributing CSV data.

## Setup

**Backend:**
```bash
cd backend
npm install
npm run seed    # creates admin account
npm run dev     # starts on port 5000
```

**Frontend:**
```bash
cd frontend
npm install
npm start       # starts on port 3000
```

## Default Admin
- **Email:** admin@example.com
- **Password:** admin123

## CSV Format
Columns (in order): FirstName, Phone, Notes
Accepted: `.csv`, `.xlsx`, `.xls`

Items are distributed equally among all agents.
