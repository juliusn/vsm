'use client';

import { DataUnavailableError } from '@/app/components/DataUnavailableError';

export default function ErrorBoundary() {
  return <DataUnavailableError />;
}
