import { DataUnavailableAlert } from '@/app/components/DataUnavailableAlert';
import { redirect } from '@/i18n/routing';
import { createClient } from '@/lib/supabase/server';
import { Center, Stack, Title } from '@mantine/core';
import { getLocale, getTranslations } from 'next-intl/server';
import { ProfileContent } from './ProfileContent';

export default async function ProfilePage() {
  const locale = await getLocale();
  const t = await getTranslations('ProfilePage');
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    redirect({ href: '/login', locale });
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select()
    .eq('id', data.user.id)
    .maybeSingle();

  if (profileError) throw profileError;

  return (
    <Center>
      <Stack>
        <Title size="h4">{t('title')}</Title>
        {profile ? (
          <ProfileContent profile={profile} />
        ) : (
          <DataUnavailableAlert />
        )}
      </Stack>
    </Center>
  );
}
