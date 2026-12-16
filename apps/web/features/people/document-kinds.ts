/** Los tipos de «Mis documentos» (14/12), como el enum `PersonDocumentKind`. Sin tipo médico (regla 3). */
export const DOCUMENT_KINDS = ['ID_DOCUMENT', 'GRADE_CERTIFICATE', 'DIPLOMA', 'OTHER'] as const;

export type DocumentKind = (typeof DOCUMENT_KINDS)[number];
