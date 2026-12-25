import { opensAt, RUNS } from '@/app/shipmas/schedule';

export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'private, no-store' };

export function GET(request: Request) {
  const number = new URL(request.url).searchParams.get('run');
  const run = RUNS.find(({ n }) => String(n) === number);
  if (!run) return Response.json({ error: 'Unknown prompt' }, { status: 400, headers });

  // Previously released prompts remain available from saved ornaments.
  if (Date.now() < opensAt(run)) {
    return Response.json({ error: 'Coming soon...' }, { status: 403, headers });
  }

  const prompt = run.n === 1
    ? 'Build something that makes someone feel like a kid again.'
    : process.env[`SHIPMAS_PROMPT_${run.n}`]?.trim();

  if (!prompt) return Response.json({ error: 'Prompt unavailable' }, { status: 503, headers });
  return Response.json({ prompt }, { headers });
}
