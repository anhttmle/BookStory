import { createServer } from 'node:http';
import express, { type ErrorRequestHandler, type Request } from 'express';
import { LIMITS, type AdminConfig, type InterviewConfig, type LlmSettings } from '../shared/api';
import { createAuth, hashPassword, parseEmail, parsePassword, verifyPassword } from './auth';
import type { Config } from './config';
import type { Store } from './db';
import { HttpError, idParam, text } from './errors';
import { buildRevisionPrompt, buildUserPrompt, cleanMarkdown, LlmError, REVISION_PROMPT, type LlmProvider } from './llm';
import { replaceSection, splitSections } from '../shared/sections';
import { CREDIT_PACKS, MATERIALS } from '../shared/store';
import { createLimiter } from './rateLimit';
import type { SttEngine } from './stt';
import { attachStt } from './stt/socket';

const body = (req: Request): Record<string, unknown> => (req.body && typeof req.body === 'object' ? req.body : {});

function questionInput(req: Request) {
  const b = body(req);
  return {
    text: text(b.text, 'Question', LIMITS.questionMax),
    hint: text(b.hint, 'Hint', LIMITS.hintMax, { optional: true }),
    required: b.required === true,
  };
}

function promptInput(req: Request) {
  const b = body(req);
  return { name: text(b.name, 'Name', LIMITS.promptNameMax), content: text(b.content, 'System prompt', LIMITS.promptMax) };
}

export function createApp({ config, store, providers, stt }: { config: Config; store: Store; providers: LlmProvider[]; stt: SttEngine }) {
  const app = express();
  const auth = createAuth(store, config);
  const tooMany = 'Too many attempts. Please wait a few minutes and try again.';
  const loginByAccount = createLimiter(10, 15 * 60_000, tooMany);
  const loginByIp = createLimiter(50, 15 * 60_000, tooMany);
  const signups = createLimiter(20, 60 * 60_000, tooMany);
  const generations = createLimiter(config.generateLimitPerHour, 60 * 60_000, 'You have reached the hourly limit for generating books. Please try again later.');
  const generating = new Set<string>();

  const provider = (id: unknown) => providers.find((p) => p.id === id);
  const llmSettings = (): LlmSettings => {
    const saved = store.getLlm();
    if (saved && provider(saved.provider)) return saved;
    return { provider: 'gemini', model: provider('gemini')?.defaultModel ?? '' };
  };
  const readyProvider = () => {
    const settings = llmSettings();
    const p = provider(settings.provider);
    return p?.configured && settings.model ? { provider: p, model: settings.model } : null;
  };

  /** Counts failed logins per account and per IP. */
  async function guardedLogin(req: Request, account: string, attempt: () => Promise<boolean> | boolean, message: string) {
    const ip = req.ip ?? 'unknown';
    loginByIp.check(ip);
    loginByAccount.check(account);
    loginByAccount.hit(account);
    loginByIp.hit(ip);
    if (!(await attempt())) throw new HttpError(401, message);
    loginByAccount.reset(account);
  }

  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    // Browsers cannot send this header cross-site without a CORS preflight, which we never allow.
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.get('x-bookstory') !== '1') {
      throw new HttpError(403, 'Request blocked.');
    }
    next();
  });
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => void res.json({ ok: true }));

  /* User accounts */
  app.get('/api/auth/me', (req, res) => void res.json({ user: auth.session(req.headers.cookie, 'user') }));
  app.post('/api/auth/signup', async (req, res) => {
    const email = parseEmail(body(req).email);
    const password = parsePassword(body(req).password, LIMITS.passwordMin);
    signups.take(req.ip ?? 'unknown');
    const id = store.createUser(email, await hashPassword(password));
    res.status(201).json({ user: auth.start(req, res, 'user', id) });
  });
  app.post('/api/auth/login', async (req, res) => {
    const email = parseEmail(body(req).email);
    const password = parsePassword(body(req).password);
    const user = store.findUser(email);
    await guardedLogin(req, `user:${email}`, () => verifyPassword(password, user?.password_hash), 'Incorrect email or password.');
    res.json({ user: auth.start(req, res, 'user', user!.id) });
  });
  app.post('/api/auth/logout', (req, res) => {
    auth.end(req, res, 'user');
    res.json({ ok: true });
  });

  /* Admin */
  app.get('/api/admin/me', (req, res) => void res.json({ user: auth.session(req.headers.cookie, 'admin') }));
  app.post('/api/admin/login', async (req, res) => {
    const b = body(req);
    await guardedLogin(req, `admin:${req.ip}`, () => auth.checkAdmin(b.username, b.password), 'Incorrect username or password.');
    res.json({ user: auth.start(req, res, 'admin', null) });
  });

  const admin = express.Router();
  admin.use((req, _res, next) => {
    auth.require(req, 'admin');
    next();
  });
  app.use('/api/admin', admin);

  admin.post('/logout', (req, res) => {
    auth.end(req, res, 'admin');
    res.json({ ok: true });
  });
  admin.get('/config', (_req, res) => {
    const result: AdminConfig = {
      questions: store.listQuestions(),
      prompts: store.listPrompts(),
      llm: llmSettings(),
      providers: providers.map(({ id, name, configured, defaultModel, envVars }) => ({ id, name, configured, defaultModel, envVars })),
    };
    res.json(result);
  });

  admin.post('/questions', (req, res) => void res.status(201).json(store.addQuestion(questionInput(req))));
  admin.put('/questions/order', (req, res) => void res.json(store.reorderQuestions(body(req).ids)));
  admin.put('/questions/:id', (req, res) => void res.json(store.updateQuestion(idParam(req.params.id), questionInput(req))));
  admin.delete('/questions/:id', (req, res) => {
    store.deleteQuestion(idParam(req.params.id));
    res.json({ ok: true });
  });

  admin.post('/prompts', (req, res) => void res.status(201).json(store.addPrompt(promptInput(req))));
  admin.put('/prompts/:id', (req, res) => void res.json(store.updatePrompt(idParam(req.params.id), promptInput(req))));
  admin.post('/prompts/:id/activate', (req, res) => void res.json(store.activatePrompt(idParam(req.params.id))));
  admin.delete('/prompts/:id', (req, res) => {
    store.deletePrompt(idParam(req.params.id));
    res.json({ ok: true });
  });

  admin.put('/llm', (req, res) => {
    const p = provider(body(req).provider);
    if (!p) throw new HttpError(400, 'Unknown provider.');
    if (!p.configured) throw new HttpError(400, `${p.name} is not configured. Set ${p.envVars[0]} in .env and restart the server.`);
    const settings: LlmSettings = { provider: p.id, model: text(body(req).model, 'Model', LIMITS.modelMax) };
    store.setLlm(settings);
    res.json(settings);
  });

  /* Interview */
  app.get('/api/interview', (req, res) => {
    auth.require(req, 'user');
    const result: InterviewConfig = {
      questions: store.listQuestions(),
      sttAvailable: stt.available(),
      generationAvailable: !!readyProvider(),
    };
    res.json(result);
  });

  app.post('/api/generate', async (req, res) => {
    const user = auth.require(req, 'user');
    const raw = body(req).answers;
    if (!Array.isArray(raw) || raw.length > LIMITS.questionsMax) throw new HttpError(400, 'Answers are missing or invalid.');
    const answers = new Map<number, string>();
    for (const item of raw) {
      if (item && typeof item.questionId === 'number') answers.set(item.questionId, text(item.answer, 'Each answer', LIMITS.answerMax, { optional: true }));
    }

    const items: { question: string; answer: string }[] = [];
    let total = 0;
    for (const q of store.listQuestions()) {
      const answer = answers.get(q.id) ?? '';
      if (!answer && q.required) throw new HttpError(400, `Please answer the required question: "${q.text}"`);
      if (answer) items.push({ question: q.text, answer });
      total += answer.length;
    }
    if (!items.length) throw new HttpError(400, 'Answer at least one question first.');
    if (total > LIMITS.answersTotalMax) throw new HttpError(400, `Your answers are too long. Keep them under ${LIMITS.answersTotalMax} characters in total.`);

    const llm = readyProvider();
    const system = store.activePrompt();
    if (!llm || !system) throw new HttpError(503, 'Book generation is not configured yet. Please contact the administrator.');
    if (generating.has(user.id)) throw new HttpError(409, 'A book is already being generated for your account.');
    generations.take(user.id);
    generating.add(user.id);

    const timeout = AbortSignal.timeout(config.generateTimeoutMs);
    const disconnected = new AbortController();
    res.on('close', () => disconnected.abort());
    try {
      const output = await llm.provider.generate({
        model: llm.model,
        system: system.content,
        prompt: buildUserPrompt(items),
        signal: AbortSignal.any([timeout, disconnected.signal]),
      });
      const markdown = cleanMarkdown(output);
      if (!markdown) throw new LlmError('The AI service returned an empty book. Please try again.');
      res.json({ markdown });
    } catch (error) {
      if (disconnected.signal.aborted) return;
      if (timeout.aborted) throw new HttpError(504, 'Generating the book took too long. Please try again.');
      console.error(`[llm] ${llm.provider.id}:`, error instanceof LlmError ? error.detail : error);
      throw new HttpError(502, error instanceof LlmError ? error.message : 'Could not reach the AI service. Please try again.');
    } finally {
      generating.delete(user.id);
    }
  });

  app.post('/api/regenerate', async (req, res) => {
    const user = auth.require(req, 'user');
    const b = body(req);
    const markdown = text(b.markdown, 'The book', LIMITS.markdownMax);
    const comments = <T>(value: unknown, parse: (item: Record<string, unknown>) => T): T[] => {
      if (value === undefined) return [];
      if (!Array.isArray(value) || value.length > LIMITS.commentsMax) throw new HttpError(400, 'Comments are invalid.');
      return value.map((item) => parse(item && typeof item === 'object' ? item : {}));
    };
    const agendaComments = comments(b.agendaComments, (c) => ({ title: text(c.title, 'Agenda entry', 300), text: text(c.text, 'Each comment', LIMITS.commentMax) }));
    const passageComments = comments(b.passageComments, (c) => ({ quote: text(c.quote, 'Quoted passage', LIMITS.quoteMax), text: text(c.text, 'Each comment', LIMITS.commentMax) }));
    if (!agendaComments.length && !passageComments.length) throw new HttpError(400, 'Add at least one comment before regenerating.');

    const sections = splitSections(markdown);
    let target: string | null = null;
    if (b.section !== null && b.section !== undefined) {
      if (typeof b.section !== 'number' || !sections[b.section]) throw new HttpError(400, 'That section no longer exists. Reload and try again.');
      target = sections[b.section].title;
    }
    const source = target === null ? markdown : markdown.slice(sections[b.section as number].start, sections[b.section as number].end);

    const llm = readyProvider();
    if (!llm) throw new HttpError(503, 'Book generation is not configured yet. Please contact the administrator.');
    if (generating.has(user.id)) throw new HttpError(409, 'A book is already being generated for your account.');
    generations.take(user.id);
    generating.add(user.id);

    const timeout = AbortSignal.timeout(config.generateTimeoutMs);
    const disconnected = new AbortController();
    res.on('close', () => disconnected.abort());
    try {
      const output = await llm.provider.generate({
        model: llm.model,
        system: REVISION_PROMPT,
        prompt: buildRevisionPrompt(source, { agendaComments, passageComments }, target),
        signal: AbortSignal.any([timeout, disconnected.signal]),
      });
      const revised = cleanMarkdown(output);
      if (!revised) throw new LlmError('The AI service returned an empty result. Please try again.');
      const result = target === null ? revised : replaceSection(markdown, sections[b.section as number], revised);
      res.json({ markdown: result.endsWith('\n') ? result : `${result}\n` });
    } catch (error) {
      if (disconnected.signal.aborted) return;
      if (timeout.aborted) throw new HttpError(504, 'Regenerating took too long. Please try again.');
      console.error(`[llm] ${llm.provider.id}:`, error instanceof LlmError ? error.detail : error);
      throw new HttpError(502, error instanceof LlmError ? error.message : 'Could not reach the AI service. Please try again.');
    } finally {
      generating.delete(user.id);
    }
  });

  /* Cover materials store */
  app.get('/api/store', (req, res) => {
    const user = auth.require(req, 'user');
    res.json({ ...store.wallet(Number(user.id)), materials: MATERIALS, packs: CREDIT_PACKS });
  });
  app.post('/api/store/purchase', (req, res) => {
    const user = auth.require(req, 'user');
    const material = MATERIALS.find((m) => m.id === body(req).materialId);
    if (!material) throw new HttpError(404, 'That material is not in the store.');
    res.json(store.buyMaterial(Number(user.id), material));
  });
  // Demo checkout: credits are granted without a real payment.
  app.post('/api/store/credits', (req, res) => {
    const user = auth.require(req, 'user');
    const pack = CREDIT_PACKS.find((p) => p.id === body(req).packId);
    if (!pack) throw new HttpError(404, 'Unknown credit pack.');
    res.json(store.addCredits(Number(user.id), pack.credits));
  });

  app.use('/api', () => {
    throw new HttpError(404, 'Not found.');
  });

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof HttpError) return void res.status(error.status).json({ error: error.message });
    if (error?.type === 'entity.too.large') return void res.status(413).json({ error: 'That request is too large.' });
    if (error?.status >= 400 && error.status < 500) return void res.status(error.status).json({ error: 'Invalid request.' });
    console.error(error);
    res.status(500).json({ error: 'Something went wrong on the server.' });
  };
  app.use(onError);

  const server = createServer(app);
  const closeSockets = attachStt(server, stt, (req) => auth.session(req.headers.cookie, 'user')?.id ?? null);
  return {
    server,
    close: () =>
      new Promise<void>((resolve) => {
        closeSockets();
        stt.shutdown();
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
