import { Navigate, useLocation, useParams } from 'react-router';

/**
 * A retired URL that still works: bookmarks, the installed app's old shortcuts,
 * emails and the OIDC server's redirects all point at paths from before the
 * rework. It replaces (no extra history entry) and keeps `?query` and `#hash`.
 * `:param` segments and a trailing `*` in `to` are filled from the matched route.
 */
export default function LegacyRedirect({ to }: { to: string }) {
  const { search, hash } = useLocation();
  const params = useParams();
  const pathname = to
    .replace(/:(\w+)/g, (_, name: string) => encodeURIComponent(params[name] ?? ''))
    .replace(/\/\*$/, params['*'] ? `/${params['*']}` : '');
  return <Navigate replace to={{ pathname, search, hash }} />;
}
