server/
├── src/
│   ├── config/            # Environment variables and database connections
│   │   ├── db.js
│   │   └── env.js
│   ├── controllers/       # Lean request/response handlers
│   │   ├── authController.js
│   │   └── userController.js
│   ├── services/          # Core business logic and rules
│   │   ├── authService.js
│   │   └── userService.js
│   ├── models/            # Database schemas/ORM definitions (Mongoose, Prisma, etc.)
│   │   ├── User.js
│   │   └── Post.js
│   ├── routes/            # API endpoint definitions mapping paths to controllers
│   │   ├── authRoutes.js
│   │   └── userRoutes.js
│   ├── middlewares/       # Custom middleware (auth checks, error handling, validation)
│   │   ├── authMiddleware.js
│   │   └── errorHandler.js
│   ├── utils/             # Helper functions, formatters, and reusable tools
│   │   └── logger.js
│   ├── app.js             # Express/FastAPI app initialization & middleware mounting
│   └── server.js          # Entry point that starts the HTTP server
├── .env                   # Local environment variables (API keys, DB URIs)
├── .gitignore             # Files/folders to ignore in Git
└── package.json           # Dependencies and scripts
