import { redirect } from 'next/navigation';
import { HOME_ROUTE } from '../features/auth';

/**
 * Redirect stub ONLY — every real screen is a named route folder.
 * The home sends unauthenticated visitors on to `/login`.
 */
export default function RootPage() {
  redirect(HOME_ROUTE);
}
