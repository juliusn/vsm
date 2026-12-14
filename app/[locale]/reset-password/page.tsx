import { ResetPasswordForm } from '@/app/[locale]/reset-password/ResetPasswordForm';
import { Alert, Container, Stack, Title } from '@mantine/core';
import { IconExclamationCircle } from '@tabler/icons-react';
import { getTranslations } from 'next-intl/server';

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const t = await getTranslations('ResetPassword');
  const { error } = await searchParams;
  return (
    <Container size="20rem">
      <Stack>
        <Title size="h4">{t('title')}</Title>
        {error === 'invalid-link' && (
          <Alert
            variant="outline"
            icon={<IconExclamationCircle />}
            title={t('invalidLinkTitle')}
            color="red">
            {t('invalidLinkMessage')}
          </Alert>
        )}
        <ResetPasswordForm />
      </Stack>
    </Container>
  );
}
