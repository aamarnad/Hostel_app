import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("hostel.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS tenants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    joining_date TEXT NOT NULL,
    address TEXT NOT NULL,
    id_proof TEXT NOT NULL,
    room_number TEXT NOT NULL,
    bed_number INTEGER NOT NULL,
    total_rent REAL NOT NULL,
    paid_rent REAL DEFAULT 0,
    status TEXT DEFAULT 'active'
  );
  CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_number TEXT NOT NULL UNIQUE,
    capacity INTEGER NOT NULL DEFAULT 4
  );
  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    date TEXT NOT NULL,
    method TEXT DEFAULT 'cash',
    notes TEXT,
    rent_month TEXT,
    FOREIGN KEY(tenant_id) REFERENCES tenants(id)
  );
`);

// Safely add new columns if they don't exist (for existing databases)
const addColumn = (table: string, column: string, def: string) => {
  try { db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${def}`); } catch (e) {}
};
addColumn('tenants', 'emergency_contact', 'TEXT');
addColumn('tenants', 'blood_group', 'TEXT');
addColumn('tenants', 'notes', 'TEXT');
addColumn('tenants', 'monthly_rent', 'REAL DEFAULT 0');
addColumn('payments', 'rent_month', 'TEXT');
try { db.exec("UPDATE tenants SET monthly_rent = total_rent WHERE monthly_rent = 0"); } catch (e) {}

// Seed rooms if empty
const roomCount = db.prepare("SELECT COUNT(*) as count FROM rooms").get() as any;
if (roomCount.count === 0) {
  const insertRoom = db.prepare("INSERT INTO rooms (room_number, capacity) VALUES (?, ?)");
  for (let i = 1; i <= 25; i++) {
    insertRoom.run(i.toString(), 4);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/stats", (req, res) => {
    const totalTenants = db.prepare("SELECT COUNT(*) as count FROM tenants WHERE status = 'active'").get() as any;
    const financialStats = db.prepare("SELECT SUM(total_rent) as total, SUM(paid_rent) as paid FROM tenants WHERE status = 'active'").get() as any;
    const totalBeds = db.prepare("SELECT SUM(capacity) as total FROM rooms").get() as any;
    
    const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
    const currentMonthCollection = db.prepare("SELECT SUM(amount) as total FROM payments WHERE date LIKE ?").get(`${currentMonth}%`) as any;
    
    res.json({
      occupancy: totalTenants.count,
      totalBeds: totalBeds.total || 0,
      totalRent: financialStats.total || 0,
      paidRent: financialStats.paid || 0,
      pendingRent: (financialStats.total || 0) - (financialStats.paid || 0),
      currentMonthCollection: currentMonthCollection.total || 0
    });
  });

  app.get("/api/rooms", (req, res) => {
    res.json(db.prepare("SELECT * FROM rooms ORDER BY CAST(room_number AS INTEGER), room_number").all());
  });

  app.post("/api/rooms", (req, res) => {
    try {
      const info = db.prepare("INSERT INTO rooms (room_number, capacity) VALUES (?, ?)").run(req.body.room_number, req.body.capacity);
      res.json({ id: info.lastInsertRowid });
    } catch (e) { res.status(400).json({ error: "Room already exists" }); }
  });

  app.put("/api/rooms/:id", (req, res) => {
    try {
      db.prepare("UPDATE rooms SET room_number = ?, capacity = ? WHERE id = ?").run(req.body.room_number, req.body.capacity, req.params.id);
      res.json({ success: true });
    } catch (e) { res.status(400).json({ error: "Update failed" }); }
  });

  app.delete("/api/rooms/:id", (req, res) => {
    const room = db.prepare("SELECT room_number FROM rooms WHERE id = ?").get(req.params.id) as any;
    if (room) {
      const active = db.prepare("SELECT COUNT(*) as count FROM tenants WHERE room_number = ? AND status = 'active'").get(room.room_number) as any;
      if (active.count > 0) return res.status(400).json({ error: "Cannot delete room with active tenants" });
      db.prepare("DELETE FROM rooms WHERE id = ?").run(req.params.id);
    }
    res.json({ success: true });
  });

  app.get("/api/tenants", (req, res) => {
    const tenants = db.prepare("SELECT * FROM tenants ORDER BY CAST(room_number AS INTEGER), bed_number").all();
    res.json(tenants);
  });

  app.post("/api/tenants", (req, res) => {
    const { name, phone, emergency_contact, blood_group, joining_date, address, id_proof, room_number, bed_number, monthly_rent, total_rent, notes } = req.body;
    
    const existing = db.prepare("SELECT id FROM tenants WHERE room_number = ? AND bed_number = ? AND status = 'active'").get(room_number, bed_number);
    if (existing) return res.status(400).json({ error: "Bed already occupied" });

    const initial_total = total_rent !== undefined ? total_rent : monthly_rent;

    const info = db.prepare(`
      INSERT INTO tenants (name, phone, emergency_contact, blood_group, joining_date, address, id_proof, room_number, bed_number, monthly_rent, total_rent, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(name, phone, emergency_contact, blood_group, joining_date, address, id_proof, room_number, bed_number, monthly_rent, initial_total, notes);
    
    res.json({ id: info.lastInsertRowid });
  });

  app.put("/api/tenants/:id", (req, res) => {
    const { name, phone, emergency_contact, blood_group, joining_date, address, id_proof, room_number, bed_number, monthly_rent, total_rent, notes } = req.body;
    const { id } = req.params;

    const existing = db.prepare("SELECT id FROM tenants WHERE room_number = ? AND bed_number = ? AND status = 'active' AND id != ?").get(room_number, bed_number, id);
    if (existing) return res.status(400).json({ error: "Bed already occupied by another tenant" });

    db.prepare(`
      UPDATE tenants SET 
        name = ?, phone = ?, emergency_contact = ?, blood_group = ?, 
        joining_date = ?, address = ?, id_proof = ?, room_number = ?, 
        bed_number = ?, monthly_rent = ?, total_rent = ?, notes = ?
      WHERE id = ?
    `).run(name, phone, emergency_contact, blood_group, joining_date, address, id_proof, room_number, bed_number, monthly_rent, total_rent, notes, id);
    
    res.json({ success: true });
  });

  app.post("/api/admin/generate-rent", (req, res) => {
    try {
      db.prepare("UPDATE tenants SET total_rent = total_rent + monthly_rent WHERE status = 'active'").run();
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to generate rent" });
    }
  });

  app.get("/api/tenants/:id/payments", (req, res) => {
    res.json(db.prepare("SELECT * FROM payments WHERE tenant_id = ? ORDER BY date DESC, id DESC").all(req.params.id));
  });

  app.post("/api/tenants/:id/payments", (req, res) => {
    const { amount, date, method, notes, rent_month } = req.body;
    const tenantId = req.params.id;
    
    if (typeof amount !== 'number' || isNaN(amount) || amount <= 0) {
      return res.status(400).json({ error: "Invalid amount" });
    }

    const transaction = db.transaction(() => {
      db.prepare("INSERT INTO payments (tenant_id, amount, date, method, notes, rent_month) VALUES (?, ?, ?, ?, ?, ?)").run(tenantId, amount, date, method, notes || '', rent_month || '');
      db.prepare("UPDATE tenants SET paid_rent = paid_rent + ? WHERE id = ?").run(amount, tenantId);
    });

    try {
      transaction();
      res.json({ success: true });
    } catch (error) {
      console.error("Payment error:", error);
      res.status(500).json({ error: "Database error" });
    }
  });

  app.put("/api/payments/:id", (req, res) => {
    const { amount, date, method, notes, rent_month } = req.body;
    const paymentId = req.params.id;

    if (typeof amount !== 'number' || isNaN(amount) || amount <= 0) {
      return res.status(400).json({ error: "Invalid amount" });
    }

    const transaction = db.transaction(() => {
      const oldPayment = db.prepare("SELECT amount, tenant_id FROM payments WHERE id = ?").get(paymentId) as any;
      if (!oldPayment) throw new Error("Payment not found");

      const difference = amount - oldPayment.amount;

      db.prepare("UPDATE payments SET amount = ?, date = ?, method = ?, notes = ?, rent_month = ? WHERE id = ?").run(amount, date, method, notes || '', rent_month || '', paymentId);
      db.prepare("UPDATE tenants SET paid_rent = paid_rent + ? WHERE id = ?").run(difference, oldPayment.tenant_id);
    });

    try {
      transaction();
      res.json({ success: true });
    } catch (error) {
      console.error("Edit payment error:", error);
      res.status(500).json({ error: "Database error" });
    }
  });

  app.delete("/api/payments/:id", (req, res) => {
    const paymentId = req.params.id;

    const transaction = db.transaction(() => {
      const oldPayment = db.prepare("SELECT amount, tenant_id FROM payments WHERE id = ?").get(paymentId) as any;
      if (!oldPayment) throw new Error("Payment not found");

      db.prepare("DELETE FROM payments WHERE id = ?").run(paymentId);
      db.prepare("UPDATE tenants SET paid_rent = paid_rent - ? WHERE id = ?").run(oldPayment.amount, oldPayment.tenant_id);
    });

    try {
      transaction();
      res.json({ success: true });
    } catch (error) {
      console.error("Delete payment error:", error);
      res.status(500).json({ error: "Database error" });
    }
  });

  app.delete("/api/tenants/:id", (req, res) => {
    const { id } = req.params;
    db.prepare("UPDATE tenants SET status = 'inactive', room_number = 'CHECKED_OUT', bed_number = 0 WHERE id = ?").run(id);
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
