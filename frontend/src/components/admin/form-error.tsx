import { StatusAlert, StatusAlertPresence } from '@/components/ui/status';

export function FormError({ message, id }: { message: string; id?: string }) {
  return <StatusAlertPresence>{message && <StatusAlert key={message} id={id} status="error">{message}</StatusAlert>}</StatusAlertPresence>;
}

export function FormSuccess({ message }: { message: string }) {
  return <StatusAlertPresence>{message && <StatusAlert key={message} status="success">{message}</StatusAlert>}</StatusAlertPresence>;
}
