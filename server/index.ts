import { createApp } from './app';
import { loadEnvFile, readConfig } from './config';
import { openStore } from './db';
import { createProviders } from './llm';
import { createSttEngine } from './stt';

loadEnvFile();
const config = readConfig();
const store = openStore(config.dbPath);
const stt = createSttEngine(config.sttModelDir, config.sttThreads);
const app = createApp({ config, store, providers: createProviders(config), stt });

if (!config.admin.username || !config.admin.password) console.warn('[api] Admin login disabled. Run `make setup`.');
if (!stt.available()) console.warn('[api] Speech model not found. Run `make stt-setup` to enable voice input.');

app.server.on('error', (error) => {
  console.error(`[api] ${error.message}`);
  process.exit(1);
});
app.server.listen(config.port, config.host, () => console.log(`[api] Backend listening on http://${config.host}:${config.port}`));

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().then(() => {
      store.close();
      process.exit(0);
    });
  });
}
