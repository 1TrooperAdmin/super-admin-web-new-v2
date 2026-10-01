import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * SSO provider catalogue.
 * The UI renders the provider checkboxes and each provider's fields from this list.
 * `key` is used both as the form control name AND as the key sent to the API,
 * so to add/rename a field or add a provider, change only this file.
 */

export type SsoFieldType = 'text' | 'url' | 'callback' | 'textarea' | 'password';

export interface SsoFieldDef {
  key: string;
  label: string;
  type: SsoFieldType;
  required?: boolean;
  placeholder?: string;
  helpText?: string;
  defaultValue?: string;
  disabled?: boolean;
}

export interface SsoProviderDef {
  code: string;
  name: string;
  helpText?: string;
  fields: SsoFieldDef[];
}

export const SSO_PROVIDERS: SsoProviderDef[] = [
  {
    code: 'AZURE_SAML',
    name: 'Azure SAML',
    fields: [
      { key: 'callbackPath', label: 'Callback Path', type: 'callback', required: true, placeholder: '/auth/saml/azure/callback' },
      { key: 'entryPoint', label: 'Entry Point', type: 'url', required: true, placeholder: 'https://login.microsoftonline.com/<tenant-id>/saml2' },
      { key: 'issuer', label: 'Issuer', type: 'text', required: true },
      { key: 'certificate', label: 'Certificate (Base64 / PEM)', type: 'textarea', required: true, placeholder: '-----BEGIN CERTIFICATE-----' },
    ],
  },
  {
    code: 'ONELOGIN',
    name: 'OneLogin',
    fields: [
      { key: 'entry_point', label: 'Entry Point', type: 'url', required: true, placeholder: 'https://<subdomain>.onelogin.com/trust/saml2/http-post/sso/<app-id>' },
      { key: 'issuer', label: 'Issuer', type: 'text', required: true },
      { key: 'certificate', label: 'Certificate (Base64 / PEM)', type: 'textarea', required: true, placeholder: '-----BEGIN CERTIFICATE-----' },
    ],
  },
  {
    code: 'ENTRA_ID',
    name: 'Microsoft Entra ID',
    fields: [
      { key: 'tenantId', label: 'Tenant ID', type: 'text', required: true, placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx' },
      { key: 'clientId', label: 'Client ID', type: 'text', required: true, placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx' },
      { key: 'scope', label: 'Scope', type: 'text', required: true, defaultValue: 'openid profile email', disabled: true },
      { key: 'clientSecret', label: 'Client Secret', type: 'password', required: true },
    ],
  },
  {
    code: 'OKTA',
    name: 'Okta',
    fields: [
      { key: 'callbackPath', label: 'Callback Path', type: 'callback', required: true, placeholder: '/auth/saml/okta/callback' },
      { key: 'entryPoint', label: 'Entry Point', type: 'url', required: true, placeholder: 'https://<org>.okta.com/app/<app-name>/<app-id>/sso/saml' },
      { key: 'issuer', label: 'Issuer', type: 'text', required: true },
      { key: 'certificate', label: 'Certificate (Base64 / PEM)', type: 'textarea', required: true, placeholder: '-----BEGIN CERTIFICATE-----' },
    ],
  },
];

export const ssoProviderByCode = (code: string): SsoProviderDef | undefined =>
  SSO_PROVIDERS.find((p) => p.code === code);

/* ---------- validators ---------- */

/** Full https URL. */
export const URL_PATTERN = /^https?:\/\/.+/i;

/** Callback path: either a path starting with "/" or a full URL. */
export const CALLBACK_PATTERN = /^(\/\S*|https?:\/\/\S+)$/i;

/**
 * Cleans a pasted certificate so values copied from JSON, .env files or logs work:
 * - removes wrapping quotes:            "-----BEGIN ...-----"
 * - turns literal "\\n" / "\\r\\n" into real line breaks
 * - trims surrounding whitespace
 */
export function cleanCertificate(value: string | null | undefined): string {
  let v = String(value ?? '').trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    v = v.slice(1, -1);
  }
  return v.replace(/\\r\\n|\\n|\\r/g, '\n').trim();
}

/** Base64 body only: no PEM header/footer, no whitespace. */
export function certificateBody(value: string | null | undefined): string {
  return cleanCertificate(value)
    .replace(/-----BEGIN CERTIFICATE-----/g, '')
    .replace(/-----END CERTIFICATE-----/g, '')
    .replace(/\s+/g, '');
}

export const certificateValidator: ValidatorFn = (c: AbstractControl): ValidationErrors | null => {
  if (!c.value) return null; // 'required' handles empty
  const body = certificateBody(c.value);
  return /^[A-Za-z0-9+/]+={0,2}$/.test(body) && body.length > 100 ? null : { certificate: true };
};