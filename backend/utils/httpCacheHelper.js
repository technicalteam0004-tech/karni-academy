import crypto from 'crypto';

/**
 * Packages a value into a pre-serialized JSON string + weak ETag
 * so 100+ concurrent requests do not re-run JSON.stringify or re-hash.
 */
export const buildPreSerializedPayload = (data) => {
  const jsonString = typeof data === 'string' ? data : JSON.stringify(data);
  const hash = crypto.createHash('sha1').update(jsonString).digest('base64url').slice(0, 16);
  const etag = `W/"${hash}"`;
  return { jsonString, etag };
};

export const sendPreSerializedJson = (
  req,
  res,
  payload,
  { cacheControl = 'private, max-age=10' } = {}
) => {
  const prepared =
    payload && typeof payload === 'object' && typeof payload.jsonString === 'string'
      ? payload
      : buildPreSerializedPayload(payload);

  res.setHeader('ETag', prepared.etag);
  if (cacheControl) {
    res.setHeader('Cache-Control', cacheControl);
  }

  const ifNoneMatch = req.headers?.['if-none-match'];
  if (ifNoneMatch && ifNoneMatch.trim() === prepared.etag) {
    return res.status(304).end();
  }

  return res.type('application/json').send(prepared.jsonString);
};
