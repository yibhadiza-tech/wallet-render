# Wallet Trial Server (Render-friendly)

No native modules. Works on Render without compilation issues.

## Run
```bash
npm install
npm start
```

## Endpoints
- GET /health
- GET /splits
- POST /splits
- PUT /splits/:id
- DELETE /splits/:id
- GET /splits.env
- GET /splits.validate

Note: On Render free tier, filesystem may reset on redeploy/restart.
