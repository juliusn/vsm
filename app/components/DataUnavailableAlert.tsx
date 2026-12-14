import { Alert, Center } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';

export function DataUnavailableAlert() {
  const t = useTranslations('DataUnavailableAlert');

  return (
    <Center>
      <Alert
        variant="outline"
        color="yellow"
        title={t('title')}
        icon={<IconAlertTriangle stroke={1.5} />}>
        {t('message')}
      </Alert>
    </Center>
  );
}
