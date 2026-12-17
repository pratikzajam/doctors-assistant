import { AppDataSource } from '../config/data-source';
import { MedicalDocument } from '../entities/medical-document.entity';
import { UserRole } from '../entities/enums';
import { verifyPatientAccess } from '../utils/ownership';
import { buildDocumentIndexableText, chunkText } from './chunking.service';
import { generateDocumentEmbeddings, generateQueryEmbedding } from './gemini.service';

export function formatPgVectorLiteral(values: number[]): string {
  for (const v of values) {
    if (!Number.isFinite(v)) {
      throw new Error('Embedding contains non-finite value');
    }
  }
  return `[${values.join(',')}]`;
}

export async function indexDocumentChunks(document: MedicalDocument): Promise<number> {
  const indexableText = buildDocumentIndexableText(document);
  if (!indexableText) {
    await AppDataSource.query(`DELETE FROM document_chunks WHERE document_id = $1`, [document.id]);
    return 0;
  }

  const chunks = chunkText(indexableText, {
    documentTitle: document.title,
    documentType: document.documentType,
    reportDate: document.reportDate,
    originalFileName: document.originalFileName,
  });

  if (chunks.length === 0) {
    await AppDataSource.query(`DELETE FROM document_chunks WHERE document_id = $1`, [document.id]);
    return 0;
  }

  const vectors = await generateDocumentEmbeddings(chunks.map((c) => c.content));

  await AppDataSource.transaction(async (manager) => {
    await manager.query(`DELETE FROM document_chunks WHERE document_id = $1`, [document.id]);

    for (let i = 0; i < chunks.length; i += 1) {
      const chunk = chunks[i];
      const vectorLiteral = formatPgVectorLiteral(vectors[i]);

      await manager.query(
        `INSERT INTO document_chunks (document_id, patient_id, chunk_index, content, metadata, embedding)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::vector)`,
        [
          document.id,
          document.patientId,
          chunk.chunkIndex,
          chunk.content,
          JSON.stringify(chunk.metadata),
          vectorLiteral,
        ],
      );
    }
  });

  return chunks.length;
}

export interface VectorSearchMatch {
  id: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  metadata: Record<string, unknown>;
  documentTitle: string;
  documentType: string;
  reportDate: string | null;
  originalFileName: string;
  similarity: number;
}

export async function searchPatientDocumentChunks(params: {
  patientId: string;
  userId: string;
  userRole: UserRole;
  query: string;
  topK?: number;
}): Promise<VectorSearchMatch[]> {
  await verifyPatientAccess(params.patientId, params.userId, params.userRole);

  const queryVector = await generateQueryEmbedding(params.query);
  const vectorLiteral = formatPgVectorLiteral(queryVector);
  const limit = Math.min(Math.max(params.topK ?? 8, 1), 20);

  const rows = await AppDataSource.query(
    `SELECT
       dc.id,
       dc.document_id AS "documentId",
       dc.chunk_index AS "chunkIndex",
       dc.content,
       dc.metadata,
       md.title AS "documentTitle",
       md.document_type AS "documentType",
       md.report_date AS "reportDate",
       md.original_file_name AS "originalFileName",
       1 - (dc.embedding <=> $1::vector) AS similarity
     FROM document_chunks dc
     INNER JOIN medical_documents md ON md.id = dc.document_id
     INNER JOIN patients p ON p.id = dc.patient_id
     WHERE dc.patient_id = $2::uuid
       AND dc.embedding IS NOT NULL
       AND ($3::text = 'ADMIN' OR p.doctor_id::text = $4::text)
     ORDER BY dc.embedding <=> $1::vector ASC
     LIMIT $5`,
    [vectorLiteral, params.patientId, params.userRole, params.userId, limit],
  );

  return rows.map((row: Record<string, unknown>) => ({
    id: String(row.id),
    documentId: String(row.documentId),
    chunkIndex: Number(row.chunkIndex),
    content: String(row.content),
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    documentTitle: String(row.documentTitle),
    documentType: String(row.documentType),
    reportDate: row.reportDate ? String(row.reportDate) : null,
    originalFileName: String(row.originalFileName),
    similarity: Number(row.similarity),
  }));
}
