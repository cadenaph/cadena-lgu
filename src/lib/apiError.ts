import { NextResponse } from 'next/server';

/**
 * Generic API error handler — returns a safe 500 response without leaking
 * internal error messages, stack traces, or DB details to the caller.
 * The original error is always logged server-side.
 */
export function apiError(error: unknown, context = 'API'): NextResponse {
  console.error(`[${context}]`, error);
  return NextResponse.json(
    { error: 'Internal server error' },
    { status: 500 }
  );
}
