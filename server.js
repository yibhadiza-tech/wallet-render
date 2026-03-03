const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

const DATA_FILE = path.join(__dirname, "data.json");

const isAddress = (addr) => /^0x[a-fA-F0-9]{40}$/.test(addr);

const seed = [
  { id: 1, label: "MASTER WALLET", wallet: "0x0cc84F7549fe960c1Ba585826757EED57B9e9987", percent: 55.0 },
  { id: 2, label: "Wallet 1", wallet: "0xEB97020acd5307438CD638892Be1D3516587Bbe3", percent: 20.0 },
  { id: 3, label: "Wallet 2", wallet: "0xa0cefa3e958101c43f8de6f4562ac61d82305aa5", percent: 10.0 },
  { id: 4, label: "Wallet 3", wallet: "0x3b4a1b8cbc05d6dced3708a766bba889432d110a", percent: 2.5 },
  { id: 5, label: "Wallet 4", wallet: "0x8f7119f62e1ed020b38e840fa44b7f83ac53aae7", percent: 2.5 },
  { id: 6, label: "Wallet 5", wallet: "0xAd0c6CA69A478c4E290550630a99291Af3734AD5", percent: 2.5 },
  { id: 7, label: "Wallet 6", wallet: "0x89F5dfdE1255e6bDF3760A5d18743D1586a76120", percent: 2.5 },
  { id: 8, label: "Wallet 7", wallet: "0xb6C2464E4554261b96582423a2291B71d3600182", percent: 2.5 },
  { id: 9, label: "Wallet 8", wallet: "0x4cd72c19e367c77746d1314744b3c53b1bb7cc4a", percent: 2.5 },
];

function loadData() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ items: seed }, null, 2));
    return { items: seed };
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed.items || !Array.isArray(parsed.items)) throw new Error("Invalid data");
    return parsed;
  } catch (e) {
    // If corrupted, reset to seed
    fs.writeFileSync(DATA_FILE, JSON.stringify({ items: seed }, null, 2));
    return { items: seed };
  }
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function totalPercent(items) {
  return items.reduce((acc, x) => acc + Number(x.percent || 0), 0);
}

function nextId(items) {
  return items.length ? Math.max(...items.map(i => i.id)) + 1 : 1;
}

app.get("/health", (req, res) => res.json({ ok: true }));

app.get("/splits", (req, res) => {
  const data = loadData();
  res.json({ items: data.items, totalPercent: totalPercent(data.items) });
});

app.post("/splits", (req, res) => {
  const data = loadData();
  const { label, wallet, percent } = req.body;

  if (!label || typeof label !== "string") return res.status(400).json({ error: "label required" });
  if (!wallet || typeof wallet !== "string" || !isAddress(wallet)) return res.status(400).json({ error: "wallet must be valid 0x address" });
  if (typeof percent !== "number" || percent <= 0) return res.status(400).json({ error: "percent must be number > 0" });

  const item = { id: nextId(data.items), label, wallet, percent };
  data.items.push(item);
  saveData(data);

  res.json({ ok: true, items: data.items, totalPercent: totalPercent(data.items) });
});

app.put("/splits/:id", (req, res) => {
  const data = loadData();
  const id = Number(req.params.id);
  const idx = data.items.findIndex(x => x.id === id);
  if (idx === -1) return res.status(404).json({ error: "not found" });

  const existing = data.items[idx];
  const label = req.body.label ?? existing.label;
  const wallet = req.body.wallet ?? existing.wallet;
  const percent = req.body.percent ?? existing.percent;

  if (!label || typeof label !== "string") return res.status(400).json({ error: "label required" });
  if (!wallet || typeof wallet !== "string" || !isAddress(wallet)) return res.status(400).json({ error: "wallet must be valid 0x address" });
  if (typeof percent !== "number" || percent <= 0) return res.status(400).json({ error: "percent must be number > 0" });

  data.items[idx] = { ...existing, label, wallet, percent };
  saveData(data);

  res.json({ ok: true, items: data.items, totalPercent: totalPercent(data.items) });
});

app.delete("/splits/:id", (req, res) => {
  const data = loadData();
  const id = Number(req.params.id);
  data.items = data.items.filter(x => x.id !== id);
  saveData(data);

  res.json({ ok: true, items: data.items, totalPercent: totalPercent(data.items) });
});

app.get("/splits.env", (req, res) => {
  const data = loadData();
  const items = data.items.map(({ label, wallet, percent }) => ({ label, wallet, percent }));
  res.type("text/plain").send(JSON.stringify(items));
});

app.get("/splits.validate", (req, res) => {
  const data = loadData();
  const total = totalPercent(data.items);
  res.json({ totalPercent: total, ok: Math.abs(total - 100) < 0.0001 });
});

const port = process.env.PORT || 3000;
// Simple live dashboard
app.get("/", (req, res) => {
  res.type("html").send(`
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Wallet Outlook</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 24px; }
    h1 { margin: 0 0 6px; }
    .meta { margin: 0 0 18px; }
    table { border-collapse: collapse; width: 100%; max-width: 1100px; }
    th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
    th { background: #f5f5f5; }
    .ok { color: #0a7a2f; font-weight: 700; }
    .bad { color: #b00020; font-weight: 700; }
    .small { font-size: 12px; opacity: .75; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  </style>
</head>
<body>
  <h1>Live Wallet Outlook</h1>
  <div class="meta">
    Total: <span id="total">...</span>%
    <span id="status"></span>
    <div class="small">Auto-refresh every 5 seconds</div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Label</th>
        <th>Wallet</th>
        <th>Percent</th>
      </tr>
    </thead>
    <tbody id="rows"></tbody>
  </table>

  <script>
    async function load() {
      const r = await fetch('/splits');
      const data = await r.json();

      document.getElementById('total').textContent =
        (Math.round(data.totalPercent * 1000) / 1000).toString();

      const ok = Math.abs(data.totalPercent - 100) < 0.0001;
      const status = document.getElementById('status');
      status.textContent = ok ? '✓ OK' : '✗ Not 100%';
      status.className = ok ? 'ok' : 'bad';

      const rows = document.getElementById('rows');
      rows.innerHTML = '';
      for (const item of data.items) {
        const tr = document.createElement('tr');
        tr.innerHTML = \`
          <td>\${item.label}</td>
          <td><code>\${item.wallet}</code></td>
          <td>\${item.percent}</td>
        \`;
        rows.appendChild(tr);
      }
    }

    load();
    setInterval(load, 5000);
  </script>
</body>
</html>
  `);
});
app.listen(port, () => console.log(`Trial server running on port ${port}`));
