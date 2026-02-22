# 🎮 ISTE SQL Event - SQL Escape Room

An interactive SQL-based escape room game with a stunning landing page. Test your SQL skills by solving puzzles to progress through security levels!

## ✨ Features

- **Interactive Landing Page** - React + Vite with physics-based animations
- **5 SQL Challenge Levels** - Progressive difficulty from basic queries to subqueries
- **Blind Sandbox Mode** - Only schema visible, no data preview
- **Real-time SQL Validation** - Server-side execution using alasql
- **Access Code System** - Unique codes for each solved puzzle
- **Cyberpunk UI** - WebGL shader backgrounds and glowing effects

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/iste-sql-event.git
cd iste-sql-event

# Install dependencies for both apps
npm install
cd sql-escape-room && npm install && cd ..
```

### Running the App

**Terminal 1 - Landing Page (React):**
```bash
npm run dev
# Opens at http://localhost:5173
```

**Terminal 2 - SQL Escape Room (Express):**
```bash
cd sql-escape-room
node server/server.js
# Opens at http://localhost:3000
```

## 🎯 Gameplay

1. **Enter the Arena** from the landing page
2. **Read the Puzzle** - Each level presents a SQL challenge
3. **Write Your Query** - Use the provided schema hints
4. **Execute** - Your query is validated against the correct answer
5. **Enter Access Code** - Receive a unique code upon success
6. **Proceed** - Advance to the next security level

## 📁 Project Structure

```
iste-sql-event/
├── src/                    # React Landing Page
│   ├── components/ui/      # Reusable components (shadcn style)
│   ├── App.jsx            # Main app component
│   └── FallingText.jsx    # Physics-based text animation
│
├── sql-escape-room/        # SQL Game Application
│   ├── public/            # Frontend assets
│   │   ├── index.html     # Game HTML
│   │   ├── script.js      # Game logic
│   │   └── style.css      # Styling
│   └── server/            # Backend
│       ├── server.js      # Express API
│       └── questions.js   # Level data
│
└── package.json           # Root dependencies
```

## 🛠️ Tech Stack

| Component | Technology |
|-----------|------------|
| Landing Page | React 19, Vite, Tailwind CSS |
| Game Frontend | Vanilla JavaScript, CSS |
| Backend | Express.js, Node.js |
| SQL Engine | alasql (in-memory) |
| Physics | Matter.js |
| Shaders | WebGL2/GLSL |

## 📝 SQL Levels

| Level | Topic | Skill |
|-------|-------|-------|
| 1 | WHERE clause | Basic filtering |
| 2 | LIKE operator | Pattern matching |
| 3 | JOIN | Table relationships |
| 4 | GROUP BY, ORDER | Aggregation |
| 5 | Subqueries | Advanced SQL |

## 🔒 Security Features

- SQL injection protection (blocks DROP/DELETE/INSERT/UPDATE)
- Ephemeral sandbox databases per request
- No correct answers exposed to frontend
- Blind sandbox (schema only, no data preview)

## 📄 License

MIT License - Feel free to use for your events!

---

Made with ❤️ for ISTE SQL Event
