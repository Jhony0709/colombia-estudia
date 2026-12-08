'use client';

/**
 * La imagen de la tarjeta del curso (26/9), dentro de `EditModuleDialog`.
 *
 * La subida es `useImageUpload` (27/9), la misma que usa el editor de temas: validar,
 * reescalar, pedir sitio, subir directo a Storage y `confirm`. Aquí solo se guarda el
 * `mediaAssetId` que sale de eso; el componente se actualiza al guardar el diálogo, no al
 * elegir el archivo.
 *
 * Decorativa: la tarjeta lleva el nombre del curso al lado, así que no se pide texto
 * alternativo y el `<img>` va con `alt=""` (WCAG 1.1.1, contenido decorativo).
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { FileDrop } from '@fluxus-ui/ui/react';
import { Button } from '@/components/atoms/button';
import { IMAGE_ACCEPT, IMAGE_MAX_MB, useImageUpload } from '@/lib/media/use-image-upload';

export interface CoverValue {
  mediaAssetId: string | null;
  /** Lo que se enseña: la URL firmada del servidor o la vista previa local del archivo nuevo. */
  previewUrl: string | null;
}

export function CoverImageField({
  value,
  onChange,
  disabled = false,
}: {
  value: CoverValue;
  onChange: (next: CoverValue) => void;
  disabled?: boolean;
}) {
  const t = useTranslations('admin.curriculum.cover');
  const { upload, busy } = useImageUpload();
  // Vacío tras cada subida: la imagen se ve arriba y se puede elegir el mismo archivo otra vez.
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [localUrl, setLocalUrl] = useState<string | null>(null);

  // La vista previa local es un `blob:` que hay que soltar cuando deja de usarse.
  useEffect(() => () => void (localUrl && URL.revokeObjectURL(localUrl)), [localUrl]);

  const pick = async (file: File) => {
    setError(null);
    const outcome = await upload(file);
    setFiles([]);
    if (!outcome.ok) {
      setError(
        outcome.error === 'type'
          ? t('errors.type')
          : outcome.error === 'size'
            ? t('errors.size', { mb: IMAGE_MAX_MB })
            : (outcome.message ?? t('errors.upload'))
      );
      return;
    }
    setLocalUrl(outcome.result.previewUrl);
    onChange({ mediaAssetId: outcome.result.mediaAssetId, previewUrl: outcome.result.previewUrl });
  };

  return (
    <div className="space-y-2">
      {value.previewUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- URL firmada de Storage o blob local.
        <img
          src={value.previewUrl}
          alt=""
          className="bg-surface-muted rounded-card aspect-[16/9] w-full max-w-sm object-cover"
        />
      )}
      <FileDrop
        files={files}
        name="cover"
        label={t('label')}
        hint={busy ? t('uploading') : t('hint', { mb: IMAGE_MAX_MB })}
        refusedLabel={t('refused')}
        accept={IMAGE_ACCEPT}
        disabled={disabled || busy}
        onFiles={(picked) => {
          setFiles(picked);
          if (picked[0]) void pick(picked[0]);
        }}
      />
      {value.mediaAssetId && (
        <Button
          type="button"
          variant="quiet"
          disabled={disabled || busy}
          onClick={() => onChange({ mediaAssetId: null, previewUrl: null })}
        >
          {t('remove')}
        </Button>
      )}
      {error && (
        <p role="alert" className="type-caption text-status-error-base m-0">
          {error}
        </p>
      )}
    </div>
  );
}
