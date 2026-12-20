# Smart Hostel Mess Management System

A centralized, multi-hostel platform for managing students, messes, daily meals, weekly menus, inventory, expenses, payments, outstanding dues, and traceable financial reports across four (and dynamically extensible) college hostels.

## Tech Stack
- **Frontend**: React.js (Vite), Tailwind CSS, Lucide React, Recharts, Axios
- **Backend**: Node.js, Express.js, Zod validation, Helmet, CORS, Morgan, Express Rate Limit
- **Database**: MongoDB & Mongoose
- **Authentication**: JWT & bcrypt (Stage 3)

## Structure
```
smart-hostel-mess/
├── backend/
│   ├── src/
│   │   ├── config/        # Environment validation & MongoDB connection
│   │   ├── controllers/   # Request handlers
│   │   ├── middleware/    # Validation & global error handling
│   │   ├── models/        # Mongoose schemas (Stage 2+)
│   │   ├── routes/        # Express API routes
│   │   ├── utils/         # ApiError, asyncHandler, helpers
│   │   ├── app.js         # Express app configuration
│   │   └── server.js      # Entry point & graceful shutdown
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── src/
    │   ├── components/
    │   ├── hooks/
    │   ├── pages/
    │   ├── services/      # Axios API client
    │   ├── utils/
    │   ├── App.jsx
    │   ├── index.css
    │   └── main.jsx
    ├── .env.example
    ├── index.html
    ├── postcss.config.js
    ├── tailwind.config.js
    └── vite.config.js
```
## Quick Start (Stage 1)
1. Ensure MongoDB is running locally (`mongod`).
2. Backend:
   ```powershell
   cd backend
   copy .env.example .env   # Already generated for local dev; update JWT_SECRET
   npm install
   npm run dev
   ```
3. Frontend (in a second terminal):
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
4. Open `http://localhost:5173` to verify live `/api/health` and MongoDB connectivity.

