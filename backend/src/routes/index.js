import OpenAI from 'openai';
import knex from '../db/index.js';

function getOpenAI() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not set');
  }
  return new OpenAI({ apiKey });
}

function fallbackAssistantType(prompt) {
  const normalized = prompt.toLowerCase();
  const salesKeywords = [
    'demo', 'pricing', 'price', 'buy', 'purchase', 'trial', 'plan', 'quote',
    'product', 'solution', 'upgrade', 'enterprise', 'team', 'license', 'subscribe',
    'sell', 'sales', 'offer', 'discount', 'proposal', 'pitch', 'meeting to discuss', 'book a demo', 'schedule a demo'
  ];
  const followupKeywords = [
    'follow up', 'following up', 'just checking', 'check in', 'touch base', 'ping', 'reminder',
    'circle back', 'check on', 'any update', 'gentle reminder'
  ];

  if (salesKeywords.some(k => normalized.includes(k))) return 'sales';
  if (followupKeywords.some(k => normalized.includes(k))) return 'followup';
  // Default to sales when heuristics are inconclusive
  return 'sales';
}

function systemPromptFor(type) {
  if (type === 'sales') {
    return (
      'You are a Sales Email Assistant. Write a concise sales outreach email. ' +
      'Use short sentences of 7-10 words each, under 40 words total. ' +
      'Be clear, respectful, and value-focused. Include a crisp subject line.'
    );
  }
  if (type === 'followup') {
    return (
      'You are a Polite Follow-up Email Assistant. Write a brief, kind follow-up. ' +
      'Express appreciation and gently ask for an update. Keep it under 40 words. ' +
      'Include a friendly subject line.'
    );
  }
  // Safety net: default to sales style when type is unknown
  return (
    'You are a Sales Email Assistant. Write a concise sales outreach email. ' +
    'Use short sentences of 7-10 words each, under 40 words total. ' +
    'Be clear, respectful, and value-focused. Include a crisp subject line.'
  );
}

export default async function routes(fastify, options) {
  fastify.get('/ping', async () => 'pong\n');

  async function classifyAssistantType(openai, prompt) {
    const classifierModel = process.env.OPENAI_CLASSIFIER_MODEL || process.env.OPENAI_MODEL || 'gpt-4o-mini';
    const completion = await openai.chat.completions.create({
      model: classifierModel,
      messages: [
        {
          role: 'system',
          content:
            'You are a routing assistant. Classify the intent of an email draft prompt into one of: "sales", "followup". ' +
            'Return a strict JSON object only: {"type":"sales|followup"}. No extra text.'
        },
        { role: 'user', content: prompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0,
    });

    const content = completion.choices?.[0]?.message?.content || '{}';
    try {
      const parsed = JSON.parse(content);
      const t = (parsed.type || '').toLowerCase();
      if (t === 'sales' || t === 'followup') return t;
    } catch {}
    return null;
  }

  // Non-streaming generation endpoint
  fastify.post('/ai/generate', async (request, reply) => {
    const { prompt } = request.body || {};
    if (!prompt || typeof prompt !== 'string') {
      reply.code(400).send({ error: 'Missing prompt' });
      return;
    }

    let type;
    const openai = getOpenAI();
    try {
      type = await classifyAssistantType(openai, prompt);
    } catch {}
    if (!type) type = fallbackAssistantType(prompt);
    const system = systemPromptFor(type);

    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: system + ' Return JSON with keys "subject" and "body" only.' },
        { role: 'user', content: prompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.5,
    });

    const content = completion.choices?.[0]?.message?.content || '{}';
    let result;
    try {
      result = JSON.parse(content);
    } catch {
      result = { subject: 'Draft', body: content };
    }
    return { type, ...result };
  });

  // Streaming endpoint using Server-Sent Events (SSE)
  fastify.get('/ai/stream', async (request, reply) => {
    const prompt = request.query?.prompt;
    if (!prompt || typeof prompt !== 'string') {
      reply.code(400).send('Missing prompt');
      return;
    }

    let type;
    const openai = getOpenAI();
    try {
      type = await classifyAssistantType(openai, prompt);
    } catch {}
    if (!type) type = fallbackAssistantType(prompt);
    const system = systemPromptFor(type);

    reply.raw.setHeader('Content-Type', 'text/event-stream');
    reply.raw.setHeader('Cache-Control', 'no-cache');
    reply.raw.setHeader('Connection', 'keep-alive');
    reply.raw.flushHeaders();

    const send = (event, data) => {
      reply.raw.write(`event: ${event}\n`);
      reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    try {
      // Inform client which assistant is used
      send('type', { type });
      // Stream subject first, then body
      const subjectStream = await openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        stream: true,
        messages: [
          { role: 'system', content: system + ' Only output a concise subject line.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.5,
      });

      let subject = '';
      for await (const chunk of subjectStream) {
        const token = chunk.choices?.[0]?.delta?.content || '';
        if (token) {
          subject += token;
          send('subject', { token, value: subject });
        }
      }

      const bodyStream = await openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        stream: true,
        messages: [
          { role: 'system', content: system + ' Output only the email body text.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.5,
      });

      let body = '';
      for await (const chunk of bodyStream) {
        const token = chunk.choices?.[0]?.delta?.content || '';
        if (token) {
          body += token;
          send('body', { token, value: body });
        }
      }

      send('done', { type, subject, body });
      reply.raw.end();
    } catch (err) {
      send('error', { message: err.message });
      reply.raw.end();
    }
  });

  // Email CRUD
  fastify.get('/emails', async () => {
    const rows = await knex('emails').orderBy('created_at', 'desc');
    return rows;
  });

  fastify.post('/emails', async (request, reply) => {
    const { to, cc, bcc, subject, body } = request.body || {};
    if (!to || !subject) {
      reply.code(400).send({ error: 'to and subject are required' });
      return;
    }
    const [id] = await knex('emails').insert({ to, cc, bcc, subject, body });
    const created = await knex('emails').where({ id }).first();
    return created;
  });
}
