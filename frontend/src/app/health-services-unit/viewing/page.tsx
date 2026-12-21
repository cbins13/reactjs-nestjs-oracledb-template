import type { Metadata } from 'next';
import { QueueBoard } from './queue-board';

export const metadata: Metadata = {
  title: 'Live Queue | Health Services Unit',
};

export default function HsuViewingPage() {
  return <QueueBoard />;
}
