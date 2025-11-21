const express = require("express");
const sqlite3 = require("sqlite3").verbose();
require("dotenv").config();
const app = express();

app.use(express.json());

const db = new sqlite3.Database("./plants.db");

// API-avain suojaus
app.use((req, res, next) => {
  const key = req.headers["x-api-key"];
  console.log("🔑 Saapuva API-avain:", key);
  console.log("🔐 Odotettu API-avain:", process.env.API_KEY);

  if (!process.env.API_KEY) {
    console.error("❌ API_KEY puuttuu .env tiedostosta!");
    return res.status(500).json({ error: "Server misconfigured" });
  }

  if (key !== process.env.API_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  next();
});

// Alusta tietokanta
function initDatabase() {
  db.serialize(() => {
    db.run(`
      CREATE TABLE IF NOT EXISTS plants (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        species TEXT NOT NULL,
        location TEXT,
        watering_frequency TEXT,
        notes TEXT
      )
    `);

    db.get("SELECT COUNT(*) as count FROM plants", (err, row) => {
      if (err) {
        console.error("❌ Virhe:", err);
        return;
      }

      if (row.count === 0) {
        console.log("Lisätään testikasveja...");

        const stmt = db.prepare(
          "INSERT INTO plants (name, species, location, watering_frequency, notes) VALUES (?, ?, ?, ?, ?)"
        );

        const plantsToInsert = [
          ["Monstera", "Monstera deliciosa", "Olohuone ikkuna", "Kerran viikossa", "Kasvaa hyvin"],
          ["Rauhanlilja", "Spathiphyllum", "Makuuhuone", "Kahdesti viikossa", "Pitää varjosta"],
          ["Kaktus", "Echinopsis", "Keittiö", "Kerran kuussa", "Kastele harvoin"],
          ["Orkidea", "Phalaenopsis", "Kylpyhuone", "Kerran viikossa", "Vaatii kosteutta"],
          ["Joulutähti", "Euphorbia pulcherrima", "Olohuone pöytä", "Kahdesti viikossa", "Ei pidä vedosta"],
          ["Yukka", "Yucca elephantipes", "Olohuone", "Kerran kahdessa viikossa", "Valoa rakastava"]
        ];

        plantsToInsert.forEach(plant => {
          stmt.run(...plant);
        });

        stmt.finalize(() => {
          console.log("✅ Testikasvit lisätty");
        });
      }
    });

    console.log("✅ Kasvitietokanta valmis");
  });
}

// GET /database/plants
app.get("/database/plants", (req, res) => {
  db.all("SELECT * FROM plants ORDER BY name", (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// GET /database/plants/:id
app.get("/database/plants/:id", (req, res) => {
  db.get("SELECT * FROM plants WHERE id = ?", [req.params.id], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!row) {
      return res.status(404).json({ error: "Kasvia ei löytynyt" });
    }
    res.json(row);
  });
});

// POST /database/plants
app.post("/database/plants", (req, res) => {
  const { name, species, location, watering_frequency, notes } = req.body;

  if (!name || !species) {
    return res.status(400).json({ error: "Nimi ja laji vaaditaan" });
  }

  db.run(
    "INSERT INTO plants (name, species, location, watering_frequency, notes) VALUES (?, ?, ?, ?, ?)",
    [name, species, location, watering_frequency, notes],
    function (err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      db.get(
        "SELECT * FROM plants WHERE id = ?",
        [this.lastID],
        (err, row) => {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          res.status(201).json(row);
        }
      );
    }
  );
});

// DELETE /database/plants/:id
app.delete("/database/plants/:id", (req, res) => {
  db.get("SELECT * FROM plants WHERE id = ?", [req.params.id], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!row) {
      return res.status(404).json({ error: "Kasvia ei löytynyt" });
    }

    db.run("DELETE FROM plants WHERE id = ?", [req.params.id], (err) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ message: "Kasvi poistettu", plant: row });
    });
  });
});

app.listen(4000, () => {
  initDatabase();
  console.log("🌱 Server B (Tietokanta): http://localhost:4000");
});