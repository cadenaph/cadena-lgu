import { NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const hash = formData.get('hash') as string | null;

    if (!file || !hash) {
      return NextResponse.json({ error: 'Missing file or hash' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploadDir = join(process.cwd(), 'public', 'uploads');

    try {
      await mkdir(uploadDir, { recursive: true });
    } catch (e) {
      // Ignore if directory already exists
    }

    const filePath = join(uploadDir, `${hash}.pdf`);
    await writeFile(filePath, buffer);

    return NextResponse.json({ success: true, url: `/uploads/${hash}.pdf` });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
