import ApiTokenSettings from './ApiTokenSettings';

/** API tokens for scripts and integrations. Credentials for the public API, so OIDC-only accounts need them as much as password ones. */
export default function ApiTokensPage() {
  return <ApiTokenSettings />;
}
