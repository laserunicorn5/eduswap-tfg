const request = require('supertest');
const { app, pool } = require('../app');

describe('EduSwap Core Time Credit Exchange & Escrow E2E Suite', () => {
  const stamp = Date.now();
  const createdUserIds = [];
  const createdSkillIds = [];
  const createdSessionIds = [];

  let learner;
  let tutor;
  let admin;
  let skill;

  beforeAll(async () => {
    // Create a temporary ADMIN user for dispute resolution tests
    const adminRes = await pool.query(
      `INSERT INTO users (full_name, email, role, credit_balance)
       VALUES ($1, $2, 'ADMIN', 10) RETURNING *`,
      ['Test Admin', `admin_${stamp}@uoc.edu`]
    );
    admin = adminRes.rows[0];
    createdUserIds.push(admin.id);
  });

  afterAll(async () => {
    // Clean up test records in reverse foreign-key order
    if (createdSessionIds.length > 0) {
      await pool.query('DELETE FROM messages WHERE session_id = ANY($1)', [createdSessionIds]);
      await pool.query('DELETE FROM credit_transactions WHERE session_id = ANY($1)', [createdSessionIds]);
      await pool.query('DELETE FROM sessions WHERE id = ANY($1)', [createdSessionIds]);
    }
    if (createdSkillIds.length > 0) {
      await pool.query('DELETE FROM skills WHERE id = ANY($1)', [createdSkillIds]);
    }
    if (createdUserIds.length > 0) {
      await pool.query('DELETE FROM users WHERE id = ANY($1)', [createdUserIds]);
    }
    await pool.end();
  });

  test('UC-01: Rejects non-university email registration', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ full_name: 'Outsider', email: `outsider_${stamp}@gmail.com` });

    expect(res.statusCode).toBe(400);
  });

  test('UC-01: Allocates 1 Introductory Time Credit on verified @uoc.edu registration', async () => {
    const lRes = await request(app)
      .post('/api/auth/register')
      .send({ full_name: 'Test Learner', email: `learner_${stamp}@uoc.edu` });
    const tRes = await request(app)
      .post('/api/auth/register')
      .send({ full_name: 'Test Tutor', email: `tutor_${stamp}@uoc.edu` });

    expect(lRes.statusCode).toBe(201);
    expect(lRes.body.user.credit_balance).toBe(1);
    expect(tRes.statusCode).toBe(201);
    expect(tRes.body.user.credit_balance).toBe(1);

    learner = lRes.body.user;
    tutor = tRes.body.user;
    createdUserIds.push(learner.id, tutor.id);
  });

  test('UC-02: Tutor publishes a new skill offering', async () => {
    const res = await request(app).post('/api/skills').send({
      tutor_id: tutor.id,
      title: 'Node.js Testing Workshop',
      category: 'Programming',
      description: 'Automated testing with Jest and Supertest.',
    });

    expect(res.statusCode).toBe(201);
    skill = res.body.skill;
    createdSkillIds.push(skill.id);
  });

  test('UC-03: Booking locks 1 credit in ESCROW and blocks double-spending at 0 credits', async () => {
    const futureDate = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

    const book1 = await request(app).post('/api/sessions/book').send({
      skill_id: skill.id,
      learner_id: learner.id,
      scheduled_at: futureDate,
    });

    expect(book1.statusCode).toBe(201);
    expect(book1.body.new_balance).toBe(0);
    expect(book1.body.session.status).toBe('PENDING');
    expect(book1.body.transaction.status).toBe('ESCROW');
    createdSessionIds.push(book1.body.session.id);

    // Attempt second booking with 0 credits -> must fail
    const book2 = await request(app).post('/api/sessions/book').send({
      skill_id: skill.id,
      learner_id: learner.id,
      scheduled_at: futureDate,
    });
    expect(book2.statusCode).toBe(400);
  });

  test('UC-05: Mutual confirmation transfers escrowed credit to Tutor', async () => {
    const sessionId = createdSessionIds[0];

    const acceptRes = await request(app)
      .patch(`/api/sessions/${sessionId}/accept`)
      .send({ tutor_id: tutor.id });
    expect(acceptRes.statusCode).toBe(200);

    // Tutor confirms first -> still ESCROW
    const c1 = await request(app)
      .patch(`/api/sessions/${sessionId}/confirm`)
      .send({ user_id: tutor.id });
    expect(c1.body.escrow_status).toBe('ESCROW');

    // Learner confirms -> TRANSFERRED
    const c2 = await request(app)
      .patch(`/api/sessions/${sessionId}/confirm`)
      .send({ user_id: learner.id });
    expect(c2.body.session.status).toBe('COMPLETED');
    expect(c2.body.escrow_status).toBe('TRANSFERRED');

    // Verify Tutor now has 2 credits
    const wallet = await request(app).get(`/api/wallet/${tutor.id}`);
    expect(wallet.body.credit_balance).toBe(2);
  });

  test('UC-04 & UC-06: Dispute freezes credit and only Admin can refund', async () => {
    // Give learner 1 credit to test dispute flow
    await pool.query('UPDATE users SET credit_balance = 1 WHERE id = $1', [learner.id]);
    const futureDate = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

    const bookRes = await request(app).post('/api/sessions/book').send({
      skill_id: skill.id,
      learner_id: learner.id,
      scheduled_at: futureDate,
    });
    const sessionId = bookRes.body.session.id;
    createdSessionIds.push(sessionId);

    await request(app).patch(`/api/sessions/${sessionId}/accept`).send({ tutor_id: tutor.id });

    const disputeRes = await request(app).patch(`/api/sessions/${sessionId}/dispute`);
    expect(disputeRes.statusCode).toBe(200);
    expect(disputeRes.body.escrow_status).toBe('FROZEN');

    // Non-admin attempt must be rejected (403)
    const nonAdminRes = await request(app)
      .patch(`/api/admin/disputes/${sessionId}/resolve`)
      .send({ admin_id: learner.id, resolution: 'REFUND' });
    expect(nonAdminRes.statusCode).toBe(403);

    // Admin resolves with REFUND
    const adminRes = await request(app)
      .patch(`/api/admin/disputes/${sessionId}/resolve`)
      .send({ admin_id: admin.id, resolution: 'REFUND' });
    expect(adminRes.statusCode).toBe(200);
    expect(adminRes.body.escrow_status).toBe('REFUNDED');

    const wallet = await request(app).get(`/api/wallet/${learner.id}`);
    expect(wallet.body.credit_balance).toBe(1);
  });
});
