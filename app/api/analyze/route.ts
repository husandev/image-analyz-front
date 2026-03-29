import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 120;

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5000';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const image = formData.get('image');

    if (!image || !(image instanceof Blob)) {
      return NextResponse.json({ error: 'No image provided' }, { status: 400 });
    }

    const backendForm = new FormData();
    backendForm.append('image', image);

    const response = await fetch(`${BACKEND_URL}/api/analyze`, {
      method: 'POST',
      body: backendForm,
      signal: AbortSignal.timeout(110000),
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: data.error || 'Backend error' },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: 'Failed to connect to backend service' }, { status: 502 });
  }
}
