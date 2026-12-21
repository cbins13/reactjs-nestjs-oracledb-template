import type { Metadata } from 'next';
import { TicketKiosk } from './ticket-kiosk';

export const metadata: Metadata = {
  title: 'Queue Ticket | Health Services Unit',
  description: 'Get a queue ticket for the Health Services Unit.',
};

export default function HealthServicesUnitPage() {
  return <TicketKiosk />;
}
