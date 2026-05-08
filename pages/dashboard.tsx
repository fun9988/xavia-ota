import {
  Card,
  CardHeader,
  Heading,
  CardBody,
  SimpleGrid,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Text,
  Tag,
  Box,
} from '@chakra-ui/react';
import Layout from '../components/Layout';
import ProtectedRoute from '../components/ProtectedRoute';
import { TrackingMetrics } from '../apiUtils/database/DatabaseInterface';
import { useEffect, useState } from 'react';
import LoadingSpinner from '../components/LoadingSpinner';
import { AllTrackingResponse } from './api/tracking/all';

interface Release {
  path: string;
  runtimeVersion: string;
  timestamp: string;
  rolloutPercentage?: number;
  isActiveForRuntime: boolean;
}

export default function Dashboard() {
  const [totalDownloaded, setTotalDownloaded] = useState(0);
  const [iosDownloads, setIosDownloads] = useState(0);
  const [androidDownloads, setAndroidDownloads] = useState(0);
  const [totalReleases, setTotalReleases] = useState(0);
  const [activeReleases, setActiveReleases] = useState<Release[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const fetchData = async () => {
    try {
      const [trackingResponse, releasesResponse] = await Promise.all([
        fetch('/api/tracking/all'),
        fetch('/api/releases'),
      ]);
      const data = (await trackingResponse.json()) as AllTrackingResponse;
      const releasesData = (await releasesResponse.json()) as { releases: Release[] };

      setTotalDownloaded(data.trackings.reduce((acc, curr) => acc + curr.count, 0));

      const iosData = data.trackings.filter((metric: TrackingMetrics) => metric.platform === 'ios');
      const androidData = data.trackings.filter(
        (metric: TrackingMetrics) => metric.platform === 'android'
      );

      setIosDownloads(iosData.reduce((acc, curr) => acc + curr.count, 0));
      setAndroidDownloads(androidData.reduce((acc, curr) => acc + curr.count, 0));
      setTotalReleases(data.totalReleases);
      setActiveReleases(releasesData.releases.filter((release) => release.isActiveForRuntime));
    } catch (error) {
      console.error('Failed to fetch tracking data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (isLoading) {
    return <LoadingSpinner />;
  }

  return (
    <ProtectedRoute>
      <Layout alignItems="center">
        <SimpleGrid columns={2} spacing={4} mt={4}>
          <Card bg="primary.500" textColor="white" variant="outline">
            <CardHeader textAlign="center">
              <Heading size="md">Total Releases</Heading>
            </CardHeader>
            <CardBody textAlign="center">
              <Heading size="lg">{totalReleases}</Heading>
            </CardBody>
          </Card>

          <Card bg="primary.500" textColor="white" variant="outline">
            <CardHeader textAlign="center">
              <Heading size="md">Total Downloads</Heading>
            </CardHeader>
            <CardBody textAlign="center">
              <Heading size="lg">{totalDownloaded}</Heading>
            </CardBody>
          </Card>

          <Card bg="primary.500" textColor="white" variant="outline">
            <CardHeader textAlign="center">
              <Heading size="md">IOS Downloads</Heading>
            </CardHeader>
            <CardBody textAlign="center">
              <Heading size="lg">{iosDownloads}</Heading>
            </CardBody>
          </Card>

          <Card bg="primary.500" textColor="white" variant="outline">
            <CardHeader textAlign="center">
              <Heading size="md">Android Downloads</Heading>
            </CardHeader>
            <CardBody textAlign="center">
              <Heading size="lg">{androidDownloads}</Heading>
            </CardBody>
          </Card>
        </SimpleGrid>
        <Box mt={8} w="100%" maxW="5xl">
          <Heading size="md" mb={4}>
            Active Releases by Runtime
          </Heading>
          <Table variant="simple">
            <Thead>
              <Tr>
                <Th>Runtime Version</Th>
                <Th>Release</Th>
                <Th>Rollout</Th>
              </Tr>
            </Thead>
            <Tbody>
              {activeReleases.map((release) => (
                <Tr key={release.path}>
                  <Td>{release.runtimeVersion}</Td>
                  <Td>
                    <Text isTruncated maxW="32rem">
                      {release.path}
                    </Text>
                  </Td>
                  <Td>
                    <Tag colorScheme="green">
                      {formatRolloutPercentage(release.rolloutPercentage)}
                    </Tag>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Box>
      </Layout>
    </ProtectedRoute>
  );
}

function formatRolloutPercentage(rolloutPercentage: number | undefined): string {
  if (rolloutPercentage === undefined) {
    return '100%';
  }

  return `${rolloutPercentage}%`;
}
