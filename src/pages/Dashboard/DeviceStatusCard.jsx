import React from 'react';
import { Card, Text, BlockStack, InlineStack, Divider, Banner, Button } from '@shopify/polaris';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { getDeviceStatus } from '../../api/devices.js';

// Inline-styled dot: Polaris has no plain status-dot component (Badge would add a pill + label).
const DOT_COLOR = {
  online: 'var(--p-color-bg-fill-success)',
  offline: 'var(--p-color-bg-fill-critical)',
  unknown: 'var(--p-color-bg-fill-disabled)',
};
const STATUS_LABEL = { online: 'Online', offline: 'Offline', unknown: 'Unknown' };

function StatusDot({ status }) {
  return (
    <span
      role="img"
      aria-label={STATUS_LABEL[status]}
      title={STATUS_LABEL[status]}
      style={{
        display: 'inline-block',
        width: 10,
        height: 10,
        borderRadius: '50%',
        flexShrink: 0,
        background: DOT_COLOR[status] || DOT_COLOR.unknown,
      }}
    />
  );
}

function timeAgo(iso) {
  if (!iso) return 'Never pinged';
  const sec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (sec < 60) return 'Last ping just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `Last ping ${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 48) return `Last ping ${hr}h ${min % 60}m ago`;
  return `Last ping ${Math.floor(hr / 24)} days ago`;
}

// Counter devices with "Alert if offline > 2h" ticked, live from server.py via GET /devices/status.
export default function DeviceStatusCard() {
  const navigate = useNavigate();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['devices', 'status'],
    queryFn: getDeviceStatus,
    refetchInterval: 60_000,
  });
  const devices = data?.devices || [];
  const offlineCount = devices.filter((d) => d.status === 'offline').length;

  return (
    <Card>
      <BlockStack gap="400">
        <InlineStack align="space-between" blockAlign="center">
          <Text variant="headingMd" as="h2">
            Foot Counters
          </Text>
          {devices.length > 0 && data?.reachable && (
            <Text variant="bodySm" tone={offlineCount ? 'critical' : 'subdued'}>
              {offlineCount ? `${offlineCount} offline` : 'All online'}
            </Text>
          )}
        </InlineStack>
        <Divider />
        {isLoading ? (
          <Text tone="subdued">Loading…</Text>
        ) : isError ? (
          <Banner tone="critical">Couldn't load device status.</Banner>
        ) : devices.length === 0 ? (
          <InlineStack align="space-between" blockAlign="center">
            <Text tone="subdued">No devices have "Alert if offline &gt; 2h" ticked.</Text>
            <Button variant="plain" onClick={() => navigate('/devices')}>
              Manage devices
            </Button>
          </InlineStack>
        ) : (
          <BlockStack gap="300">
            {!data.reachable && (
              <Banner tone="warning">
                Can't reach the counter server, so device status is unknown. It may be down.
              </Banner>
            )}
            {devices.map((d) => (
              <InlineStack key={d.deviceId} align="space-between" blockAlign="center" wrap={false}>
                <InlineStack gap="200" blockAlign="center" wrap={false}>
                  <StatusDot status={d.status} />
                  <Text variant="bodyMd" fontWeight="semibold">
                    {d.shopName}
                  </Text>
                </InlineStack>
                <Text variant="bodySm" tone={d.status === 'offline' ? 'critical' : 'subdued'}>
                  {d.status === 'unknown' ? '—' : timeAgo(d.lastSeenAt)}
                </Text>
              </InlineStack>
            ))}
          </BlockStack>
        )}
      </BlockStack>
    </Card>
  );
}
