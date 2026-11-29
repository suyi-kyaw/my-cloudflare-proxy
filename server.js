const express = require("express");
const cors = require("cors");
const { S3Client, GetObjectCommand } = require("@aws-sdk/client-s3");

const app = express();
app.use(cors()); // Allows your GitHub Pages site to call this server
app.use(express.json());

// 1. Setup Cloudflare R2 Client
const r2 = new S3Client({
  region: "auto",
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

// 2. Route to serve Images, Videos & Files from R2
// Usage in HTML: <img src="https://onrender.com" />
app.get("/file/:filename", async (req, res) => {
  try {
    const command = new GetObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: req.params.filename,
    });
    const response = await r2.send(command);
    if (response.ContentType) res.setHeader("Content-Type", response.ContentType);
    response.Body.pipe(res);
  } catch (err) {
    res.status(404).json({ error: "File not found" });
  }
});

// 3. Route to query Cloudflare D1 Database
// Usage: POST https://onrender.com with JSON { "sql": "SELECT * FROM posts;" }
app.post("/query", async (req, res) => {
  try {
    const { sql, params } = req.body;
    const response = await fetch(
      `https://cloudflare.com{process.env.CF_ACCOUNT_ID}/d1/database/${process.env.CF_DATABASE_ID}/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.CF_API_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ sql, params: params || [] }),
      }
    );
    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
