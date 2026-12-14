import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import {
  detectImageContentType,
  optimizeInvitationImage,
  storeInvitationImage,
} from '../services/invitationImageStorage.js';

test('detects the supported image signatures', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const webp = Buffer.from('RIFF0000WEBP', 'ascii');

  assert.equal(detectImageContentType(jpeg), 'image/jpeg');
  assert.equal(detectImageContentType(png), 'image/png');
  assert.equal(detectImageContentType(webp), 'image/webp');
});

test('rejects unsupported image signatures and mismatched MIME types', async () => {
  assert.equal(detectImageContentType(Buffer.from('not an image')), '');

  await assert.rejects(
    storeInvitationImage(Buffer.from([0xff, 0xd8, 0xff]), 'image/png'),
    { status: 400 }
  );
});

test('resizes uploaded images and stores them as WebP', async () => {
  const png = await sharp({
    create: {
      width: 2400,
      height: 1200,
      channels: 3,
      background: { r: 240, g: 180, b: 120 },
    },
  })
    .png()
    .toBuffer();

  const optimizedImage = await optimizeInvitationImage(png, 'image/png');
  const metadata = await sharp(optimizedImage).metadata();

  assert.equal(metadata.format, 'webp');
  assert.equal(metadata.width, 1920);
  assert.equal(metadata.height, 960);
});

test('rejects a damaged image even when its header looks valid', async () => {
  const damagedPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

  await assert.rejects(
    optimizeInvitationImage(damagedPng, 'image/png'),
    { status: 400 }
  );
});
