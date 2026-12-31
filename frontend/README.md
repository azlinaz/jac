# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Resume workspace

The student Resume menu contains Resume Builder, Resume Evaluation, Resume Optimization, and Resume Insights. Optimization analyzes the saved Builder draft first, or the latest uploaded PDF/DOCX resume when no draft exists. AI suggestions are advisory: students can edit and accept or reject each one before saving a version.

Resume versions and their original content are stored in the MySQL `resume_versions` table, created by the backend SQLAlchemy metadata startup. The optimization API is under `/resumes/optimization`; analysis uses the configured Gemini service and returns an explicit error if AI processing is unavailable. Saved versions can be edited, deleted, branched for another target role, and compared with their original content and before/after scores.

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
