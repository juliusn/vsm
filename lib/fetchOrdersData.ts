import { LocationState } from '@/app/context/LocationContext';
import {
  berthingsSelector,
  berthServicesSelector,
  commonServicesSelector,
  counterpartiesSelector,
  orderPermissionsSelector,
  ordersSelector,
} from './querySelectors';
import { createClient } from './supabase/server';
import {
  AssignmentProfile,
  Berthing,
  BerthService,
  CommonService,
  Counterparty,
  Order,
  OrderPermission,
} from './types/query-types';
import { Vessel } from './types/vessel';

type Result = {
  locationState: LocationState;
  vessels: Vessel[];
  berthings: Berthing[];
  berthServices: BerthService[];
  commonServices: CommonService[];
  orders: Order[];
  orderPermissions: OrderPermission[];
  counterparties: Counterparty[];
  profiles: AssignmentProfile[];
};

export const fetchOrdersData = async (): Promise<Result | undefined> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) return;

  const [
    vesselsResponse,
    locationsResponse,
    portAreasResponse,
    berthsResponse,
    berthingsResponse,
    portEventsResponse,
    berthServicesResponse,
    commonServicesResponse,
    ordersResponse,
    orderPermissionsResponse,
    counterpartiesResponse,
    profilesResponse,
  ] = await Promise.all([
    fetch('https://meri.digitraffic.fi/api/ais/v1/vessels'),
    supabase
      .from('locations')
      .select()
      .eq('enabled', true)
      .order('location_name'),
    supabase
      .from('port_areas')
      .select()
      .eq('enabled', true)
      .order('port_area_name'),
    supabase.from('berths').select().eq('enabled', true).order('berth_name'),
    supabase
      .from('berthings')
      .select(berthingsSelector)
      .order('port_event(estimated_date)', {
        referencedTable: 'shiftings',
      })
      .order('port_event(estimated_time)', {
        referencedTable: 'shiftings',
        nullsFirst: true,
      }),
    supabase.from('port_events').select(),
    supabase.from('berth_services').select(berthServicesSelector),
    supabase
      .from('common_services')
      .select(commonServicesSelector)
      .order('sort_order'),
    supabase
      .from('orders')
      .select(ordersSelector)
      .order('port_event(estimated_date)', {
        referencedTable: 'berthing.shiftings',
      })
      .order('port_event(estimated_time)', {
        referencedTable: 'berthing.shiftings',
        nullsFirst: true,
      }),
    supabase
      .from('order_permissions')
      .select(orderPermissionsSelector)
      .eq('user_id', data.user.id),
    supabase.from('counterparties').select(counterpartiesSelector),
    supabase
      .from('profiles')
      .select('id, first_name, last_name')
      .eq('approval_status', 'approved')
      .order('first_name')
      .order('last_name'),
  ]);

  if (!vesselsResponse.ok) {
    throw new Error(`Failed to fetch vessels: ${vesselsResponse.status}`);
  }

  const queryError =
    locationsResponse.error ||
    portAreasResponse.error ||
    berthsResponse.error ||
    berthingsResponse.error ||
    portEventsResponse.error ||
    berthServicesResponse.error ||
    commonServicesResponse.error ||
    ordersResponse.error ||
    orderPermissionsResponse.error ||
    counterpartiesResponse.error ||
    profilesResponse.error;

  if (queryError) throw queryError;

  const success =
    locationsResponse.data &&
    portAreasResponse.data &&
    berthsResponse.data &&
    berthingsResponse.data &&
    portEventsResponse.data &&
    berthServicesResponse.data &&
    commonServicesResponse.data &&
    ordersResponse.data &&
    orderPermissionsResponse.data &&
    counterpartiesResponse.data &&
    profilesResponse.data;

  if (success) {
    const vesselsData = (await vesselsResponse.json()) as Vessel[];

    const vessels = vesselsData
      .filter((vessel) => vessel.imo !== 0)
      .filter(
        (vessel, index, array) =>
          array.findIndex((v) => v.imo === vessel.imo) === index
      );

    const locations = locationsResponse.data;

    const locodes = locations.map((location) => location.locode);

    const filteredPortAreas = portAreasResponse.data.filter((portArea) =>
      locodes.includes(portArea.locode)
    );

    const filteredPortAreaCodes = filteredPortAreas.map(
      (portArea) => portArea.port_area_code
    );

    const filteredBerths = berthsResponse.data.filter(
      (berth) =>
        locodes.includes(berth.locode) &&
        filteredPortAreaCodes.includes(berth.port_area_code)
    );

    vessels.sort((a, b) => a.timestamp - b.timestamp);

    locations.sort((a, b) => a.location_name.localeCompare(b.location_name));

    filteredPortAreas.sort((a, b) => {
      const locIndexA = locations.findIndex((loc) => loc.locode === a.locode);
      const locIndexB = locations.findIndex((loc) => loc.locode === b.locode);
      if (locIndexA !== locIndexB) {
        return locIndexA - locIndexB;
      }
      return a.port_area_name.localeCompare(b.port_area_name);
    });

    filteredBerths.sort((a, b) => {
      const locIndexA = locations.findIndex((loc) => loc.locode === a.locode);
      const locIndexB = locations.findIndex((loc) => loc.locode === b.locode);
      if (locIndexA !== locIndexB) {
        return locIndexA - locIndexB;
      }
      const portAreaIndexA = filteredPortAreas.findIndex(
        (pa) => pa.port_area_code === a.port_area_code
      );
      const portAreaIndexB = filteredPortAreas.findIndex(
        (pa) => pa.port_area_code === b.port_area_code
      );
      if (portAreaIndexA !== portAreaIndexB) {
        return portAreaIndexA - portAreaIndexB;
      }
      return a.berth_name.localeCompare(b.berth_name);
    });

    return {
      locationState: {
        locations,
        portAreas: filteredPortAreas,
        berths: filteredBerths,
      },
      vessels,
      berthings: berthingsResponse.data,
      berthServices: berthServicesResponse.data,
      commonServices: commonServicesResponse.data,
      orders: ordersResponse.data,
      orderPermissions: orderPermissionsResponse.data,
      counterparties: counterpartiesResponse.data,
      profiles: profilesResponse.data,
    };
  }
};
