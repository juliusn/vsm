'use client';

import { DataUnavailableError } from '@/app/components/DataUnavailableError';
import { useRouter } from '@/i18n/routing';
import { dateTimeFormatOptions } from '@/lib/formatOptions';
import { createClient } from '@/lib/supabase/client';
import { Tables } from '@/lib/types/database.types';
import { LocationApiResponse } from '@/lib/types/ports-api.types';
import { Button, Group, Modal, Stack, Table } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { showNotification } from '@mantine/notifications';
import {
  IconAlertTriangle,
  IconCheck,
  IconExclamationMark,
} from '@tabler/icons-react';
import { useFormatter, useTranslations } from 'next-intl';
import { MouseEventHandler, useState } from 'react';
import { DeleteAllButton } from './DeleteAllButton';
import { UpdateAllButton } from './UpdateAllButton';

type DatasetName = 'port_data' | 'locations' | 'port_areas' | 'berths';

type DateComparisonResult = {
  datesMatch: boolean | null;
};

const datasets: DatasetName[] = [
  'locations',
  'port_areas',
  'berths',
  'port_data',
];

interface DatasetRow {
  datasetName: React.ReactNode;
  apiUpdatedTime: React.ReactNode;
  dbUpdatedTime: React.ReactNode;
  comparisonResult: React.ReactNode;
}

export function UpdateLocations() {
  const [rows, setRows] = useState<DatasetRow[] | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [apiData, setApiData] = useState<LocationApiResponse>();
  const [apiUpdateTimes, setApiUpdateTimes] = useState<string[]>([]);
  const [fetchError, setFetchError] = useState(false);
  const formatter = useFormatter();
  const [opened, { open, close }] = useDisclosure(false);
  const t = useTranslations('UpdateLocations');
  const supabase = createClient();
  const router = useRouter();

  const apiLocations =
    apiData?.ssnLocations.features.map((location) => ({
      enabled: true,
      country: location.properties.country,
      location_name: location.properties.locationName,
      locode: location.properties.locode,
    })) || [];

  const apiPortAreas =
    apiData?.portAreas.features.map(
      (portArea): Tables<'port_areas'> => ({
        enabled: true,
        port_area_code: portArea.portAreaCode,
        port_area_name: portArea.properties.portAreaName,
        locode: portArea.properties.locode,
        geometry: portArea.geometry,
      })
    ) || [];

  const apiBerths =
    apiData?.berths.berths.map(
      (berth): Tables<'berths'> => ({
        enabled: true,
        berth_code: berth.berthCode,
        berth_name: berth.berthName,
        port_area_code: berth.portAreaCode,
        locode: berth.locode,
      })
    ) || [];

  const tableRows = rows?.map(
    ({ datasetName, apiUpdatedTime, dbUpdatedTime, comparisonResult }, i) => (
      <Table.Tr key={i}>
        <Table.Td>{datasetName}</Table.Td>
        <Table.Td>{apiUpdatedTime}</Table.Td>
        <Table.Td>{dbUpdatedTime}</Table.Td>
        <Table.Td>{comparisonResult}</Table.Td>
      </Table.Tr>
    )
  );

  const requestData: MouseEventHandler<HTMLButtonElement> = async (event) => {
    event.preventDefault();

    setLoading(true);
    setFetchError(false);

    try {
      const apiResponse = await fetch(
        'https://meri.digitraffic.fi/api/port-call/v1/ports'
      );

      if (!apiResponse.ok) {
        throw new Error(`Failed to fetch locations: ${apiResponse.status}`);
      }

      const locationData: LocationApiResponse = await apiResponse.json();

      setApiData(locationData);

      const apiUpdateTimes = [
        locationData.dataUpdatedTime,
        locationData.ssnLocations.dataUpdatedTime,
        locationData.portAreas.dataUpdatedTime,
        locationData.berths.dataUpdatedTime,
      ];

      setApiUpdateTimes(apiUpdateTimes);

      const responses = await Promise.all(
        datasets.map((dataset) =>
          supabase
            .from('metadata')
            .select('*')
            .eq('dataset_name', dataset)
            .maybeSingle()
        )
      );

      const queryError = responses.find((response) => response.error)?.error;
      if (queryError) throw queryError;

      const comparisonResults = responses.map(
        (response, i): DateComparisonResult => ({
          datesMatch: response.data
            ? new Date(apiUpdateTimes[i]).getTime() ===
              new Date(response.data.data_updated_time).getTime()
            : null,
        })
      );

      setRows(
        responses.map(
          ({ data }, i): DatasetRow => ({
            datasetName: datasets[i],
            apiUpdatedTime: formatter.dateTime(
              new Date(apiUpdateTimes[i]),
              dateTimeFormatOptions
            ),
            dbUpdatedTime:
              data &&
              formatter.dateTime(
                new Date(data.data_updated_time),
                dateTimeFormatOptions
              ),
            comparisonResult: data ? (
              comparisonResults[i].datesMatch ? (
                <Group color="green">
                  <IconCheck stroke={1.5} color="green" />
                  {t('datesMatch')}
                </Group>
              ) : (
                <Group>
                  <IconAlertTriangle stroke={1.5} color="red" />
                  {t('datesMismatch')}
                </Group>
              )
            ) : (
              t('notFound')
            ),
          })
        )
      );

      open();
    } catch {
      setFetchError(true);
      open();
    } finally {
      setLoading(false);
    }
  };

  const updateAll = async () => {
    const updateQueries = [
      {
        label: t('locations'),
        query: async () => {
          const { error, status } = await supabase.from('locations').upsert(
            apiLocations.map(({ country, location_name, locode }) => ({
              country,
              location_name,
              locode,
            }))
          );
          return { error, status };
        },
      },
      {
        label: t('portAreas'),
        query: () =>
          supabase.from('port_areas').upsert(
            apiPortAreas.map(
              ({ geometry, locode, port_area_code, port_area_name }) => ({
                geometry,
                locode,
                port_area_code,
                port_area_name,
              })
            )
          ),
      },
      {
        label: t('berths'),
        query: () =>
          supabase.from('berths').upsert(
            apiBerths.map(
              ({ berth_code, berth_name, locode, port_area_code }) => ({
                berth_code,
                berth_name,
                locode,
                port_area_code,
              })
            )
          ),
      },
      {
        label: t('metadata'),
        query: () =>
          supabase.from('metadata').upsert(
            datasets.map((dataset, i) => ({
              dataset_name: dataset,
              data_updated_time: apiUpdateTimes[i],
            }))
          ),
      },
    ];

    for (const { label, query } of updateQueries) {
      const { error, status } = await query();
      if (error) {
        showNotification({
          title: t('errorLabel'),
          message: t.rich('updateErrorMessage', {
            label,
            status,
          }),
          icon: <IconExclamationMark stroke={1.5} />,
          color: 'red',
        });
        return;
      }
    }

    setRows(
      datasets.map((dataset, i) => ({
        datasetName: dataset,
        apiUpdatedTime: formatter.dateTime(
          new Date(apiUpdateTimes[i]),
          dateTimeFormatOptions
        ),
        dbUpdatedTime: formatter.dateTime(
          new Date(apiUpdateTimes[i]),
          dateTimeFormatOptions
        ),
        comparisonResult: (
          <Group color="green" wrap="nowrap">
            <IconCheck stroke={1.5} color="green" />
            {t('datesMatch')}
          </Group>
        ),
      }))
    );

    showNotification({
      title: t('successLabel'),
      message: t('updateSuccessMessage'),
      icon: <IconCheck stroke={1.5} />,
      color: 'green',
    });
    router.refresh();
  };

  const deleteAll = async () => {
    const deleteQueries = [
      {
        label: t('berths'),
        query: () => supabase.from('berths').delete().neq('berth_code', ''),
      },
      {
        label: t('portAreas'),
        query: () =>
          supabase.from('port_areas').delete().neq('port_area_code', ''),
      },
      {
        label: t('locations'),
        query: async () => {
          const { error, status } = await supabase
            .from('locations')
            .delete()
            .neq('locode', '');
          return { error, status };
        },
      },
      {
        label: t('metadata'),
        query: () =>
          supabase.from('metadata').delete().in('dataset_name', datasets),
      },
    ];

    for (const { label, query } of deleteQueries) {
      const { error, status } = await query();

      if (error?.code === '23503') {
        showNotification({
          title: t('errorLabel'),
          message: t('deleteConflictMessage'),
          icon: <IconExclamationMark stroke={1.5} />,
          color: 'red',
        });
        return;
      }

      if (error) {
        showNotification({
          title: t('errorLabel'),
          message: t.rich('deleteErrorMessage', {
            label,
            status,
          }),
          icon: <IconExclamationMark stroke={1.5} />,
          color: 'red',
        });
        return;
      }
    }

    setRows(
      datasets.map((dataset, i) => ({
        datasetName: dataset,
        apiUpdatedTime: formatter.dateTime(
          new Date(apiUpdateTimes[i]),
          dateTimeFormatOptions
        ),
        dbUpdatedTime: null,
        comparisonResult: t('notFound'),
      }))
    );

    showNotification({
      title: t('successLabel'),
      message: t('deleteSuccessMessage'),
      icon: <IconCheck stroke={1.5} />,
      color: 'green',
    });
  };

  return (
    <>
      <Group>
        <Button loading={loading} onClick={requestData}>
          {t('updateDatabase')}
        </Button>
      </Group>
      <Modal
        opened={opened}
        onClose={close}
        title={t('updateDatabase')}
        size="auto">
        {fetchError ? (
          <DataUnavailableError />
        ) : (
          <Stack>
            <Group>
              <UpdateAllButton callback={updateAll} />
              <DeleteAllButton callback={deleteAll} />
            </Group>
            <Table captionSide="top">
              <Table.Caption>{t('results')}</Table.Caption>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t('datasetName')}</Table.Th>
                  <Table.Th>{t('dateUpdatedApi')}</Table.Th>
                  <Table.Th>{t('dateUpdatedDb')}</Table.Th>
                  <Table.Th>{t('result')}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>{tableRows}</Table.Tbody>
            </Table>
          </Stack>
        )}
      </Modal>
    </>
  );
}
