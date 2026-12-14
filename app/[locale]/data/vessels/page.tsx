import { DataUnavailableAlert } from '@/app/components/DataUnavailableAlert';
import { Vessel } from '@/lib/types/vessel';
import { Title } from '@mantine/core';
import { getTranslations } from 'next-intl/server';
import VesselsList from './VesselsList';

export default async function VesselsPage() {
  const t = await getTranslations('VesselsPage');
  const response = await fetch(
    'https://meri.digitraffic.fi/api/ais/v1/vessels'
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch vessels: ${response.status}`);
  }
  const data: Vessel[] = await response.json();

  if (!data.length) return <DataUnavailableAlert />;

  return (
    <>
      <Title size="h4" mt="md">
        {t('vessels')}
      </Title>
      <VesselsList vessels={data} />
    </>
  );
}
