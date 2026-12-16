'use client';

/** «Correo» y «WhatsApp» de una tarjeta de `/seguimiento` (14/12): uno por día y por medio. */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Mail, MessageCircle } from '@/components/atoms/icon';
import { Button } from '@/components/atoms/button';
import { useToast } from '@/components/organisms/toaster';
import { apiErrorText } from '@/lib/http/api-error-text';

type Availability = 'ok' | 'missing' | 'off';

export function FollowUpActions({
  enrollmentId,
  name,
  email,
  whatsapp,
}: {
  enrollmentId: string;
  name: string;
  email: Availability;
  whatsapp: Availability;
}) {
  const t = useTranslations('followUp');
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<'email' | 'whatsapp' | null>(null);

  const send = async (channel: 'email' | 'whatsapp') => {
    setBusy(channel);
    try {
      const res = await fetch(`/api/follow-up/${enrollmentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        toast({ severity: 'error', title: apiErrorText(payload, t('error')), key: 'follow-up' });
        return;
      }
      toast({
        severity: 'success',
        title: t('sent', { name, channel: t(`channel.${channel}`) }),
        key: 'follow-up',
      });
      router.refresh();
    } catch {
      toast({ severity: 'error', title: t('error'), key: 'follow-up' });
    } finally {
      setBusy(null);
    }
  };

  const why = {
    email: { missing: t('noEmail'), off: t('mailOff') },
    whatsapp: { missing: t('noWhatsapp'), off: t('templateOff') },
  };
  const action = (channel: 'email' | 'whatsapp', state: Availability) => {
    const Icon = channel === 'email' ? Mail : MessageCircle;
    return (
      <div className="space-y-1">
        <Button
          type="button"
          variant="secondary"
          disabled={state !== 'ok' || (busy !== null && busy !== channel)}
          loading={busy === channel}
          aria-label={t(`${channel}Label`, { name })}
          onClick={() => void send(channel)}
        >
          <Icon aria-hidden className="size-4" />
          {t(channel)}
        </Button>
        {state !== 'ok' && (
          <p className="type-caption text-text-muted m-0">{why[channel][state]}</p>
        )}
      </div>
    );
  };

  return (
    <div className="mt-auto flex flex-wrap items-start gap-2">
      {action('email', email)}
      {action('whatsapp', whatsapp)}
    </div>
  );
}
