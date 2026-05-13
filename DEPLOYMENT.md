# SmartBus Deployment Guide

## 🚀 Deployment to Render (Backend) + Vercel (Frontend)

### 📋 Prerequisites
- GitHub repository with your code
- TiDB Cloud database credentials
- Render account (free tier)
- Vercel account (free tier)

---

## 🖥️ Backend Deployment (Render)

### 1. Prepare Backend
```bash
# Your backend is already configured with:
# - render.yaml configuration
# - Updated package.json
# - TiDB Cloud connection
```

### 2. Deploy to Render
1. Go to [render.com](https://render.com)
2. Click "New +" → "Web Service"
3. Connect your GitHub repository
4. Select the `server` folder as root directory
5. Configure:
   - **Name**: `smartbus-api`
   - **Runtime**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `node index.js`
   - **Instance Type**: Free

### 3. Environment Variables on Render
Add these in Render Dashboard → Environment:
```
NODE_ENV=production
PORT=10000
DB_HOST=gateway01.eu-central-1.prod.aws.tidbcloud.com
DB_PORT=4000
DB_NAME=smartbus_rwanda
DB_USER=2HZ5EDmzaYn1eVH.root
DB_PASSWORD=rWRaOOmTcKT2SOeh
JWT_SECRET=your_production_jwt_secret_here
CLIENT_URL=https://your-vercel-app.vercel.app
```

---

## 🌐 Frontend Deployment (Vercel)

### 1. Prepare Frontend
Your frontend is already configured with:
- `vercel.json` configuration
- Production API URL

### 2. Deploy to Vercel
1. Go to [vercel.com](https://vercel.com)
2. Click "New Project"
3. Import your GitHub repository
4. Select the `project` folder
5. Configure:
   - **Framework**: Vite
   - **Root Directory**: `project`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`

### 3. Environment Variables on Vercel
Add these in Vercel Dashboard → Settings → Environment Variables:
```
VITE_API_URL=https://smartbus-api.onrender.com
```

---

## 🔗 Important Updates Needed

### 1. Update CORS in Backend
In `server/index.js`, update the CORS origin:
```javascript
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true
}));
```

### 2. Update API URL in Frontend
In `project/src/lib/api.ts`, the API URL will automatically use:
```javascript
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
```

---

## 📱 Post-Deployment Steps

### 1. Test Live URLs
- Backend: `https://smartbus-api.onrender.com/api/test`
- Frontend: `https://your-vercel-app.vercel.app`

### 2. Update GitHub Repository
```bash
git add .
git commit -m "Configure for Render + Vercel deployment"
git push origin main
```

### 3. Enable Auto-Deployments
- Render: Enable auto-deploy on push to main branch
- Vercel: Enable auto-deploy on push to main branch

---

## 🔧 Troubleshooting

### Common Issues:
1. **CORS Errors**: Update CLIENT_URL on Render
2. **Database Connection**: Verify TiDB Cloud credentials
3. **Build Failures**: Check package.json scripts
4. **Environment Variables**: Ensure all are set correctly

### Render Logs:
- Dashboard → Services → smartbus-api → Logs

### Vercel Logs:
- Dashboard → Your Project → Functions → Logs

---

## 💡 Production Considerations

### Security:
- Change default passwords
- Use strong JWT secrets
- Enable HTTPS (automatic on both platforms)

### Performance:
- Monitor Render free tier limits (750 hours/month)
- Monitor Vercel bandwidth limits (100GB/month)

### Scaling:
- Upgrade to paid tiers when needed
- Consider CDN for static assets
- Implement caching strategies
