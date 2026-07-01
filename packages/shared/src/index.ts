// Shared contracts between the BFF (apps/web) and the api / uam tiers.

// ── Upload allowlist + size cap ─────────────────────────────────────────────
// Single source of truth for the file-type allowlist and 50 MB cap, shared by
// the upload UI (apps/web) and the server-side presign guard (apps/api), so the
// two can never drift out of sync.
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

// extension → the content-types we accept for it.
export const EXT_MIME: Record<string, string[]> = {
  pdf:  ['application/pdf'],
  doc:  ['application/msword'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  xls:  ['application/vnd.ms-excel'],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  csv:  ['text/csv', 'text/plain', 'application/csv', 'application/vnd.ms-excel'],
  ppt:  ['application/vnd.ms-powerpoint'],
  pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  png:  ['image/png'],
  jpg:  ['image/jpeg'],
  jpeg: ['image/jpeg'],
};

// Value for an <input accept="…"> attribute, derived from EXT_MIME's keys.
export const ACCEPTED_UPLOAD_EXTENSIONS = '.' + Object.keys(EXT_MIME).join(',.');

// Lower-cased file extension, or '' when there's no dot.
export function extensionOf(fileName: string): string {
  return fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '';
}

// True only if the extension is allowed AND the declared content-type matches it.
export function isAllowedUpload(fileName: string, contentType: string): boolean {
  const allowed = EXT_MIME[extensionOf(fileName)];
  return !!allowed && allowed.includes(contentType);
}


// Identity context carried from the validated JWT into the app tier.
export interface AuthContext {
  tenantId: string | null; // null = system admin
  userId: string;
  isSystem: boolean;
}

// GET /whoami — apps/api returns the caller's tenant + user row (RLS-scoped).
export interface WhoAmIUser {
  id: string;
  email: string;
  is_system: boolean;
}

export interface WhoAmI {
  tenant_id: string;
  user: WhoAmIUser | null;
}

// Portfolio / Investment companies
export interface Company {
  id: string;           // bigserial cast to text
  name: string;         // brand_name
  stage: string | null;
  sector: string | null;
  geography: string | null;
  website: string | null; // domain
  description: string;
  founded_year: number | null; // founded (smallint year)
}

export interface Stage {
  id: number;
  name: string;
}

export interface PaginatedResponse<T> {
  results: T[];
  count: number;
  next: boolean;
}

export interface PortfolioListResponse {
  status: number;
  response: PaginatedResponse<Company>;
}

export interface StagesResponse {
  status: number;
  data: Stage[];
}

// ── UAM entity types (mirrors uam-service response shapes) ──────────────────

export interface UamTenant {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UamUser {
  id: string;
  email: string;
  name: string | null;
  is_system: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UamModule {
  id: string;
  code: string;
  display_name: string;
  parent_id: string | null;
  parent_code: string | null;
  is_active: boolean;
}

export interface UamRole {
  id: string;
  code: string;
  display_name: string;
  module_id: string | null;
  module_code: string | null;
  module_name: string | null;
  is_system: boolean;
}

export interface UamPermission {
  id: string;
  code: string;
  display_name: string;
  module_code: string;
  action: string;
}

export interface UamGroup {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface UamGrant {
  id: string;
  permission_id: string;
  code: string;
  display_name: string;
  granted_by: string | null;
  expires_at: string | null;
  created_at: string;
}
