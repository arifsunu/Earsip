// pages/api/[action].js
// Vercel API Route — Proxy ke Google Apps Script
// Semua request dari frontend diteruskan ke GAS Web App URL

export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const GAS_URL = process.env.GAS_WEB_APP_URL;
  const API_KEY = process.env.GAS_API_KEY;

  if (!GAS_URL) {
    return res.status(500).json({ success: false, message: 'GAS_WEB_APP_URL tidak dikonfigurasi.' });
  }

  try {
    const { action } = req.query;
    const body       = req.method === 'POST' ? req.body : {};

    const gasPayload = {
      action : action || body.action,
      payload: body.payload || {},
      apiKey : API_KEY || ''
    };

    const gasRes = await fetch(GAS_URL, {
      method : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body   : JSON.stringify(gasPayload)
    });

    if (!gasRes.ok) {
      throw new Error(`GAS responded with status ${gasRes.status}`);
    }

    const data = await gasRes.json();
    return res.status(200).json(data);
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Proxy error: ' + err.message
    });
  }
}

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '15mb' // untuk upload file base64
    }
  }
};
