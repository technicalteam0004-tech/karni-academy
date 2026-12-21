import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  signCloudinaryParams,
  isCloudinaryAssetUrl,
  destroyCloudinaryAsset,
} from '../utils/cloudinary.js';
import { storeAvatarMedia, resolveMediaUrl } from '../utils/mediaHelper.js';
import { deleteAchiever } from '../controllers/achieverController.js';
import Achiever from '../models/Achiever.js';

const MINI_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const MINI_PNG_DATA_URL = `data:image/png;base64,${MINI_PNG_BASE64}`;

describe('Cloudinary photo storage & validation', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  it('produces deterministic SHA-1 Cloudinary signatures ignoring empty params', () => {
    const sig1 = signCloudinaryParams(
      { timestamp: 1700000000, folder: 'karni-academy/students', public_id: 'abc', empty: '' },
      'secret123'
    );
    const sig2 = signCloudinaryParams(
      { public_id: 'abc', folder: 'karni-academy/students', timestamp: 1700000000 },
      'secret123'
    );
    expect(sig1).toBe(sig2);
    expect(sig1).toHaveLength(40);
  });

  it('accepts only HTTPS Cloudinary URLs belonging to configured cloudName', () => {
    process.env.CLOUDINARY_CLOUD_NAME = 'demo_cloud';

    expect(
      isCloudinaryAssetUrl('https://res.cloudinary.com/demo_cloud/image/upload/v123/karni-academy/students/1.webp')
    ).toBe(true);
    expect(
      isCloudinaryAssetUrl('http://res.cloudinary.com/demo_cloud/image/upload/v123/a.webp')
    ).toBe(false);
    expect(
      isCloudinaryAssetUrl('https://res.cloudinary.com/other_cloud/image/upload/v123/a.webp')
    ).toBe(false);
    expect(isCloudinaryAssetUrl('https://evil.com/tracker.png')).toBe(false);
  });

  it('uploads sharp-sanitized WebP to Cloudinary when configured and resolves URL directly', async () => {
    process.env.CLOUDINARY_CLOUD_NAME = 'demo_cloud';
    process.env.CLOUDINARY_API_KEY = '123456';
    process.env.CLOUDINARY_API_SECRET = 'super_secret';

    const expectedUrl =
      'https://res.cloudinary.com/demo_cloud/image/upload/v1700000000/karni-academy/students/stu1.webp';

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        secure_url: expectedUrl,
        public_id: 'karni-academy/students/stu1',
      }),
    });

    const result = await storeAvatarMedia(MINI_PNG_DATA_URL, {
      folder: 'karni-academy/students',
      publicId: 'stu1',
    });

    expect(result.valid).toBe(true);
    expect(result.url).toBe(expectedUrl);
    expect(result.publicId).toBe('karni-academy/students/stu1');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0][0]).toBe('https://api.cloudinary.com/v1_1/demo_cloud/image/upload');

    expect(resolveMediaUrl(null, 'student', 'stu1', expectedUrl)).toBe(expectedUrl);
    expect(resolveMediaUrl(null, 'student', 'stu1', 'https://evil.com/phish.png')).toBe('');
  });

  it('destroys Cloudinary asset when deleting an achiever with profilePicPublicId', async () => {
    process.env.CLOUDINARY_CLOUD_NAME = 'demo_cloud';
    process.env.CLOUDINARY_API_KEY = '123456';
    process.env.CLOUDINARY_API_SECRET = 'super_secret';

    vi.spyOn(Achiever, 'findById').mockResolvedValue({
      _id: 'ach1',
      createdBy: 't1',
      profilePicPublicId: 'karni-academy/achievers/ach1',
    });
    vi.spyOn(Achiever, 'findByIdAndDelete').mockResolvedValue({});
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true });

    const res = {
      status: vi.fn(() => res),
      json: vi.fn(() => res),
    };
    const next = vi.fn((err) => {
      throw err;
    });

    await deleteAchiever(
      { params: { id: 'ach1' }, user: { id: 't1', role: 'teacher', isAdmin: false } },
      res,
      next
    );

    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.cloudinary.com/v1_1/demo_cloud/image/destroy',
      expect.objectContaining({ method: 'POST' })
    );
    expect(res.json).toHaveBeenCalledWith({ message: 'Achiever deleted successfully' });

    const destroyed = await destroyCloudinaryAsset('');
    expect(destroyed).toBe(false);
  });
});
