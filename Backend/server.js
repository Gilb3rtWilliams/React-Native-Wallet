import express from "express";
import dotenv from "dotenv";
import { sql } from "./config/db.js";
import { initDB } from "./config/db.js";

dotenv.config();

const app = express();

// Middleware to parse JSON bodies
app.use(express.json());

const PORT = process.env.PORT || 3001;

app.get("/", (_req, res) => {
  res.send("Guys, it's working!");
});

app.get("/api/transactions/:user_id", async (req, res) => {
  try {
    const { user_id } = req.params;

    const transactions =
      await sql`SELECT * FROM transactions WHERE user_id = ${user_id} ORDER BY created_at DESC`;

    res.status(200).json(transactions);
  } catch (error) {
    console.error("Error fetching transactions: ", error);
    res.status(500).json({ error: "Internal server error" });
  }
});
app.post("/api/transactions", async (req, res) => {
  try {
    const { user_id, title, amount, category } = req.body;

    if (!user_id || !title || !amount || !category) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const transaction = await sql`
      INSERT INTO transactions (user_id, title, amount, category)
      VALUES (${user_id}, ${title}, ${amount}, ${category})
      RETURNING *
    `;

    console.log(transaction);
    res.status(201).json(transaction[0]);
  } catch (error) {
    console.error("Error creating transaction: ", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.delete("/api/transactions/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (isNaN(parseInt(id))) {
      return res.status(400).json({ error: "Invalid transaction ID" });
    }

    const result = await sql`
      DELETE FROM transactions WHERE id = ${id} RETURNING *
    `;

    if (result.length === 0) {
      return res.status(404).json({ error: "Transaction not found" });
    }

    res.status(200).json({ message: "Transaction deleted successfully" });
  } catch (error) {
    console.error("Error deleting transaction: ", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/api/transactions/:user_id/summary", async (req, res) => {
  try {
    const { user_id } = req.params;

    const balanceResult = await sql`
      SELECT COALESCE
        (SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END), 0) AS balance FROM transactions
        WHERE user_id = ${user_id}`;

    const incomeResult = await sql`
      SELECT COALESCE 
        (SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END), 0) AS total_income FROM transactions
        WHERE user_id = ${user_id}
    `;
    const expensesResult = await sql`
      SELECT COALESCE 
        (SUM(CASE WHEN amount < 0 THEN amount ELSE 0 END), 0) AS total_expenses FROM transactions
        WHERE user_id = ${user_id}
     `;

    res.status(200).json({
      balance: parseFloat(balanceResult[0].balance),
      total_income: parseFloat(incomeResult[0].total_income),
      total_expenses: parseFloat(expensesResult[0].total_expenses),
    });
  } catch (error) {
    console.error("Error fetching transaction summary: ", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

initDB().then(() => {
  app.listen(PORT, () => {
    console.log("Server is running on port: ", PORT);
  });
});
