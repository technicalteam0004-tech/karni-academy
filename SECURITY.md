# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in Karni Academy, please do **not** open a public GitHub issue.

1. Contact the academy engineering / administration maintainer directly with a clear description, affected endpoints or files, and safe reproduction steps.
2. Allow time to investigate, patch, and verify before public disclosure.

## Secret Rotation Procedure

If any secret, credential, or API key is suspected to have been exposed or committed:

1. **JWT Signing Secret (`JWT_SECRET`)**:
   - Generate a new >= 48-byte secret: `openssl rand -base64 48`
   - Update `JWT_SECRET` on the backend host (Render) and restart. Rotating `JWT_SECRET` immediately invalidates all active access tokens; users will re-authenticate or rotate refresh tokens cleanly.
2. **MongoDB Atlas (`MONGO_URI`)**:
   - Create a new least-privilege database user in MongoDB Atlas with strong random credentials (`readWrite` scoped strictly to the `karni_academy` database).
   - Update `MONGO_URI` on the host, verify connection health (`/healthz`), and immediately revoke the old database user.
3. **Teacher Admin Credentials**:
   - Change the password inside Profile Settings or update `DEFAULT_TEACHER_PASSWORD` (`>= 12` chars) and update the existing teacher record cleanly. Updating the password bumps `tokenVersion` and `passwordChangedAt`, revoking all active sessions immediately.
4. **Registration Code (`REGISTRATION_CODE`)**:
   - Rotate `REGISTRATION_CODE` on the backend host whenever shared with a cohort and no longer active.
