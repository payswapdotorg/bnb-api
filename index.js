import express from "express";
import fetch from "node-fetch";

const app = express();
const PORT = 3000;

// Helper: fetch JSON safely
async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} - ${res.statusText}`);
  return res.json();
}

app.get("/bnb/:currency", async (req, res) => {
  try {
    const fiat = req.params.currency.toLowerCase();

    // 1. Try direct conversion: BNB → fiat
    const direct = await fetchJSON(
      `https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=${fiat}`
    );

    if (direct.binancecoin && direct.binancecoin[fiat]) {
      return res.json({
        currency: fiat.toUpperCase(),
        bnbValue: direct.binancecoin[fiat],
        method: "direct"
      });
    }

    // 2. Fallback: fiat → USD (via exchangerate.host)
    const fiatToUsd = await fetchJSON(
        `https://api.exchangerate.host/convert?from=${fiat}&to=usd&amount=1&access_key=8cc92d30a294cfa33b4768e6bb0c6420`
    );

    if (!fiatToUsd.result) {
      return res.status(404).json({
        error: `Currency ${fiat.toUpperCase()} not supported`
      });
    }

    const usdValue = fiatToUsd.result; // how many USD = 1 fiat

    // 3. Get BNB in USD
    const bnbInUsd = await fetchJSON(
      "https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=usd"
    );

    const bnbUsdPrice = bnbInUsd.binancecoin.usd;
    const fiatInBnb = usdValue / bnbUsdPrice;

    return res.json({
      currency: fiat.toUpperCase(),
      bnbValue: fiatInBnb,
      method: "via USD"
    });
  } catch (err) {
    return res.status(500).json({
      error: "Failed to fetch BNB value",
      details: err.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`✅ API running at http://localhost:${PORT}`);
});
