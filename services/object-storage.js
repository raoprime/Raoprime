/**
 * Zero-Dependency S3-Compatible Object Storage Adapter (Backblaze B2 / Cloudflare R2 / AWS S3)
 * Implements AWS Signature Version 4 (SigV4) pre-signed URLs and direct object operations
 * using Node built-in `crypto` + `fetch`, with graceful local-disk fallback when unconfigured.
 */
const crypto = require('crypto');
const fs = require('fs');

function hmac(key, data, encoding) {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest(encoding);
}

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function getSigningKey(secretKey, dateStamp, region, service) {
  const kDate = hmac(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  return hmac(kService, 'aws4_request');
}

function encodeRfc3986(str) {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

function getConfig() {
  const endpoint = (process.env.S3_ENDPOINT || '').trim().replace(/\/+$/, '');
  const bucket = (process.env.S3_BUCKET || '').trim();
  const region = (process.env.S3_REGION || 'us-west-004').trim();
  const accessKeyId = (process.env.S3_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.S3_SECRET_ACCESS_KEY || '').trim();
  const publicCdnBase = (process.env.PUBLIC_MEDIA_CDN_URL || '').trim().replace(/\/+$/, '');

  const enabled = Boolean(endpoint && bucket && accessKeyId && secretAccessKey);
  return { enabled, endpoint, bucket, region, accessKeyId, secretAccessKey, publicCdnBase };
}

function isConfigured() {
  return getConfig().enabled;
}

/**
 * Generates an AWS SigV4 pre-signed PUT or GET URL (path-style S3 endpoint compatibility
 * for Backblaze B2, Cloudflare R2, MinIO, and AWS S3).
 */
function createPresignedUrl(method, objectKey, expiresSec = 300, extraHeaders = {}) {
  const cfg = getConfig();
  if (!cfg.enabled) return null;

  const cleanKey = String(objectKey || '').replace(/^\/+/, '');
  const urlObj = new URL(cfg.endpoint);
  const host = urlObj.host;
  const canonicalUri = `/${encodeRfc3986(cfg.bucket)}/${cleanKey.split('/').map(encodeRfc3986).join('/')}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${cfg.region}/s3/aws4_request`;

  const signedHeaderMap = { host };
  for (const [k, v] of Object.entries(extraHeaders || {})) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      signedHeaderMap[k.toLowerCase()] = String(v).trim();
    }
  }
  const sortedHeaderKeys = Object.keys(signedHeaderMap).sort();
  const signedHeadersStr = sortedHeaderKeys.join(';');
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${signedHeaderMap[k]}\n`).join('');

  const queryParams = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${cfg.accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(Math.max(30, Math.min(3600, expiresSec))),
    'X-Amz-SignedHeaders': signedHeadersStr,
  };

  const canonicalQuery = Object.keys(queryParams)
    .sort()
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(queryParams[k])}`)
    .join('&');

  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeadersStr,
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = getSigningKey(cfg.secretAccessKey, dateStamp, cfg.region, 's3');
  const signature = hmac(signingKey, stringToSign, 'hex');

  return `${urlObj.origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

async function uploadFileFromDisk(objectKey, localFilePath, contentType = 'application/octet-stream') {
  const cfg = getConfig();
  if (!cfg.enabled) return { ok: false, reason: 'not_configured' };

  const putUrl = createPresignedUrl('PUT', objectKey, 600);
  if (!putUrl) return { ok: false, reason: 'presign_failed' };

  const stat = fs.statSync(localFilePath);
  const stream = fs.createReadStream(localFilePath);
  const res = await fetch(putUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(stat.size),
    },
    body: stream,
    duplex: 'half',
  });
  if (!res.ok) {
    throw new Error(`Object storage upload failed (${res.status})`);
  }
  return {
    ok: true,
    key: objectKey,
    publicUrl: cfg.publicCdnBase ? `${cfg.publicCdnBase}/${objectKey}` : null,
  };
}

function resolveDownloadUrl(objectKey, expiresSec = 600) {
  const cfg = getConfig();
  if (!cfg.enabled) return null;
  if (cfg.publicCdnBase) {
    return `${cfg.publicCdnBase}/${String(objectKey).replace(/^\/+/, '')}`;
  }
  return createPresignedUrl('GET', objectKey, expiresSec);
}

module.exports = {
  isConfigured,
  getConfig,
  createPresignedUrl,
  uploadFileFromDisk,
  resolveDownloadUrl,
};
