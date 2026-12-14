import { DataUnavailableAlert } from '@/app/components/DataUnavailableAlert';
import {
  CommonServiceProvider,
  SortableCommonService,
} from '@/app/context/CommonServiceContext';
import { normalizeSortables, normalizeTranslations } from '@/lib/normalizers';
import { commonServicesSelector } from '@/lib/querySelectors';
import { createClient } from '@/lib/supabase/server';
import { Group, Title } from '@mantine/core';
import { getTranslations } from 'next-intl/server';
import { CommonServiceTable } from './CommonServiceTable';
import { NewCommonServiceButton } from './NewCommonServiceButton';
import { CommonService } from '@/lib/types/query-types';

export default async function CommonServicesPage() {
  const t = await getTranslations('CommonServicesPage');
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('common_services')
    .select(commonServicesSelector)
    .order('sort_order');

  if (error) throw error;

  return data ? (
    <CommonServiceProvider
      initialValues={normalizeTranslations<SortableCommonService>(
        normalizeSortables<CommonService>(data)
      )}>
      <Group justify="space-between">
        <Title size="h2">{t('title')}</Title>
        <NewCommonServiceButton />
      </Group>
      <CommonServiceTable />
    </CommonServiceProvider>
  ) : (
    <DataUnavailableAlert />
  );
}
