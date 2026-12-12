require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
app.use(cors());
app.use(express.json());

const isLocalDb =
  process.env.DATABASE_URL?.includes('localhost') ||
  process.env.DATABASE_URL?.includes('127.0.0.1');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isLocalDb ? false : { rejectUnauthorized: false },
});

// 1. HEALTH CHECK
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 2. AUTH & COLD-START ONBOARDING (UC-01)
app.post('/api/auth/register', async (req, res) => {
  const { full_name, email } = req.body;
  const cleanEmail = email ? email.toLowerCase().trim() : '';
  const isValidEdu = /^[^\s@]+@[^\s@]+\.edu$/.test(cleanEmail);

  if (!full_name || !isValidEdu) {
    return res.status(400).json({ error: 'Only valid university .edu emails are allowed.' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO users (full_name, email)
       VALUES ($1, $2)
       RETURNING id, full_name, email, role, credit_balance`,
      [full_name.trim(), cleanEmail]
    );
    res.status(201).json({ user: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email is already registered.' });
    }
    res.status(500).json({ error: 'Server error during registration.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required.' });
  try {
    const result = await pool.query(
      'SELECT id, full_name, email, role, credit_balance FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Account not found. Please register first.' });
    }
    res.json({ user: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Server error during login.' });
  }
});

// 3. SKILLS CATALOG & MANAGEMENT (UC-02 & FR-02/FR-03)
app.get('/api/skills', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT s.id, s.tutor_id, s.title, s.category, s.description, s.is_active,
             u.full_name AS tutor_name
      FROM skills s
      JOIN users u ON s.tutor_id = u.id
      WHERE s.is_active = TRUE
      ORDER BY s.id DESC
    `);
    res.json({ skills: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load skills.' });
  }
});

// Fetch all skills owned by a specific tutor (including paused/inactive ones)
app.get('/api/skills/user/:userId', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, tutor_id, title, category, description, is_active
       FROM skills
       WHERE tutor_id = $1
       ORDER BY id DESC`,
      [req.params.userId]
    );
    res.json({ skills: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load your skills.' });
  }
});

app.post('/api/skills', async (req, res) => {
  const { tutor_id, title, category, description } = req.body;
  if (!tutor_id || !title || !category || !description) {
    return res.status(400).json({ error: 'All skill fields are required.' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO skills (tutor_id, title, category, description)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [tutor_id, title.trim(), category.trim(), description.trim()]
    );
    res.status(201).json({ skill: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create skill.' });
  }
});

// Edit or pause/resume an existing skill (owner only)
app.put('/api/skills/:id', async (req, res) => {
  const { id } = req.params;
  const { tutor_id, title, category, description, is_active } = req.body;

  if (!tutor_id) {
    return res.status(400).json({ error: 'tutor_id is required.' });
  }
  try {
    const existing = await pool.query('SELECT * FROM skills WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Skill not found.' });
    }
    const skill = existing.rows[0];
    if (Number(skill.tutor_id) !== Number(tutor_id)) {
      return res.status(403).json({ error: 'You can only edit your own skills.' });
    }

    const updatedTitle = title !== undefined ? title.trim() : skill.title;
    const updatedCategory = category !== undefined ? category.trim() : skill.category;
    const updatedDescription = description !== undefined ? description.trim() : skill.description;
    const updatedActive = typeof is_active === 'boolean' ? is_active : skill.is_active;

    if (!updatedTitle || !updatedCategory || !updatedDescription) {
      return res.status(400).json({ error: 'Title, category, and description cannot be empty.' });
    }

    const result = await pool.query(
      `UPDATE skills
       SET title = $1, category = $2, description = $3, is_active = $4
       WHERE id = $5
       RETURNING *`,
      [updatedTitle, updatedCategory, updatedDescription, updatedActive, id]
    );
    res.json({ skill: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update skill.' });
  }
});

// Safely delete (or archive if historical ledger sessions exist) a skill
app.delete('/api/skills/:id', async (req, res) => {
  const { id } = req.params;
  const tutor_id = req.body?.tutor_id || req.query.tutor_id;

  if (!tutor_id) {
    return res.status(400).json({ error: 'tutor_id is required.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const skillRes = await client.query('SELECT * FROM skills WHERE id = $1 FOR UPDATE', [id]);
    if (skillRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Skill not found.' });
    }
    if (Number(skillRes.rows[0].tutor_id) !== Number(tutor_id)) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'You can only delete your own skills.' });
    }

    const activeSessions = await client.query(
      `SELECT COUNT(*)::int AS count
       FROM sessions
       WHERE skill_id = $1 AND status IN ('PENDING', 'ACCEPTED', 'DISPUTED')`,
      [id]
    );
    if (activeSessions.rows[0].count > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'Cannot delete a skill with active sessions. Cancel or complete them first.',
      });
    }

    const totalSessions = await client.query(
      'SELECT COUNT(*)::int AS count FROM sessions WHERE skill_id = $1',
      [id]
    );

    if (totalSessions.rows[0].count > 0) {
      // Preserve FK integrity and immutable ledger by deactivating instead of hard-deleting
      await client.query('UPDATE skills SET is_active = FALSE WHERE id = $1', [id]);
      await client.query('COMMIT');
      return res.json({
        action: 'archived',
        message: 'Skill has past sessions in the ledger, so it was deactivated (hidden from Explore).',
      });
    }

    await client.query('DELETE FROM skills WHERE id = $1', [id]);
    await client.query('COMMIT');
    res.json({
      action: 'deleted',
      message: 'Skill permanently deleted.',
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to delete skill.' });
  } finally {
    client.release();
  }
});

// Exam Mode toggle: pause/unpause all of a user's skills (UC-08)
app.patch('/api/users/:userId/exam-mode', async (req, res) => {
  const { userId } = req.params;
  const { enabled } = req.body;
  try {
    await pool.query('UPDATE skills SET is_active = $1 WHERE tutor_id = $2', [
      !enabled,
      userId,
    ]);
    res.json({ exam_mode: Boolean(enabled) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update Exam Mode.' });
  }
});

// 4. ACID ESCROW BOOKING (UC-03 & NFR-01)
app.post('/api/sessions/book', async (req, res) => {
  const { skill_id, learner_id, scheduled_at } = req.body;
  if (!skill_id || !learner_id || !scheduled_at) {
    return res.status(400).json({ error: 'skill_id, learner_id, and scheduled_at are required.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Fetch skill and prevent self-booking
    const skillRes = await client.query(
      'SELECT id, tutor_id, is_active FROM skills WHERE id = $1',
      [skill_id]
    );
    if (skillRes.rows.length === 0 || !skillRes.rows[0].is_active) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Skill not found or inactive.' });
    }
    const tutor_id = skillRes.rows[0].tutor_id;
    if (Number(tutor_id) === Number(learner_id)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'You cannot book your own skill.' });
    }

    // Row-level lock on Learner to prevent double-spending race conditions
    const learnerRes = await client.query(
      'SELECT credit_balance FROM users WHERE id = $1 FOR UPDATE',
      [learner_id]
    );
    if (learnerRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Learner not found.' });
    }
    if (learnerRes.rows[0].credit_balance < 1) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Insufficient Time Credits. Teach a session to earn credits.' });
    }

    // Deduct 1 credit from Learner
    const updatedUser = await client.query(
      'UPDATE users SET credit_balance = credit_balance - 1 WHERE id = $1 RETURNING credit_balance',
      [learner_id]
    );

    // Create PENDING session
    const sessionRes = await client.query(
      `INSERT INTO sessions (skill_id, learner_id, tutor_id, scheduled_at, status)
       VALUES ($1, $2, $3, $4, 'PENDING')
       RETURNING *`,
      [skill_id, learner_id, tutor_id, scheduled_at]
    );

    // Lock 1 credit in ESCROW ledger
    const txRes = await client.query(
      `INSERT INTO credit_transactions (session_id, from_user_id, to_user_id, amount, status)
       VALUES ($1, $2, $3, 1, 'ESCROW')
       RETURNING *`,
      [sessionRes.rows[0].id, learner_id, tutor_id]
    );

    await client.query('COMMIT');
    res.status(201).json({
      session: sessionRes.rows[0],
      transaction: txRes.rows[0],
      new_balance: updatedUser.rows[0].credit_balance,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Transaction failed while booking session.' });
  } finally {
    client.release();
  }
});

// Get all sessions for a user (as Learner or Tutor) + incoming message metadata
app.get('/api/sessions/user/:userId', async (req, res) => {
  const { userId } = req.params;
  try {
    const result = await pool.query(
      `SELECT s.*, sk.title AS skill_title, sk.category,
              l.full_name AS learner_name, t.full_name AS tutor_name,
              ct.status AS escrow_status, ct.amount,
              COALESCE(
                (SELECT json_agg(json_build_object(
                  'id', m.id,
                  'sender_id', m.sender_id,
                  'sender_name', u.full_name,
                  'content', m.content,
                  'sent_at', m.sent_at
                ) ORDER BY m.id DESC)
                FROM messages m
                JOIN users u ON m.sender_id = u.id
                WHERE m.session_id = s.id AND m.sender_id <> $1),
                '[]'::json
              ) AS incoming_messages
       FROM sessions s
       JOIN skills sk ON s.skill_id = sk.id
       JOIN users l ON s.learner_id = l.id
       JOIN users t ON s.tutor_id = t.id
       JOIN credit_transactions ct ON ct.session_id = s.id
       WHERE s.learner_id = $1 OR s.tutor_id = $1
       ORDER BY s.created_at DESC`,
      [userId]
    );
    res.json({ sessions: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load sessions.' });
  }
});

// Tutor accepts PENDING session
app.patch('/api/sessions/:id/accept', async (req, res) => {
  const { id } = req.params;
  const { tutor_id } = req.body;
  try {
    const result = await pool.query(
      `UPDATE sessions
       SET status = 'ACCEPTED'
       WHERE id = $1 AND tutor_id = $2 AND status = 'PENDING'
       RETURNING *`,
      [id, tutor_id]
    );
    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Session cannot be accepted.' });
    }
    res.json({ session: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to accept session.' });
  }
});

// 5. MUTUAL CONFIRMATION & CREDIT RELEASE (UC-05)
app.patch('/api/sessions/:id/confirm', async (req, res) => {
  const { id } = req.params;
  const { user_id } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sRes = await client.query('SELECT * FROM sessions WHERE id = $1 FOR UPDATE', [id]);
    if (sRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Session not found.' });
    }
    const session = sRes.rows[0];
    if (session.status !== 'ACCEPTED') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Only ACCEPTED sessions can be confirmed.' });
    }

    let learnerConfirmed = session.learner_confirmed;
    let tutorConfirmed = session.tutor_confirmed;

    if (Number(user_id) === Number(session.learner_id)) {
      learnerConfirmed = true;
    } else if (Number(user_id) === Number(session.tutor_id)) {
      tutorConfirmed = true;
    } else {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'User is not part of this session.' });
    }

    const bothConfirmed = learnerConfirmed && tutorConfirmed;
    const newStatus = bothConfirmed ? 'COMPLETED' : 'ACCEPTED';

    const updatedSession = await client.query(
      `UPDATE sessions
       SET learner_confirmed = $1, tutor_confirmed = $2, status = $3
       WHERE id = $4
       RETURNING *`,
      [learnerConfirmed, tutorConfirmed, newStatus, id]
    );

    let escrowStatus = 'ESCROW';
    if (bothConfirmed) {
      await client.query(
        `UPDATE credit_transactions
         SET status = 'TRANSFERRED', updated_at = CURRENT_TIMESTAMP
         WHERE session_id = $1`,
        [id]
      );
      await client.query(
        'UPDATE users SET credit_balance = credit_balance + 1 WHERE id = $1',
        [session.tutor_id]
      );
      escrowStatus = 'TRANSFERRED';
    }

    await client.query('COMMIT');
    res.json({ session: updatedSession.rows[0], escrow_status: escrowStatus });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to confirm session.' });
  } finally {
    client.release();
  }
});

// 6. CANCELLATION & 24-HOUR PENALTY LOGIC (UC-04)
app.patch('/api/sessions/:id/cancel', async (req, res) => {
  const { id } = req.params;
  const { user_id } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sRes = await client.query('SELECT * FROM sessions WHERE id = $1 FOR UPDATE', [id]);
    if (sRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Session not found.' });
    }
    const session = sRes.rows[0];
    if (!['PENDING', 'ACCEPTED'].includes(session.status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Session cannot be canceled in its current state.' });
    }

    const isTutor = Number(user_id) === Number(session.tutor_id);
    const isLearner = Number(user_id) === Number(session.learner_id);
    if (!isTutor && !isLearner) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Unauthorized to cancel this session.' });
    }

    const hoursUntilSession = (new Date(session.scheduled_at) - new Date()) / (1000 * 60 * 60);
    const refundLearner = isTutor || session.status === 'PENDING' || hoursUntilSession > 24;

    await client.query(`UPDATE sessions SET status = 'CANCELED' WHERE id = $1`, [id]);

    let outcome;
    if (refundLearner) {
      await client.query(
        `UPDATE credit_transactions SET status = 'REFUNDED', updated_at = CURRENT_TIMESTAMP WHERE session_id = $1`,
        [id]
      );
      await client.query(
        'UPDATE users SET credit_balance = credit_balance + 1 WHERE id = $1',
        [session.learner_id]
      );
      outcome = 'REFUNDED';
    } else {
      // Late learner cancellation (<24h): compensate tutor
      await client.query(
        `UPDATE credit_transactions SET status = 'TRANSFERRED', updated_at = CURRENT_TIMESTAMP WHERE session_id = $1`,
        [id]
      );
      await client.query(
        'UPDATE users SET credit_balance = credit_balance + 1 WHERE id = $1',
        [session.tutor_id]
      );
      outcome = 'TRANSFERRED';
    }

    await client.query('COMMIT');
    res.json({ status: 'CANCELED', escrow_status: outcome });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to cancel session.' });
  } finally {
    client.release();
  }
});

// DELETE A CANCELED & REFUNDED SESSION (Preserves immutable ledger for active/transferred credits)
app.delete('/api/sessions/:id', async (req, res) => {
  const { id } = req.params;
  const user_id = req.body?.user_id || req.query.user_id;

  if (!user_id) {
    return res.status(400).json({ error: 'user_id is required.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sRes = await client.query(
      `SELECT s.*, ct.status AS escrow_status
       FROM sessions s
       JOIN credit_transactions ct ON ct.session_id = s.id
       WHERE s.id = $1
       FOR UPDATE OF s`,
      [id]
    );

    if (sRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Session not found.' });
    }

    const session = sRes.rows[0];
    const isParticipant =
      Number(user_id) === Number(session.learner_id) ||
      Number(user_id) === Number(session.tutor_id);

    if (!isParticipant) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Unauthorized to delete this session.' });
    }

    if (session.status !== 'CANCELED' || session.escrow_status !== 'REFUNDED') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'Only canceled and refunded sessions can be deleted to preserve the credit ledger.',
      });
    }

    await client.query('DELETE FROM messages WHERE session_id = $1', [id]);
    await client.query('DELETE FROM credit_transactions WHERE session_id = $1', [id]);
    await client.query('DELETE FROM sessions WHERE id = $1', [id]);

    await client.query('COMMIT');
    res.json({ deleted_session_id: Number(id) });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to delete session.' });
  } finally {
    client.release();
  }
});

// 7. DISPUTE FREEZING & ADMIN RESOLUTION (UC-06)
app.patch('/api/sessions/:id/dispute', async (req, res) => {
  const { id } = req.params;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const sRes = await client.query(
      `UPDATE sessions SET status = 'DISPUTED' WHERE id = $1 AND status = 'ACCEPTED' RETURNING *`,
      [id]
    );
    if (sRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Only ACCEPTED sessions can be disputed.' });
    }
    await client.query(
      `UPDATE credit_transactions SET status = 'FROZEN', updated_at = CURRENT_TIMESTAMP WHERE session_id = $1`,
      [id]
    );
    await client.query('COMMIT');
    res.json({ session: sRes.rows[0], escrow_status: 'FROZEN' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to dispute session.' });
  } finally {
    client.release();
  }
});

app.patch('/api/admin/disputes/:id/resolve', async (req, res) => {
  const { id } = req.params;
  const { admin_id, resolution } = req.body; // 'REFUND' or 'TRANSFER'
  if (!['REFUND', 'TRANSFER'].includes(resolution)) {
    return res.status(400).json({ error: "Resolution must be 'REFUND' or 'TRANSFER'." });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const adminRes = await client.query('SELECT role FROM users WHERE id = $1', [admin_id]);
    if (adminRes.rows.length === 0 || adminRes.rows[0].role !== 'ADMIN') {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Admin privileges required.' });
    }

    const sRes = await client.query('SELECT * FROM sessions WHERE id = $1 FOR UPDATE', [id]);
    if (sRes.rows.length === 0 || sRes.rows[0].status !== 'DISPUTED') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Session is not in DISPUTED state.' });
    }
    const session = sRes.rows[0];

    const recipientId = resolution === 'REFUND' ? session.learner_id : session.tutor_id;
    const txStatus = resolution === 'REFUND' ? 'REFUNDED' : 'TRANSFERRED';
    const sessionStatus = resolution === 'REFUND' ? 'CANCELED' : 'COMPLETED';

    await client.query('UPDATE sessions SET status = $1 WHERE id = $2', [sessionStatus, id]);
    await client.query(
      `UPDATE credit_transactions SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE session_id = $2`,
      [txStatus, id]
    );
    await client.query(
      'UPDATE users SET credit_balance = credit_balance + 1 WHERE id = $1',
      [recipientId]
    );

    await client.query('COMMIT');
    res.json({ session_status: sessionStatus, escrow_status: txStatus });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to resolve dispute.' });
  } finally {
    client.release();
  }
});

// 8. SESSION CHAT & WALLET LEDGER (UC-07)
app.get('/api/sessions/:id/messages', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT m.*, u.full_name AS sender_name
       FROM messages m
       JOIN users u ON m.sender_id = u.id
       WHERE m.session_id = $1
       ORDER BY m.sent_at ASC`,
      [req.params.id]
    );
    res.json({ messages: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load messages.' });
  }
});

app.post('/api/sessions/:id/messages', async (req, res) => {
  const { sender_id, content } = req.body;
  if (!sender_id || !content?.trim()) {
    return res.status(400).json({ error: 'Message content is required.' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO messages (session_id, sender_id, content)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [req.params.id, sender_id, content.trim()]
    );
    res.status(201).json({ message: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send message.' });
  }
});

app.get('/api/wallet/:userId', async (req, res) => {
  const { userId } = req.params;
  try {
    const userRes = await pool.query('SELECT credit_balance FROM users WHERE id = $1', [userId]);
    const txRes = await pool.query(
      `SELECT ct.*, sk.title AS skill_title,
              fu.full_name AS from_name, tu.full_name AS to_name
       FROM credit_transactions ct
       JOIN sessions s ON ct.session_id = s.id
       JOIN skills sk ON s.skill_id = sk.id
       JOIN users fu ON ct.from_user_id = fu.id
       JOIN users tu ON ct.to_user_id = tu.id
       WHERE ct.from_user_id = $1 OR ct.to_user_id = $1
       ORDER BY ct.updated_at DESC`,
      [userId]
    );
    res.json({
      credit_balance: userRes.rows[0]?.credit_balance ?? 0,
      transactions: txRes.rows,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load wallet.' });
  }
});

module.exports = { app, pool };
