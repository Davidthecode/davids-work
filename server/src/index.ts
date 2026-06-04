/**
 * Banking Dashboard API Server
 *
 * TECHNICAL ASSESSMENT NOTES:
 * This is a basic implementation with intentional areas for improvement:
 * - Currently uses in-memory SQLite (not persistent)
 * - Basic error handling
 * - No authentication/authorization
 * - No input validation
 * - No rate limiting
 * - No caching
 * - No logging system
 * - No tests
 *
 * Candidates should consider:
 * - Data persistence
 * - Security measures
 * - API documentation
 * - Error handling
 * - Performance optimization
 * - Code organization
 * - Testing strategy
 */

import express, { Request, Response } from "express";
import cors from "cors";
import sqlite3 from "sqlite3";
import { Database } from "sqlite3";
import { TransactionType } from "./types";

const app = express();
const PORT = 3001;

// Basic middleware setup - Consider additional security middleware
app.use(cors());
app.use(express.json());

// Database setup - Currently using in-memory SQLite for simplicity
// Consider: Production database, connection pooling, error handling
const db: Database = new sqlite3.Database(":memory:", (err) => {
  if (err) {
    console.error("Error opening database:", err);
  } else {
    console.log("Connected to in-memory SQLite database");
    initializeDatabase();
  }
});


// Basic database initialization
// Consider: Migration system, seed data management, error handling
function initializeDatabase() {
  const createTableQuery = `
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      accountNumber TEXT UNIQUE,
      accountType TEXT CHECK(accountType IN ('CHECKING', 'SAVINGS')),
      balance REAL,
      accountHolder TEXT,
      createdAt TEXT
    )
  `;

  const createTransactionsTable = `
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      userId INT REFERENCES accounts(id) UNIQUE,
      type TEXT,
      amount INT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP 
    )
  `;

  db.run(createTableQuery, (err) => {
    if (err) {
      console.error("Error creating table:", err);
    } else {
      console.log("Accounts table created");
      insertSampleData();
    }
  });

  db.run(createTransactionsTable, (err) => {
    if (err) {
      console.error("Error creating table:", err);
    } else {
      console.log("transactions table created");
    }
  });
}

// Sample data insertion
// Consider: Data validation, error handling, transaction management
function insertSampleData() {
  const sampleAccounts = [
    {
      id: "1",
      accountNumber: "1001",
      accountType: "CHECKING",
      balance: 5000.0,
      accountHolder: "John Doe",
      createdAt: new Date().toISOString(),
    },
    {
      id: "2",
      accountNumber: "1002",
      accountType: "SAVINGS",
      balance: 10000.0,
      accountHolder: "Jane Smith",
      createdAt: new Date().toISOString(),
    },
  ];

  const insertQuery = `
    INSERT OR REPLACE INTO accounts (id, accountNumber, accountType, balance, accountHolder, createdAt)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  sampleAccounts.forEach((account) => {
    db.run(
      insertQuery,
      [
        account.id,
        account.accountNumber,
        account.accountType,
        account.balance,
        account.accountHolder,
        account.createdAt,
      ],
      (err) => {
        if (err) {
          console.error("Error inserting sample data:", err);
        }
      }
    );
  });
}

// Basic API routes
// Consider: Input validation, authentication, rate limiting, response formatting
app.get("/api/accounts", (req, res) => {
  db.all("SELECT * FROM accounts", (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.get("/api/accounts/:id", (req, res) => {
  db.get("SELECT * FROM accounts WHERE id = ?", [req.params.id], (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!row) {
      res.status(404).json({ error: "Account not found" });
      return;
    }
    res.json(row);
  });
});

app.post("/api/accounts/:id/transactions", (req, res): any => {

  const { type, amount, description } = req.body;
  const id = req.params.id;

  if (typeof amount !== "number" || !description) {
    console.log("here1")
    return res.status(400).json({ success: false, error: "bad request" })
  }

  if (!description) {
    console.log("here2")
    return res.status(400).json({ success: false, error: "bad request" })
  }

  if (type !== TransactionType.Withdrawal) {
    console.log("here3")
    return res.status(400).json({ success: false, error: "bad request" })
  }

  try {
    db.run("BEGIN");

    const result = db.get(`
      INSERT INTO transactions
      (userId, type, amount)
      VALUES($1, $2, $3)
      RETURNING *
    `,
      [id, type, amount],

      (err, row) => {
        if (err) {
          console.error("err =>", err);
          return res.status(500).json({ success: false, error: err.message });
        }


        console.log("result here ==>", row);

        db.run(`
        UPDATE accounts
        SET balance = balance - $1
        WHERE id = $2
    `,
          [amount, id])

        db.run("COMMIT");


        res.status(201).json({ success: true, data: row })
      });



  } catch (err) {
    console.log("err =>", err);
    db.run("ROLLBACK");
    res.status(500).json({ succes: false, error: err instanceof Error ? err.message : "internal server error" })
  }

})


app.get("/api/accounts/:id/transactions?page=1&limit=10", (req, res) => {
  const { page, limit } = req.query;
  const id = req.params.id;

  try {
    const result = db.get(`
    SELECT * FROM transactions
    WHERE id = $1  
  `,
      [id])

    res.status(201).json({ success: true, data: result })
  } catch (err) {
    console.log("err =>", err);
    res.status(500).json({ succes: false, error: err instanceof Error ? err.message : "internal server error" })
  }
})

// Server startup
// Consider: Graceful shutdown, environment configuration, clustering
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
