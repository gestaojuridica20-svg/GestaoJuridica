import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import nodemailer from 'nodemailer';
import cron from 'node-cron';
import crypto from "crypto";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JWT_SECRET = process.env.JWT_SECRET || "gestao-juridica-secret-key-2026";
const ALGORITHM = 'aes-256-cbc';
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "gestao-juridica-encryption-key-2026";
const IV_LENGTH = 16;

// Funções de Criptografia
function encrypt(text: string) {
  if (!text) return text;
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY.padEnd(32).substring(0, 32)), iv);
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return iv.toString('hex') + ':' + encrypted.toString('hex');
  } catch (e) { return text; }
}

function decrypt(text: string) {
  if (!text || !text.includes(':')) return text;
  try {
    const textParts = text.split(':');
    const iv = Buffer.from(textParts.shift()!, 'hex');
    const encryptedText = Buffer.from(textParts.join(':'), 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY.padEnd(32).substring(0, 32)), iv);
    let decrypted = decipher.update(encryptedText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return decrypted.toString();
  } catch (e) { return text; }
}

// Configurações Iniciais
const isElectron = !!(process.versions as any).electron;
const dbPath = isElectron ? path.join(process.env.APPDATA || process.env.HOME || ".", "GestaoJuridica", "law_firm.db") : "law_firm.db";

if (isElectron) {
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(dbPath);
db.pragma('foreign_keys = ON');

// Schema do Banco de Dados
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    subscription_status TEXT DEFAULT 'active',
    subscription_expiry TEXT,
    plan TEXT DEFAULT 'trial',
    is_admin INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    name TEXT NOT NULL,
    medical_exam_date TEXT,
    deadline TEXT,
    status TEXT DEFAULT 'Em andamento',
    modality TEXT DEFAULT 'Presencial',
    notes TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER,
    name TEXT NOT NULL,
    file_data TEXT,
    file_type TEXT,
    FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS settings (
    user_id INTEGER,
    key TEXT,
    value TEXT,
    PRIMARY KEY (user_id, key),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS pending_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    email TEXT NOT NULL,
    amount REAL DEFAULT 99.90,
    plan TEXT DEFAULT 'premium',
    status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER,
    event_type TEXT,
    event_date TEXT,
    sent_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
  );
`);

// Bootstrap Admin User
const adminEmail = "admin@queiroz.com";
const adminPass = "admin123";
const existingAdmin = db.prepare("SELECT id FROM users WHERE email = ?").get(adminEmail) as any;

if (!existingAdmin) {
  const hashedPassword = bcrypt.hashSync(adminPass, 10);
  const expiry = new Date();
  expiry.setFullYear(expiry.getFullYear() + 100);
  const result = db.prepare("INSERT INTO users (email, password, subscription_status, subscription_expiry, plan, is_admin) VALUES (?, ?, ?, ?, ?, ?)")
    .run(adminEmail, hashedPassword, 'lifetime', expiry.toISOString(), 'premium', 1);
  db.prepare("INSERT INTO settings (user_id, key, value) VALUES (?, ?, ?)").run(result.lastInsertRowid, 'firm_name', 'Gestão Jurídica');
  console.log(`Admin user created: ${adminEmail}`);
} else {
  // Update password and ensure is_admin is 1
  const hashedPassword = bcrypt.hashSync(adminPass, 10);
  db.prepare("UPDATE users SET password = ?, is_admin = 1, subscription_status = 'lifetime' WHERE id = ?")
    .run(hashedPassword, existingAdmin.id);
  console.log(`Admin user updated: ${adminEmail}`);
}

// Migrations
try { db.prepare("ALTER TABLE users ADD COLUMN plan TEXT DEFAULT 'trial'").run(); } catch (e) {}

// Limites de Planos
const PLAN_LIMITS: Record<string, number> = {
  'trial': 5,
  'basic': 5,
  'professional': 15,
  'premium': 999999,
  'lifetime': 999999
};

const PLAN_PRICES: Record<string, number> = {
  'basic': 19.90,
  'professional': 49.90,
  'premium': 89.90
};

// Middleware de Autenticação
const authenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: "Token não fornecido" });

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.status(403).json({ error: "Token inválido ou expirado" });
    
    const dbUser = db.prepare("SELECT subscription_status, subscription_expiry, is_admin FROM users WHERE id = ?").get(user.id) as any;
    if (!dbUser) return res.status(403).json({ error: "Usuário não encontrado" });

    if (dbUser.subscription_status === 'blocked') {
      return res.status(403).json({ error: "Conta bloqueada." });
    }

    const now = new Date();
    const expiry = dbUser.subscription_expiry ? new Date(dbUser.subscription_expiry) : null;
    const isExpired = dbUser.is_admin !== 1 && dbUser.subscription_status !== 'lifetime' && 
                     ((dbUser.subscription_status !== 'active' && dbUser.subscription_status !== 'trial') || (expiry && now > expiry));

    const bypassPaths = ['/api/payments/notify', '/api/payments/pix-key', '/api/settings'];
    const isBypassPath = bypassPaths.some(path => req.path.includes(path));

    if (isExpired && !isBypassPath && dbUser.is_admin !== 1) {
      return res.status(402).json({ error: "Assinatura expirada", subscription_expired: true });
    }
    
    req.user = { ...user, is_admin: dbUser.is_admin };
    next();
  });
};

const isAdmin = (req: any, res: any, next: any) => {
  if (req.user && req.user.is_admin === 1) next();
  else res.status(403).json({ error: "Acesso negado" });
};

async function startServer() {
  const app = express();
  const PORT = 3000;
  const rootDir = process.cwd();

  app.use(express.json({ limit: '50mb' }));

  // Auth Routes
  app.post("/api/auth/register", (req, res) => {
    const { email, password } = req.body;
    try {
      const hashedPassword = bcrypt.hashSync(password, 10);
      const expiry = new Date();
      expiry.setDate(expiry.getDate() + 3);
      const result = db.prepare("INSERT INTO users (email, password, subscription_status, subscription_expiry, plan) VALUES (?, ?, ?, ?, ?)").run(email, hashedPassword, 'trial', expiry.toISOString(), 'trial');
      const userId = result.lastInsertRowid;
      db.prepare("INSERT INTO settings (user_id, key, value) VALUES (?, ?, ?)").run(userId, 'firm_name', 'Gestão Jurídica');
      const token = jwt.sign({ id: userId, email, is_admin: 0 }, JWT_SECRET, { expiresIn: '24h' });
      res.status(201).json({ token, user: { id: userId, email, is_admin: 0, plan: 'trial' } });
    } catch (error) { res.status(400).json({ error: "E-mail já cadastrado" }); }
  });

  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;
    if (!user || !bcrypt.compareSync(password, user.password)) return res.status(401).json({ error: "Credenciais inválidas" });
    const token = jwt.sign({ id: user.id, email: user.email, is_admin: user.is_admin }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, user: { id: user.id, email: user.email, is_admin: user.is_admin, plan: user.plan, subscription_status: user.subscription_status, subscription_expiry: user.subscription_expiry } });
  });

  // Client Routes
  app.get("/api/clients", authenticateToken, (req: any, res) => {
    const clients = db.prepare("SELECT * FROM clients WHERE user_id = ? ORDER BY status ASC, deadline ASC").all(req.user.id);
    res.json(clients);
  });

  app.post("/api/clients", authenticateToken, (req: any, res) => {
    const { name, medical_exam_date, deadline, status, modality, notes, documents } = req.body;
    const user = db.prepare("SELECT plan, is_admin FROM users WHERE id = ?").get(req.user.id) as any;
    const count = (db.prepare("SELECT count(*) as count FROM clients WHERE user_id = ?").get(req.user.id) as any).count;
    if (user.is_admin !== 1 && count >= (PLAN_LIMITS[user.plan] || 5)) return res.status(403).json({ error: "Limite do plano atingido" });

    const transaction = db.transaction(() => {
      const info = db.prepare("INSERT INTO clients (user_id, name, medical_exam_date, deadline, status, modality, notes) VALUES (?, ?, ?, ?, ?, ?, ?)").run(req.user.id, name, medical_exam_date, deadline, status, modality, notes);
      const clientId = info.lastInsertRowid;
      if (documents) {
        for (const doc of documents) {
          db.prepare("INSERT INTO documents (client_id, name, file_data, file_type) VALUES (?, ?, ?, ?)").run(clientId, doc.name, encrypt(doc.file_data), doc.file_type);
        }
      }
      return clientId;
    });
    res.json({ id: transaction() });
  });

  app.patch("/api/clients/:id", authenticateToken, (req: any, res) => {
    const fields = ['name', 'medical_exam_date', 'deadline', 'status', 'modality', 'notes'];
    const updates = fields.filter(f => req.body[f] !== undefined).map(f => `${f} = ?`).join(', ');
    const values = fields.filter(f => req.body[f] !== undefined).map(f => req.body[f]);
    if (updates) db.prepare(`UPDATE clients SET ${updates} WHERE id = ? AND user_id = ?`).run(...values, req.params.id, req.user.id);
    res.json({ success: true });
  });

  app.delete("/api/clients/:id", authenticateToken, (req: any, res) => {
    db.prepare("DELETE FROM clients WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
    res.status(204).send();
  });

  // Document Routes
  app.get("/api/clients/:id/documents", authenticateToken, (req: any, res) => {
    const docs = db.prepare("SELECT d.* FROM documents d JOIN clients c ON d.client_id = c.id WHERE c.id = ? AND c.user_id = ?").all(req.params.id, req.user.id) as any[];
    res.json(docs.map(d => ({ ...d, file_data: decrypt(d.file_data) })));
  });

  app.post("/api/clients/:id/documents", authenticateToken, (req: any, res) => {
    const { name, file_data, file_type } = req.body;
    db.prepare("INSERT INTO documents (client_id, name, file_data, file_type) VALUES (?, ?, ?, ?)").run(req.params.id, name, encrypt(file_data), file_type);
    res.status(201).send();
  });

  app.delete("/api/documents/:id", authenticateToken, (req: any, res) => {
    db.prepare("DELETE FROM documents WHERE id IN (SELECT d.id FROM documents d JOIN clients c ON d.client_id = c.id WHERE d.id = ? AND c.user_id = ?)").run(req.params.id, req.user.id);
    res.status(204).send();
  });

  // Settings & Admin
  app.get("/api/settings", authenticateToken, (req: any, res) => {
    const settings = db.prepare("SELECT key, value FROM settings WHERE user_id = ?").all(req.user.id) as any[];
    res.json(settings.reduce((acc, c) => ({ ...acc, [c.key]: c.value }), {}));
  });

  app.patch("/api/settings", authenticateToken, (req: any, res) => {
    for (const [key, value] of Object.entries(req.body)) {
      db.prepare("INSERT OR REPLACE INTO settings (user_id, key, value) VALUES (?, ?, ?)").run(req.user.id, key, value);
    }
    res.json({ success: true });
  });

  app.get("/api/admin/users", authenticateToken, isAdmin, (req, res) => {
    res.json(db.prepare("SELECT id, email, subscription_status, subscription_expiry, plan, is_admin FROM users").all());
  });

  app.patch("/api/admin/users/:id", authenticateToken, isAdmin, (req, res) => {
    const { subscription_status, plan, is_admin } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.params.id) as any;
    if (!user) return res.status(404).json({ error: "Usuário não encontrado" });

    const newStatus = subscription_status !== undefined ? subscription_status : user.subscription_status;
    const newPlan = plan !== undefined ? plan : user.plan;
    const newIsAdmin = is_admin !== undefined ? is_admin : user.is_admin;

    let expiry = user.subscription_expiry;
    if (subscription_status !== undefined) {
      const d = new Date();
      if (newStatus === 'active') d.setDate(d.getDate() + 30);
      else if (newStatus === 'lifetime' || newIsAdmin === 1) d.setFullYear(d.getFullYear() + 100);
      else if (newStatus === 'trial') d.setDate(d.getDate() + 3);
      expiry = d.toISOString();
    }

    db.prepare("UPDATE users SET subscription_status = ?, plan = ?, is_admin = ?, subscription_expiry = ? WHERE id = ?")
      .run(newStatus, newPlan, newIsAdmin, expiry, req.params.id);
    res.json({ success: true });
  });

  app.post("/api/admin/users", authenticateToken, isAdmin, (req, res) => {
    const { email, password, is_admin, subscription_status } = req.body;
    try {
      const hashedPassword = bcrypt.hashSync(password, 10);
      const expiry = new Date();
      if (subscription_status === 'active') expiry.setDate(expiry.getDate() + 30);
      else if (subscription_status === 'lifetime' || is_admin === 1) expiry.setFullYear(expiry.getFullYear() + 100);
      else expiry.setDate(expiry.getDate() + 3); // trial

      db.prepare("INSERT INTO users (email, password, is_admin, subscription_status, subscription_expiry, plan) VALUES (?, ?, ?, ?, ?, ?)")
        .run(email, hashedPassword, is_admin || 0, subscription_status || 'trial', expiry.toISOString(), 'trial');
      res.status(201).json({ success: true });
    } catch (error) {
      res.status(400).json({ error: "E-mail já cadastrado" });
    }
  });

  app.delete("/api/admin/users/:id", authenticateToken, isAdmin, (req: any, res) => {
    if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: "Você não pode excluir a si mesmo" });
    db.prepare("DELETE FROM users WHERE id = ?").run(req.params.id);
    res.status(204).send();
  });

  app.get("/api/admin/payments", authenticateToken, isAdmin, (req, res) => {
    const payments = db.prepare("SELECT * FROM pending_payments ORDER BY created_at DESC").all();
    res.json(payments);
  });

  app.post("/api/admin/payments/:id/approve", authenticateToken, isAdmin, (req, res) => {
    const payment = db.prepare("SELECT * FROM pending_payments WHERE id = ?").get(req.params.id) as any;
    if (!payment) return res.status(404).json({ error: "Pagamento não encontrado" });
    db.prepare("UPDATE pending_payments SET status = 'approved' WHERE id = ?").run(req.params.id);
    const expiry = new Date();
    expiry.setDate(expiry.getDate() + 30);
    db.prepare("UPDATE users SET subscription_status = 'active', subscription_expiry = ?, plan = ? WHERE id = ?").run(expiry.toISOString(), payment.plan, payment.user_id);
    res.json({ success: true });
  });

  app.post("/api/admin/payments/:id/reject", authenticateToken, isAdmin, (req, res) => {
    const payment = db.prepare("SELECT * FROM pending_payments WHERE id = ?").get(req.params.id) as any;
    if (payment) {
      db.prepare("UPDATE pending_payments SET status = 'rejected' WHERE id = ?").run(req.params.id);
      db.prepare("UPDATE users SET subscription_status = 'expired' WHERE id = ?").run(payment.user_id);
    }
    res.json({ success: true });
  });

  // Payments
  app.get("/api/payments/pix-key", authenticateToken, (req, res) => {
    const admin = db.prepare("SELECT id FROM users WHERE is_admin = 1 LIMIT 1").get() as any;
    const pix = admin ? db.prepare("SELECT value FROM settings WHERE user_id = ? AND key = 'pix_key'").get(admin.id) as any : null;
    res.json({ pix_key: pix?.value || 'Chave não configurada' });
  });

  app.post("/api/payments/notify", authenticateToken, (req: any, res) => {
    const { plan } = req.body;
    const expiry = new Date();
    expiry.setDate(expiry.getDate() + 30);
    db.prepare("UPDATE users SET subscription_status = 'active', subscription_expiry = ?, plan = ? WHERE id = ?").run(expiry.toISOString(), plan, req.user.id);
    db.prepare("INSERT INTO pending_payments (user_id, email, amount, plan) VALUES (?, ?, ?, ?)").run(req.user.id, req.user.email, PLAN_PRICES[plan] || 89.90, plan);
    
    const updatedUser = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id) as any;
    const token = jwt.sign({ id: updatedUser.id, email: updatedUser.email, is_admin: updatedUser.is_admin }, JWT_SECRET, { expiresIn: '24h' });
    
    res.json({ 
      success: true, 
      token, 
      user: { 
        id: updatedUser.id, 
        email: updatedUser.email, 
        is_admin: updatedUser.is_admin, 
        plan: updatedUser.plan, 
        subscription_status: updatedUser.subscription_status, 
        subscription_expiry: updatedUser.subscription_expiry 
      } 
    });
  });

  // Static & SPA
  const distPath = path.resolve(rootDir, "dist");
  app.use(express.static(path.resolve(rootDir, "public")));
  if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get("*", (req, res) => res.sendFile(path.join(distPath, "index.html")));
  } else {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa", root: rootDir });
    app.use(vite.middlewares);
    app.get("*", async (req, res) => {
      let template = fs.readFileSync(path.join(rootDir, "index.html"), "utf-8");
      res.status(200).set({ "Content-Type": "text/html" }).send(await vite.transformIndexHtml(req.originalUrl, template));
    });
  }

  app.listen(PORT, "0.0.0.0", () => console.log(`Servidor rodando na porta ${PORT}`));
}

startServer().catch(err => console.error(err));
