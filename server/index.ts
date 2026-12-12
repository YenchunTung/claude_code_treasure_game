// Local / long-running entry point. On Vercel, api/index.ts serves the same app as a function.
import { app } from './app';

const PORT = Number(process.env.PORT) || 3001;

app.listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`);
});
