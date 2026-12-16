import { handleGenerateAdCopyRequest } from '../../server/adCopyGenerator.ts';

interface ServerlessReq {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: ServerlessReq, res: ServerlessRes) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      error: 'Method not allowed. Use POST.',
      detail: `HTTP 405 — Received ${req.method ?? 'UNKNOWN'}`,
      code: 'METHOD_NOT_ALLOWED',
    });
    return;
  }

  const forwarded = req.headers?.['x-forwarded-for'];
  const clientIp = Array.isArray(forwarded)
    ? forwarded[0] || 'unknown'
    : typeof forwarded === 'string'
    ? forwarded.split(',')[0]?.trim() || 'unknown'
    : req.socket?.remoteAddress || 'unknown';

  const result = await handleGenerateAdCopyRequest(req.body, clientIp);
  res.status(result.status).json(result.body);
}
