/**
 * GALA EN CHRIST - Backend Node.js/Express
 * Système de réservation avec gestion des paiements et check-in
 */

const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();
const PORT = process.env.PORT || 3000;

// ===================================================================
// MIDDLEWARE
// ===================================================================

app.use(cors());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// ===================================================================
// BASE DE DONNÉES
// ===================================================================

const db = new sqlite3.Database(':memory:', (err) => {
  if (err) {
    console.error('Erreur de connexion à la base de données:', err);
  } else {
    console.log('✓ Base de données SQLite initialisée');
    initializeDatabase();
  }
});

/**
 * Initialise la base de données
 */
function initializeDatabase() {
  db.run(`
    CREATE TABLE IF NOT EXISTS registrations (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      gender TEXT NOT NULL,
      phone TEXT NOT NULL,
      church TEXT NOT NULL,
      email TEXT NOT NULL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      payment_status TEXT DEFAULT 'Non Payé',
      checkin_status TEXT DEFAULT ''
    )
  `, (err) => {
    if (err) {
      console.error('Erreur lors de la création de la table:', err);
    } else {
      console.log('✓ Table "registrations" créée');
    }
  });

  db.run(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL
    )
  `, (err) => {
    if (err) {
      console.error('Erreur lors de la création de la table admin:', err);
    } else {
      console.log('✓ Table "admin_users" créée');
      // Insérer l'utilisateur admin par défaut
      db.run(`
        INSERT OR IGNORE INTO admin_users (username, password) 
        VALUES ('admin_gala', 'P@sswordGala2025!')
      `);
    }
  });
}

// ===================================================================
// UTILITAIRES
// ===================================================================

/**
 * Génère un ID unique
 */
function generateId() {
  return new Promise((resolve, reject) => {
    db.get('SELECT COUNT(*) as count FROM registrations', (err, row) => {
      if (err) reject(err);
      const numericId = (row.count + 1);
      resolve('GALA-' + String(numericId).padStart(4, '0'));
    });
  });
}

/**
 * Valide un email
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Valide un téléphone
 */
function isValidPhone(phone) {
  const phoneRegex = /^[\d\s\-\+\(\)]{8,}$/;
  return phoneRegex.test(phone);
}

/**
 * Valide les données de réservation
 */
function validateRegistrationData(data) {
  const errors = [];

  if (!data.full_name || data.full_name.trim() === '') {
    errors.push('Le nom est obligatoire');
  }

  if (!data.gender || data.gender.trim() === '') {
    errors.push('Le sexe est obligatoire');
  }

  if (!data.phone || data.phone.trim() === '') {
    errors.push('Le téléphone est obligatoire');
  } else if (!isValidPhone(data.phone)) {
    errors.push('Téléphone invalide');
  }

  if (!data.church || data.church.trim() === '') {
    errors.push('L\'église est obligatoire');
  }

  if (!data.email || data.email.trim() === '') {
    errors.push('L\'email est obligatoire');
  } else if (!isValidEmail(data.email)) {
    errors.push('Email invalide');
  }

  return errors;
}

// ===================================================================
// ROUTES - RÉSERVATIONS
// ===================================================================

/**
 * POST /api/register - Créer une nouvelle réservation
 */
app.post('/api/register', async (req, res) => {
  try {
    const data = req.body;

    // Valider les données
    const errors = validateRegistrationData(data);
    if (errors.length > 0) {
      return res.status(400).json({ 
        success: false, 
        error: errors.join(', ') 
      });
    }

    // Générer un ID unique
    const id = await generateId();

    // Insérer dans la base de données
    db.run(
      `INSERT INTO registrations (id, full_name, gender, phone, church, email, payment_status, checkin_status)
       VALUES (?, ?, ?, ?, ?, ?, 'Non Payé', '')`,
      [id, data.full_name, data.gender, data.phone, data.church, data.email],
      function(err) {
        if (err) {
          console.error('Erreur lors de l\'insertion:', err);
          return res.status(500).json({ 
            success: false, 
            error: 'Erreur lors de la réservation' 
          });
        }

        res.json({
          success: true,
          data: {
            id: id,
            full_name: data.full_name,
            phone: data.phone,
            church: data.church,
            email: data.email,
            gender: data.gender,
            timestamp: new Date().toISOString()
          }
        });
      }
    );

  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

/**
 * GET /api/registrations/unpaid - Récupérer les inscriptions non payées
 */
app.get('/api/registrations/unpaid', (req, res) => {
  db.all(
    `SELECT id, full_name as name, email, phone, church, payment_status 
     FROM registrations 
     WHERE payment_status != 'Payé'
     ORDER BY timestamp DESC`,
    (err, rows) => {
      if (err) {
        console.error('Erreur:', err);
        return res.status(500).json({ 
          success: false, 
          error: 'Erreur lors de la récupération des données' 
        });
      }

      res.json({
        success: true,
        data: rows || []
      });
    }
  );
});

/**
 * GET /api/registrations/all - Récupérer toutes les inscriptions
 */
app.get('/api/registrations/all', (req, res) => {
  db.all(
    `SELECT * FROM registrations ORDER BY timestamp DESC`,
    (err, rows) => {
      if (err) {
        console.error('Erreur:', err);
        return res.status(500).json({ 
          success: false, 
          error: 'Erreur lors de la récupération des données' 
        });
      }

      res.json({
        success: true,
        data: rows || []
      });
    }
  );
});

/**
 * GET /api/registrations/stats - Récupérer les statistiques
 */
app.get('/api/registrations/stats', (req, res) => {
  db.all(
    `SELECT 
       COUNT(*) as total,
       SUM(CASE WHEN payment_status = 'Payé' THEN 1 ELSE 0 END) as paid,
       SUM(CASE WHEN payment_status != 'Payé' THEN 1 ELSE 0 END) as unpaid,
       SUM(CASE WHEN checkin_status != '' THEN 1 ELSE 0 END) as checked_in
     FROM registrations`,
    (err, rows) => {
      if (err) {
        console.error('Erreur:', err);
        return res.status(500).json({ 
          success: false, 
          error: 'Erreur lors de la récupération des statistiques' 
        });
      }

      const stats = rows[0] || { total: 0, paid: 0, unpaid: 0, checked_in: 0 };

      res.json({
        success: true,
        data: stats
      });
    }
  );
});

// ===================================================================
// ROUTES - PAIEMENTS
// ===================================================================

/**
 * PUT /api/registrations/:id/pay - Marquer comme payé
 */
app.put('/api/registrations/:id/pay', (req, res) => {
  const id = req.params.id;

  db.run(
    `UPDATE registrations SET payment_status = 'Payé' WHERE id = ?`,
    [id],
    function(err) {
      if (err) {
        console.error('Erreur:', err);
        return res.status(500).json({ 
          success: false, 
          error: 'Erreur lors de la mise à jour' 
        });
      }

      if (this.changes === 0) {
        return res.status(404).json({ 
          success: false, 
          error: 'Inscription non trouvée' 
        });
      }

      res.json({
        success: true,
        data: {
          id: id,
          message: `L'inscription ${id} a été marquée comme payée`,
          paymentStatus: 'Payé'
        }
      });
    }
  );
});

// ===================================================================
// ROUTES - CHECK-IN
// ===================================================================

/**
 * POST /api/registrations/:id/checkin - Effectuer un check-in
 */
app.post('/api/registrations/:id/checkin', (req, res) => {
  const id = req.params.id;

  db.get(
    `SELECT * FROM registrations WHERE id = ?`,
    [id],
    (err, row) => {
      if (err) {
        console.error('Erreur:', err);
        return res.status(500).json({ 
          success: false, 
          error: 'Erreur lors de la vérification' 
        });
      }

      if (!row) {
        return res.json({
          success: true,
          data: {
            status: 'not_found',
            message: 'Ce ticket n\'existe pas dans la base de données'
          }
        });
      }

      // Vérifier si déjà scanné
      if (row.checkin_status && row.checkin_status !== '') {
        return res.json({
          success: true,
          data: {
            status: 'already_checked_in',
            name: row.full_name,
            message: `Ticket déjà scanné à ${row.checkin_status}`
          }
        });
      }

      // Vérifier si le paiement est confirmé
      if (row.payment_status !== 'Payé') {
        return res.json({
          success: true,
          data: {
            status: 'unpaid',
            name: row.full_name,
            message: 'Paiement non confirmé pour ce ticket'
          }
        });
      }

      // Tout est bon, valider le check-in
      const checkinTime = new Date().toLocaleTimeString('fr-FR', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });

      db.run(
        `UPDATE registrations SET checkin_status = ? WHERE id = ?`,
        [`Scanné à ${checkinTime}`, id],
        function(err) {
          if (err) {
            console.error('Erreur:', err);
            return res.status(500).json({ 
              success: false, 
              error: 'Erreur lors du check-in' 
            });
          }

          res.json({
            success: true,
            data: {
              status: 'success',
              name: row.full_name,
              message: 'Bienvenue !',
              checkinTime: checkinTime
            }
          });
        }
      );
    }
  );
});

// ===================================================================
// ROUTES - AUTHENTIFICATION ADMIN
// ===================================================================

/**
 * POST /api/admin/login - Connexion admin
 */
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ 
      success: false, 
      error: 'Identifiants manquants' 
    });
  }

  db.get(
    `SELECT * FROM admin_users WHERE username = ? AND password = ?`,
    [username, password],
    (err, row) => {
      if (err) {
        console.error('Erreur:', err);
        return res.status(500).json({ 
          success: false, 
          error: 'Erreur lors de la connexion' 
        });
      }

      if (!row) {
        return res.status(401).json({ 
          success: false, 
          error: 'Identifiants incorrects' 
        });
      }

      res.json({
        success: true,
        data: {
          username: row.username,
          token: Buffer.from(`${username}:${password}`).toString('base64')
        }
      });
    }
  );
});

// ===================================================================
// ROUTES - FICHIERS STATIQUES
// ===================================================================

/**
 * Servir les fichiers HTML
 */
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/subscribe.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'subscribe.html'));
});

app.get('/about.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'about.html'));
});

// ===================================================================
// GESTION DES ERREURS
// ===================================================================

app.use((req, res) => {
  res.status(404).json({ 
    success: false, 
    error: 'Route non trouvée' 
  });
});

app.use((err, req, res, next) => {
  console.error('Erreur:', err);
  res.status(500).json({ 
    success: false, 
    error: 'Erreur serveur' 
  });
});

// ===================================================================
// DÉMARRAGE DU SERVEUR
// ===================================================================

app.listen(PORT, () => {
  console.log(`\n✓ Serveur démarré sur http://localhost:${PORT}`);
  console.log(`✓ Frontend: http://localhost:${PORT}`);
  console.log(`✓ API: http://localhost:${PORT}/api\n`);
});

module.exports = app;
