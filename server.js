const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');

function createServer(options = {}) {
  const dbPath = options.dbPath || process.env.DB_PATH || path.join(__dirname, 'internships.db');
  const apiLimitMax = options.apiLimitMax || Number(process.env.API_RATE_LIMIT) || 100;
  const applyLimitMax = options.applyLimitMax || Number(process.env.APPLY_RATE_LIMIT) || 15;

  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '16kb' }));
  app.use(express.static(path.join(__dirname, 'public')));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: apiLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait and try again.' }
  });

  const applyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: applyLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many application submissions. Please try again later.' }
  });

  app.use('/api', apiLimiter);

  const db = new sqlite3.Database(dbPath);

  function initDb() {
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('PRAGMA foreign_keys = ON');

        db.run(
          `CREATE TABLE IF NOT EXISTS internships (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            domain TEXT NOT NULL,
            mode TEXT NOT NULL,
            location TEXT NOT NULL,
            skills TEXT NOT NULL,
            openings INTEGER NOT NULL CHECK (openings >= 0)
          )`,
          (err) => {
            if (err) return reject(err);

            db.run(
              `CREATE TABLE IF NOT EXISTS applications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                internship_id TEXT NOT NULL,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL,
                portfolio_url TEXT,
                cover_note TEXT NOT NULL,
                created_at TEXT NOT NULL,
                UNIQUE(internship_id, email),
                FOREIGN KEY (internship_id) REFERENCES internships(id)
              )`,
              (err2) => {
                if (err2) return reject(err2);

                db.get('SELECT COUNT(*) AS count FROM internships', (err3, row) => {
                  if (err3) return reject(err3);
                  const seedFile = path.join(__dirname, 'seed.json');
                  if (row.count === 0 && fs.existsSync(seedFile)) {
                    const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
                    const stmt = db.prepare(
                      'INSERT OR IGNORE INTO internships (id, title, domain, mode, location, skills, openings) VALUES (?, ?, ?, ?, ?, ?, ?)'
                    );
                    for (const item of seed.internships || []) {
                      stmt.run(
                        item.id,
                        item.title,
                        item.domain,
                        item.mode,
                        item.location,
                        JSON.stringify(item.skills || []),
                        Number(item.openings)
                      );
                    }
                    stmt.finalize((err4) => (err4 ? reject(err4) : resolve()));
                  } else {
                    resolve();
                  }
                });
              }
            );
          }
        );
      });
    });
  }

  function formatInternship(row) {
    return {
      id: row.id,
      title: row.title,
      domain: row.domain,
      mode: row.mode,
      location: row.location,
      skills: JSON.parse(row.skills || '[]'),
      openings: row.openings
    };
  }

  function isSafeHttpUrl(value) {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function validateApplication(body) {
    const errors = {};
    const internshipId = typeof body.internshipId === 'string' ? body.internshipId.trim() : '';
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const portfolioUrl = typeof body.portfolioUrl === 'string' ? body.portfolioUrl.trim() : '';
    const coverNote = typeof body.coverNote === 'string' ? body.coverNote.trim() : '';

    if (!internshipId) {
      errors.internshipId = 'Please select an internship role.';
    }
    if (fullName.length < 2 || fullName.length > 80) {
      errors.fullName = 'Full name must be between 2 and 80 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
      errors.email = 'Please enter a valid email address.';
    }
    if (portfolioUrl && !isSafeHttpUrl(portfolioUrl)) {
      errors.portfolioUrl = 'Portfolio URL must start with http:// or https://.';
    }
    if (coverNote.length < 20 || coverNote.length > 1000) {
      errors.coverNote = 'Cover note must be between 20 and 1000 characters.';
    }

    return {
      errors,
      clean: { internshipId, fullName, email, portfolioUrl: portfolioUrl || null, coverNote }
    };
  }

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/internships', (req, res) => {
    if (req.query.simulateError === '1') {
      return res.status(503).json({ error: 'Simulated temporary service outage. Please retry.' });
    }

    const { domain, mode, q } = req.query;
    const where = [];
    const params = [];

    if (domain) {
      where.push('LOWER(domain) = LOWER(?)');
      params.push(String(domain).trim());
    }
    if (mode) {
      where.push('LOWER(mode) = LOWER(?)');
      params.push(String(mode).trim());
    }
    if (q) {
      const term = `%${String(q).trim()}%`;
      where.push('(LOWER(title) LIKE LOWER(?) OR LOWER(location) LIKE LOWER(?) OR LOWER(skills) LIKE LOWER(?))');
      params.push(term, term, term);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    db.all(`SELECT * FROM internships ${whereClause} ORDER BY id ASC`, params, (err, rows) => {
      if (err) return res.status(500).json({ error: 'Failed to load internships.' });
      res.json({ data: rows.map(formatInternship) });
    });
  });

  app.get('/api/internships/:id', (req, res) => {
    db.get('SELECT * FROM internships WHERE id = ?', [req.params.id], (err, row) => {
      if (err) return res.status(500).json({ error: 'Database error.' });
      if (!row) return res.status(404).json({ error: 'Internship not found.' });
      res.json({ data: formatInternship(row) });
    });
  });

  app.post('/api/applications', applyLimiter, (req, res) => {
    const { errors, clean } = validateApplication(req.body || {});
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ error: 'Validation failed.', fields: errors });
    }

    db.get('SELECT id, title FROM internships WHERE id = ?', [clean.internshipId], (err, internship) => {
      if (err) return res.status(500).json({ error: 'Database error.' });
      if (!internship) {
        return res.status(404).json({
          error: 'Selected internship does not exist.',
          fields: { internshipId: 'Selected internship was not found.' }
        });
      }

      const createdAt = new Date().toISOString();
      db.run(
        `INSERT INTO applications (internship_id, full_name, email, portfolio_url, cover_note, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [clean.internshipId, clean.fullName, clean.email, clean.portfolioUrl, clean.coverNote, createdAt],
        function (err2) {
          if (err2) {
            if (err2.message && err2.message.includes('UNIQUE')) {
              return res.status(409).json({
                error: 'You have already applied for this internship with this email.'
              });
            }
            return res.status(500).json({ error: 'Failed to submit application.' });
          }

          res.status(201).json({
            message: 'Application submitted successfully.',
            data: {
              id: this.lastID,
              internshipId: clean.internshipId,
              internshipTitle: internship.title,
              fullName: clean.fullName,
              email: clean.email,
              portfolioUrl: clean.portfolioUrl,
              createdAt
            }
          });
        }
      );
    });
  });

  app.get('/api/applications', (req, res) => {
    db.all(
      `SELECT a.id, a.internship_id, i.title AS internship_title, a.full_name, a.created_at
       FROM applications a
       JOIN internships i ON a.internship_id = i.id
       ORDER BY a.id DESC
       LIMIT 20`,
      [],
      (err, rows) => {
        if (err) return res.status(500).json({ error: 'Failed to load applications.' });
        res.json({ data: rows });
      }
    );
  });

  app.use((err, req, res, next) => {
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON payload.' });
    }
    res.status(500).json({ error: 'Internal server error.' });
  });

  return { app, db, initDb };
}

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  const { app, initDb } = createServer();
  initDb()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Secure Internship App running at http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}

module.exports = { createServer };