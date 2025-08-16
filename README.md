# Kid Progress Tracker

A simple single-page app to track your kid's study progress. No backend, all data stays in your browser (localStorage).

## Quick start

- Option A: Open `kid-progress-tracker/index.html` in a browser using your editor's preview.
- Option B: Serve locally via Python:

```bash
cd /workspace/kid-progress-tracker
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Features

- Subjects management
- Weekly minutes goal and progress bar
- Log sessions with date, subject, topic, minutes, score, status, and notes
- Filter by subject/date and search
- Subject-wise totals and average score
- Export/Import JSON
- Print-friendly view

## Data

Stored in `localStorage` under the key `kpt_data_v1`.