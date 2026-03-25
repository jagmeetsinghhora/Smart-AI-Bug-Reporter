// ============================================
// Security — data masking, input validation
// ============================================

/**
 * Patterns for sensitive data that should be masked
 */
const SENSITIVE_PATTERNS = [
  { regex: /(?:api[_-]?key|apikey)\s*[:=]\s*["']?([a-zA-Z0-9_\-]{16,})["']?/gi, label: 'API_KEY' },
  { regex: /(?:password|passwd|pwd)\s*[:=]\s*["']?([^\s"']{4,})["']?/gi, label: 'PASSWORD' },
  { regex: /(?:secret|token|bearer)\s*[:=]\s*["']?([a-zA-Z0-9_\-\.]{16,})["']?/gi, label: 'SECRET' },
  { regex: /(?:aws_access_key_id)\s*[:=]\s*["']?(AKIA[A-Z0-9]{16})["']?/gi, label: 'AWS_KEY' },
  { regex: /(?:private[_-]?key)\s*[:=]\s*["']?([^\s"']{16,})["']?/gi, label: 'PRIVATE_KEY' },
  { regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, label: 'EMAIL' },
  { regex: /eyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}/g, label: 'JWT_TOKEN' },
  { regex: /(?:mongodb(?:\+srv)?:\/\/)[^\s"']+/gi, label: 'DB_URI' },
  { regex: /(?:postgres(?:ql)?:\/\/)[^\s"']+/gi, label: 'DB_URI' },
  { regex: /(?:mysql:\/\/)[^\s"']+/gi, label: 'DB_URI' },
];

/**
 * Mask sensitive data in text
 */
export function maskSensitiveData(text) {
  if (!text) return text;
  let masked = text;

  for (const { regex, label } of SENSITIVE_PATTERNS) {
    // Reset regex state
    regex.lastIndex = 0;
    masked = masked.replace(regex, `[REDACTED_${label}]`);
  }

  return masked;
}

/**
 * Validate file upload
 */
export function validateFileUpload(file) {
  const errors = [];

  // Type check
  const allowedTypes = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml'];
  if (!allowedTypes.includes(file.type)) {
    errors.push(`Invalid file type: ${file.type}. Allowed: PNG, JPEG, GIF, WebP, SVG.`);
  }

  // Size check (max 10MB)
  const MAX_SIZE = 10 * 1024 * 1024;
  if (file.size > MAX_SIZE) {
    errors.push(`File too large: ${(file.size / 1024 / 1024).toFixed(1)}MB. Maximum: 10MB.`);
  }

  // Name sanitization
  if (/[<>:"/\\|?*]/.test(file.name)) {
    errors.push('File name contains invalid characters.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Sanitize HTML to prevent XSS in rendered output
 */
export function sanitizeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}
