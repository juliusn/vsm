'use client';

import { ProgressBarLink } from '@/app/components/ProgressBar';
import { DataUnavailableError } from '@/app/components/DataUnavailableError';
import { usePostgresErrorNotification } from '@/app/hooks/notifications';
import { usePathname } from '@/i18n/routing';
import { createClient } from '@/lib/supabase/client';
import { Tables } from '@/lib/types/database.types';
import { ActionIcon, Group, Radio, Switch, TextInput } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { showNotification } from '@mantine/notifications';
import { IconSearch, IconX } from '@tabler/icons-react';
import { DataTable } from 'mantine-datatable';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
const PAGE_SIZE = 15;

export function LocationQueryTable() {
  const t = useTranslations('LocationTable');
  const getErrorNotification = usePostgresErrorNotification();
  const supabase = createClient();
  const [page, setPage] = useState(1);
  const [locodeQuery, setLocodeQuery] = useState('');
  const [locationNameQuery, setLocationNameQuery] = useState('');
  const [countryQuery, setCountryQuery] = useState('');
  const [enabledQuery, setEnabledQuery] = useState<string>('all');
  const [dbLocodeQuery] = useDebouncedValue(locodeQuery, 200);
  const [dblocationNameQuery] = useDebouncedValue(locationNameQuery, 200);
  const [dbcountryQuery] = useDebouncedValue(countryQuery, 200);
  const [dbEnabledQuery] = useDebouncedValue(enabledQuery, 200);
  const [records, setRecords] = useState<Tables<'locations'>[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [fetchError, setFetchError] = useState(false);
  const [fetching, setFetching] = useState(true);
  const pathname = usePathname();

  useEffect(() => {
    let active = true;
    setFetchError(false);
    setFetching(true);

    const queryRecords = async () => {
      const from = (page - 1) * PAGE_SIZE;
      let query = supabase
        .from('locations')
        .select('*', { count: 'exact' })
        .order('locode')
        .ilike('locode', `%${dbLocodeQuery}%`)
        .ilike('location_name', `%${dblocationNameQuery}%`)
        .ilike('country', `%${dbcountryQuery}%`)
        .range(from, from + PAGE_SIZE - 1);

      if (dbEnabledQuery === 'enabled') {
        query = query.eq('enabled', true);
      } else if (dbEnabledQuery === 'disabled') {
        query = query.eq('enabled', false);
      }

      const { data, count, error } = await query;
      if (!active) return;

      if (error) {
        // Filtering or deleted rows can make the current page out of range.
        if (error.code === 'PGRST103' && page > 1) {
          setPage(1);
          return;
        }
        setFetchError(true);
        return;
      }

      const total = count ?? 0;
      const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      setTotalRecords(total);

      if (page > totalPages) {
        setPage(totalPages);
        return;
      }

      setRecords(data);
    };

    queryRecords()
      .catch(() => {
        if (active) setFetchError(true);
      })
      .finally(() => {
        if (active) setFetching(false);
      });

    return () => {
      active = false;
    };
  }, [
    page,
    supabase,
    dbLocodeQuery,
    dblocationNameQuery,
    dbcountryQuery,
    dbEnabledQuery,
  ]);

  if (fetchError) return <DataUnavailableError />;

  return (
    <DataTable
      withTableBorder
      borderRadius="sm"
      minHeight={records.length ? 0 : 180}
      noRecordsText={t('noResults')}
      records={records}
      fetching={fetching}
      totalRecords={totalRecords}
      recordsPerPage={PAGE_SIZE}
      idAccessor="locode"
      page={page}
      onPageChange={setPage}
      columns={[
        {
          accessor: 'locode',
          title: t('locode'),
          render: ({ locode }) => (
            <ProgressBarLink href={`${pathname}/${locode}`}>
              {locode}
            </ProgressBarLink>
          ),
          filter: (
            <TextInput
              leftSection={<IconSearch size={16} />}
              rightSection={
                <ActionIcon
                  size="sm"
                  variant="transparent"
                  c="dimmed"
                  onClick={() => setLocodeQuery('')}>
                  <IconX size={14} />
                </ActionIcon>
              }
              value={locodeQuery}
              onChange={(e) => setLocodeQuery(e.currentTarget.value)}
            />
          ),
          filtering: locodeQuery !== '',
        },
        {
          accessor: 'location_name',
          title: t('locationName'),
          filter: (
            <TextInput
              leftSection={<IconSearch size={16} />}
              rightSection={
                <ActionIcon
                  size="sm"
                  variant="transparent"
                  c="dimmed"
                  onClick={() => setLocationNameQuery('')}>
                  <IconX size={14} />
                </ActionIcon>
              }
              value={locationNameQuery}
              onChange={(e) => setLocationNameQuery(e.currentTarget.value)}
            />
          ),
          filtering: locationNameQuery !== '',
        },
        {
          accessor: 'country',
          title: t('country'),
          filter: (
            <TextInput
              leftSection={<IconSearch size={16} />}
              rightSection={
                <ActionIcon
                  size="sm"
                  variant="transparent"
                  c="dimmed"
                  onClick={() => setCountryQuery('')}>
                  <IconX size={14} />
                </ActionIcon>
              }
              value={countryQuery}
              onChange={(e) => setCountryQuery(e.currentTarget.value)}
            />
          ),
          filtering: countryQuery !== '',
        },
        {
          accessor: 'enabled',
          title: t('enabled'),
          filter: (
            <Radio.Group value={enabledQuery} onChange={setEnabledQuery}>
              <Group>
                <Radio value="all" label={t('all')} />
                <Radio value="enabled" label={t('yes')} />
                <Radio value="disabled" label={t('no')} />
              </Group>
            </Radio.Group>
          ),
          render: ({ locode, enabled }) => (
            <Switch
              checked={enabled}
              onChange={async (event) => {
                const newChecked = event.currentTarget.checked;
                const { data, error, status } = await supabase
                  .from('locations')
                  .update({ enabled: newChecked })
                  .eq('locode', locode)
                  .select()
                  .single();

                if (error) {
                  showNotification(getErrorNotification(status));
                  return;
                }
                setRecords((oldState) =>
                  oldState.map((location) =>
                    location.locode === locode
                      ? { ...location, enabled: data.enabled }
                      : location
                  )
                );
              }}
            />
          ),
          filtering: enabledQuery !== 'all',
        },
      ]}
    />
  );
}
