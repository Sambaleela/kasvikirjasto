const express = require('express');
require('dotenv').config();
const app = express();

app.use(express.json());
app.use(express.static('.'));

const SERVER_B_URL = 'http://localhost:4000';
const API_KEY = process.env.API_KEY;

// 🔒 API-AVAIMEN TARKISTUS
app.use((req, res, next) => {
  // SALLITAAN SELAIN PÄÄSY ILMAN API-AVAINTA (frontendia varten)
  if (req.method === 'GET' && req.path === '/') {
    return next();
  }
  
  const key = req.headers["x-api-key"];
  
  if (!API_KEY) {
    console.error("❌ API_KEY puuttuu .env tiedostosta!");
    return res.status(500).json({ error: "Server misconfigured" });
  }

  if (key !== API_KEY) {
    console.log("🔑 Väärä API-avain:", key);
    return res.status(401).json({ error: "Unauthorized" });
  }

  next();
});

// GET /plants - Hae kaikki kasvit
app.get('/plants', async (req, res) => {
  try {
    console.log("🌿 Haetaan kasveja server B:ltä...");
    
    const response = await fetch(`${SERVER_B_URL}/database/plants`, {
      headers: {
        'X-API-Key': API_KEY
      }
    });

    console.log("📡 Server B vastaus status:", response.status);
    
    if (!response.ok) {
      console.error("❌ Server B virhe:", response.status);
      return res.status(response.status).json({ error: "Server B -virhe" });
    }

    const plants = await response.json();
    console.log("✅ Saatiin", plants.length, "kasvia");
    
    // Rikasta kasvit lisätiedoilla
    const enriched = await Promise.all(
      plants.map(async (plant) => {
        const plantInfo = await getPlantInfo(plant.species);
        return { ...plant, additional_info: plantInfo };
      })
    );

    res.json(enriched);
  } catch (error) {
    console.error("💥 Virhe kasvien haussa:", error.message);
    res.status(500).json({ error: 'Virhe kasvien haussa: ' + error.message });
  }
});

// GET /plants/:id - Hae yksi kasvi
app.get('/plants/:id', async (req, res) => {
  try {
    const response = await fetch(`${SERVER_B_URL}/database/plants/${req.params.id}`, {
      headers: {
        'X-API-Key': API_KEY
      }
    });

    if (!response.ok) {
      if (response.status === 404) {
        return res.status(404).json({ error: 'Kasvia ei löytynyt' });
      }
      return res.status(response.status).json({ error: "Server B -virhe" });
    }

    const plant = await response.json();
    const plantInfo = await getPlantInfo(plant.species);
    
    res.json({ ...plant, additional_info: plantInfo });
  } catch (error) {
    res.status(500).json({ error: 'Virhe' });
  }
});

// POST /plants - Lisää uusi kasvi
app.post('/plants', async (req, res) => {
  try {
    const { name, species, location, watering_frequency, notes } = req.body;

    // Validointi
    if (!name || !species) {
      return res.status(400).json({ error: 'Nimi ja laji vaaditaan' });
    }

    const response = await fetch(`${SERVER_B_URL}/database/plants`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': API_KEY
      },
      body: JSON.stringify({
        name,
        species, 
        location,
        watering_frequency,
        notes
      })
    });

    if (!response.ok) {
      return res.status(response.status).json({ error: "Server B -virhe" });
    }

    const newPlant = await response.json();
    res.status(201).json(newPlant);
  } catch (error) {
    res.status(500).json({ error: 'Virhe kasvin lisäämisessä' });
  }
});

// DELETE /plants/:id - Poista kasvi
app.delete('/plants/:id', async (req, res) => {
  try {
    const response = await fetch(`${SERVER_B_URL}/database/plants/${req.params.id}`, {
      method: 'DELETE',
      headers: {
        'X-API-Key': API_KEY
      }
    });

    if (!response.ok) {
      if (response.status === 404) {
        return res.status(404).json({ error: 'Kasvia ei löytynyt' });
      }
      return res.status(response.status).json({ error: "Server B -virhe" });
    }

    const result = await response.json();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Virhe kasvin poistamisessa' });
  }
});

// Apufunktio kasvitietojen hakemiseen
async function getPlantInfo(species) {
  try {
    const plantFacts = {
      'Monstera deliciosa': { 
        type: 'Viherkasvi', 
        care: 'Keskitasoinen',
        origin: 'Keski-Amerikka'
      },
      'Spathiphyllum': { 
        type: 'Kukkiva kasvi', 
        care: 'Helppo',
        origin: 'Trooppinen Amerikka'
      },
      'Echinopsis': { 
        type: 'Kaktus', 
        care: 'Helppo',
        origin: 'Etelä-Amerikka'
      },
      'Phalaenopsis': { 
        type: 'Orkidea', 
        care: 'Haastava',
        origin: 'Kaakkois-Aasia'
      },
      'Euphorbia pulcherrima': { 
        type: 'Kukkiva pensas', 
        care: 'Keskitasoinen',
        origin: 'Meksiko'
      },
      'Yucca elephantipes': {
        type: 'Viherkasvi',
        care: 'Helppo', 
        origin: 'Meksiko'
      }
    };

    return plantFacts[species] || { type: 'Tuntematon', care: 'Ei tietoa', origin: 'Ei tietoa' };
  } catch (error) {
    return { type: 'Virhe', care: 'Ei tietoa', origin: 'Ei tietoa' };
  }
}

// Tarjoile index.html juureen
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});

app.listen(3000, () => {
  console.log('🌿 Server A (Kasvikirjasto): http://localhost:3000');
  console.log('API Key:', API_KEY ? '✅ Asetettu' : '❌ Puuttuu');
  console.log('Muista käynnistää Server B ensin!');
});