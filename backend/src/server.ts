import app from './app.js';

const port = Number(process.env.PORT ?? 3001);

export function startServer() {
  return app.listen(port, () => {
    console.log(`DroneLite backend listening on http://localhost:${port}`);
  });
}
