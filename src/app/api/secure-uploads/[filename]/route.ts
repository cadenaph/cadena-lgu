import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  // Read session from cookie
  const cookieHeader = req.headers.get('cookie') || '';
  const sessionMatch = cookieHeader.match(/egovchain_session=([^;]+)/);
  let sessionUser: { id: string; role: string } | null = null;
  if (sessionMatch?.[1]) {
    try {
      sessionUser = JSON.parse(Buffer.from(sessionMatch[1], 'base64').toString('utf8'));
    } catch { sessionUser = null; }
  }

  if (!sessionUser) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  const { filename } = await params;

  // Sanitize filename — prevent path traversal
  if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return new NextResponse('Bad Request', { status: 400 });
  }

  // Check the file is referenced in the DB (prevents enumeration of random files)
  const record = (await db.query(
    `SELECT id FROM funds_releases WHERE document_url = $1 LIMIT 1`,
    [`/secure-uploads/${filename}`]
  )).rows[0];

  if (!record) {
    return new NextResponse('Not Found', { status: 404 });
  }

  // Serve the file
  const { readFile } = await import('fs/promises');
  const { join } = await import('path');
  const filePath = join(process.cwd(), 'private-uploads', filename);

  try {
    const data = await readFile(filePath);
    const ext = filename.split('.').pop()?.toLowerCase() || 'bin';
    const contentTypes: Record<string, string> = {
      pdf: 'application/pdf',
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
    };
    return new NextResponse(data, {
      status: 200,
      headers: {
        'Content-Type': contentTypes[ext] || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch {
    return new NextResponse('Not Found', { status: 404 });
  }
}
