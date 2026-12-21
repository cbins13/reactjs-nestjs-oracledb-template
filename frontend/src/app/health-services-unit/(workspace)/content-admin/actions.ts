'use server';

import { api } from '@/lib/api';
import type { Command, Content } from './content-types';

export async function refreshContent() {
  return api<Content>('/clinicQueue/content/manage');
}

export async function changeContent(command: Command) {
  return api('/clinicQueue/content/manage', { method: 'POST', body: command });
}
