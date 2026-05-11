# Compr — TCG Vendor Tool

Fast offers, inventory tracking and card show management for Pokémon TCG vendors.

## Setup

### 1. Create a GitHub repository
1. Go to github.com and sign in as **ohnoitspo**
2. Click **+** → **New repository**
3. Name it exactly: `compr`
4. Set to **Public**
5. Click **Create repository**

### 2. Add your API keys
Create a file called `.env` in this folder with your keys:
```
REACT_APP_VISION_API_KEY=your_google_cloud_vision_key_here
REACT_APP_EBAY_APP_ID=your_ebay_app_id_here
REACT_APP_EBAY_CERT_ID=your_ebay_cert_id_here
```
⚠️ Never commit this file to GitHub — it's in .gitignore.

### 3. Deploy to GitHub Pages
```bash
npm install
npm run deploy
```

Your app will be live at: **https://ohnoitspo.github.io/compr**

### 4. Add to home screen

**iPhone/iPad (Safari):**
1. Open https://ohnoitspo.github.io/compr in Safari
2. Tap the Share button
3. Tap "Add to Home Screen"
4. Tap Add

**Android (Chrome):**
1. Open https://ohnoitspo.github.io/compr in Chrome
2. Tap the three dots menu
3. Tap "Add to Home Screen"
4. Chrome may show an "Install app" banner automatically

## Usage

1. **Start Show** — enter your starting float, optionally import Collectr CSV
2. **New Transaction** — scan card or enter manually, set offer %, show customer
3. **Inventory** — view all cards (imported + acquired today)
4. **End of Day** — summary, export CSV for Collectr update

## Tech Stack

- React 18
- localStorage (offline data)
- Service Worker (offline capability)
- Google Cloud Vision API (card scanning)
- eBay Browse API AU (price reference)
- GitHub Pages (hosting)
