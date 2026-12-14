import { DataUnavailableAlert } from '@/app/components/DataUnavailableAlert';
import { orderPermissionsSelector } from '@/lib/querySelectors';
import { createClient } from '@/lib/supabase/server';
import { OrderPermissionsTable } from './OrderPermissionsTable';
import { Stack, Title } from '@mantine/core';
import { getTranslations } from 'next-intl/server';

export default async function PermissionsPage() {
  const t = await getTranslations('PermissionsPage');
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('order_permissions')
    .select(orderPermissionsSelector);

  if (error) throw error;

  return (
    <Stack>
      <Title size="h3">{t('orderHandling')}</Title>
      {data ? (
        <OrderPermissionsTable orderPermissions={data} />
      ) : (
        <DataUnavailableAlert />
      )}
    </Stack>
  );
}
