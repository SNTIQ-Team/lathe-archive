# SNTIQ Lathe

> **Archived.** Development continues in [SNTIQ-Team/legal](https://github.com/SNTIQ-Team/legal). This repository keeps the earlier implementation under its original license and is no longer updated.

Complete the German legal aid declaration (form ZP 1a) in your browser and download the filled PDF. [Open Lathe](https://sntiq.com/dt/lathe)

The questionnaire covers sections A to K of the declaration of personal and financial circumstances for Prozesskostenhilfe or Verfahrenskostenhilfe. Choose German, English, Russian or Ukrainian for the questions. A live preview shows your entries in the German form. The questionnaire shows the sections that apply to your answers.

Lathe fills the PDF in your browser with pdf-lib and displays it with PDF.js. You can opt in to save a draft on the current device. Download the completed form, sign it and submit it with the relevant documents to the court. [Official form and instructions](https://justiz.de/service/formular/dateien/zp1a.pdf)

## Run locally

Use Node.js 22.13 or later and npm. From the repository root, run:

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The application opens at `/dt/lathe`. The blank form, fonts and PDF.js worker are served from the same installation.

## Tests and production build

```sh
npm test
npm run typecheck
npm run lint
npm run build
npm start
```

The tests cover conditional sections, field validation, dates, PDF field values and preview updates.

## Licenses

The Lathe code in this repository uses Apache 2.0. Its original documentation and editorial material use CC BY 4.0. The official form and the bundled fonts retain their own terms. [Licenses and attribution](LICENSING.md)
