# Screen Time Manager (Local)

A simple, single-page website to manage daily screen time, with:
- Daily allowance (minutes)
- Start/stop sessions with live countdown
- Automatic daily totals and session log
- Extra minutes for today
- Lightweight parent PIN lock (optional)
- All data stored locally in your browser (localStorage)

## Usage
1. Open `index.html` in your browser.
2. Click "Parent Mode" to reveal Parent Controls.
3. Set a daily allowance in minutes and optionally a PIN.
4. Use "Start Session" / "Stop Session" during usage.
5. Grant extra minutes for the day if needed.
6. Use "Clear Today" to reset today’s sessions and extras.

Notes:
- The PIN is stored locally and is a convenience deterrent, not strong security.
- Active sessions survive refresh (timer resumes from start time).
- Remaining time includes today’s extra minutes.

## Files
- `index.html` – App UI
- `style.css` – Minimal styling
- `app.js` – Logic and localStorage persistence
