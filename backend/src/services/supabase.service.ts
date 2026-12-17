import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

let cachedClient: SupabaseClient | null = null;
let bucketChecked = false;

function getSupabaseSecretKey(): string | undefined {
  return env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
}

function getSupabaseClient(): SupabaseClient {
  const secretKey = getSupabaseSecretKey();
  if (!env.SUPABASE_URL || !secretKey) {
    throw new AppError(
      'Supabase Storage is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY in backend/.env.',
      503,
      'STORAGE_NOT_CONFIGURED',
    );
  }

  if (!cachedClient) {
    cachedClient = createClient(env.SUPABASE_URL, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  return cachedClient;
}

async function ensurePrivateBucket(client: SupabaseClient) {
  if (bucketChecked) return;
  const { data: buckets, error } = await client.storage.listBuckets();
  if (error) {
    throw new AppError(`Failed to inspect Supabase Storage buckets: ${error.message}`, 502, 'STORAGE_ERROR');
  }

  const exists = buckets?.some((b) => b.name === env.SUPABASE_STORAGE_BUCKET);
  if (!exists) {
    const { error: createError } = await client.storage.createBucket(env.SUPABASE_STORAGE_BUCKET, {
      public: false,
      fileSizeLimit: 15 * 1024 * 1024,
    });
    if (createError && !createError.message.toLowerCase().includes('already exists')) {
      throw new AppError(
        `Failed to create storage bucket "${env.SUPABASE_STORAGE_BUCKET}": ${createError.message}`,
        502,
        'STORAGE_ERROR',
      );
    }
  }
  bucketChecked = true;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
}

export async function uploadDocumentToStorage(params: {
  patientId: string;
  originalFileName: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<string> {
  const client = getSupabaseClient();
  await ensurePrivateBucket(client);

  const safeName = sanitizeFileName(params.originalFileName);
  const storagePath = `patients/${params.patientId}/${Date.now()}-${safeName}`;

  const { error } = await client.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .upload(storagePath, params.buffer, {
      contentType: params.mimeType,
      upsert: false,
    });

  if (error) {
    throw new AppError(`Supabase upload failed: ${error.message}`, 502, 'STORAGE_UPLOAD_FAILED');
  }

  return storagePath;
}

export async function createSignedDocumentUrl(
  storagePath: string,
  expiresInSeconds = 900,
): Promise<string> {
  const client = getSupabaseClient();

  const { data, error } = await client.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new AppError(
      `Failed to generate signed URL: ${error?.message ?? 'Unknown error'}`,
      502,
      'STORAGE_SIGNED_URL_FAILED',
    );
  }

  return data.signedUrl;
}

export async function downloadDocumentFromStorage(storagePath: string): Promise<Buffer> {
  const client = getSupabaseClient();

  const { data, error } = await client.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .download(storagePath);

  if (error || !data) {
    throw new AppError(
      `Failed to download document from storage: ${error?.message ?? 'Unknown error'}`,
      502,
      'STORAGE_DOWNLOAD_FAILED',
    );
  }

  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function deleteDocumentsFromStorage(storagePaths: string[]): Promise<void> {
  const validPaths = storagePaths.filter((p) => Boolean(p && p.trim()));
  if (validPaths.length === 0 || !env.SUPABASE_URL || !getSupabaseSecretKey()) return;

  const client = getSupabaseClient();
  const { error } = await client.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .remove(validPaths);

  if (error) {
    console.warn(`Warning: failed to remove storage objects: ${error.message}`);
  }
}

export async function deleteDocumentFromStorage(storagePath: string): Promise<void> {
  await deleteDocumentsFromStorage([storagePath]);
}
