# Diff Checker

A private, client-side text and JSON comparison tool built with React, TypeScript, Vite, Tailwind CSS, and Monaco Editor.

## Features

- Text diff with side-by-side and inline Monaco views
- Whitespace, case, blank-line, and line-ending options
- Syntax highlighting for plain text, JSON, YAML, XML, SQL, JavaScript, TypeScript, Python, HTML, CSS, and Markdown
- Unified patch copy/download and live line statistics
- JSON validation, formatting, recursive key sorting, array-order and ignored-key comparisons
- Semantic JSON change table with path, type, old value, and new value filters
- File uploads and drag-and-drop, up to 5 MB per file
- Persistent inputs and options, system-aware dark/light themes, and keyboard shortcuts
- Everything runs in the browser; no API calls or uploads

## Local setup

```bash
npm install
npm run dev
```

Open the URL printed by Vite (usually `http://localhost:5173`).

Run checks with:

```bash
npm test
npm run build
npm run preview
```

## Deploy to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository in Vercel.
3. Use `npm run build` as the build command and `dist` as the output directory.
4. Deploy. Vercel automatically serves the static Vite output.

## Deploy to Cloudflare Pages

1. Push the repository to GitHub or GitLab.
2. Create a Cloudflare Pages project and connect the repository.
3. Set the build command to `npm run build`.
4. Set the build output directory to `dist`.
5. Deploy the project.
