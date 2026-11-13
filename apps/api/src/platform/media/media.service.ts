import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createReadStream, existsSync, mkdirSync, unlinkSync, writeFileSync } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { requireCompanyId } from '../../common/tenant';

const MAX_RAW_BYTES = 8 * 1024 * 1024;

const PURPOSES = [
  'AVATAR',
  'LOGO',
  'LETTERHEAD',
  'SIGNATURE',
  'STAMP',
  'ROLE_IMAGE',
  'DOCUMENT',
  'OTHER',
] as const;

const DOCUMENT_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const OWNER_TYPES = [
  'EMPLOYEE',
  'COMPANY',
  'ROLE',
  'BRAND',
  'SIGNATURE',
  'STAMP',
  'GENERAL',
] as const;

type Purpose = (typeof PURPOSES)[number];
type OwnerType = (typeof OWNER_TYPES)[number];

type DetectedImage = {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  ext: 'jpg' | 'png' | 'webp';
};

@Injectable()
export class MediaService {
  constructor(private readonly prisma: PrismaService) {}

  private mediaRoot() {
    return join(process.cwd(), 'storage', 'media');
  }

  private detectMagic(buf: Buffer): DetectedImage {
    if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return { mimeType: 'image/jpeg', ext: 'jpg' };
    }
    if (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    ) {
      return { mimeType: 'image/png', ext: 'png' };
    }
    if (
      buf.length >= 12 &&
      buf.toString('ascii', 0, 4) === 'RIFF' &&
      buf.toString('ascii', 8, 12) === 'WEBP'
    ) {
      return { mimeType: 'image/webp', ext: 'webp' };
    }
    throw new BadRequestException('Only JPEG, PNG, or WebP images are allowed');
  }

  private detectDocument(
    buf: Buffer,
    originalName?: string,
  ): { mimeType: string; ext: string } | null {
    if (
      buf.length >= 5 &&
      buf[0] === 0x25 &&
      buf[1] === 0x50 &&
      buf[2] === 0x44 &&
      buf[3] === 0x46
    ) {
      return { mimeType: DOCUMENT_MIME.pdf, ext: 'pdf' };
    }
    // ZIP-based Office (docx) or OLE compound (doc) — trust extension after magic checks
    const name = String(originalName ?? '').toLowerCase();
    if (name.endsWith('.docx') && buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b) {
      return { mimeType: DOCUMENT_MIME.docx, ext: 'docx' };
    }
    if (name.endsWith('.doc') && buf.length >= 8 && buf[0] === 0xd0 && buf[1] === 0xcf) {
      return { mimeType: DOCUMENT_MIME.doc, ext: 'doc' };
    }
    return null;
  }

  private assertPurpose(value: string): Purpose {
    if (!PURPOSES.includes(value as Purpose)) {
      throw new BadRequestException(`Invalid purpose: ${value}`);
    }
    return value as Purpose;
  }

  private assertOwnerType(value: string): OwnerType {
    if (!OWNER_TYPES.includes(value as OwnerType)) {
      throw new BadRequestException(`Invalid ownerType: ${value}`);
    }
    return value as OwnerType;
  }

  private async processImage(
    input: Buffer,
    purpose: Purpose,
  ): Promise<{ buffer: Buffer; mimeType: string; ext: string; width: number; height: number }> {
    // rotate() applies EXIF orientation; sharp strips metadata by default
    const base = sharp(input).rotate();

    switch (purpose) {
      case 'AVATAR': {
        const buffer = await base
          .resize(512, 512, { fit: 'cover', position: 'centre' })
          .jpeg({ quality: 80, mozjpeg: true })
          .toBuffer();
        const meta = await sharp(buffer).metadata();
        return {
          buffer,
          mimeType: 'image/jpeg',
          ext: 'jpg',
          width: meta.width ?? 512,
          height: meta.height ?? 512,
        };
      }
      case 'LOGO': {
        const resized = base.resize({ width: 800, withoutEnlargement: true });
        const metaIn = await sharp(input).metadata();
        const hasAlpha = Boolean(metaIn.hasAlpha);
        if (hasAlpha) {
          const buffer = await resized.png({ compressionLevel: 8 }).toBuffer();
          const meta = await sharp(buffer).metadata();
          return {
            buffer,
            mimeType: 'image/png',
            ext: 'png',
            width: meta.width ?? 0,
            height: meta.height ?? 0,
          };
        }
        const buffer = await resized.webp({ quality: 85 }).toBuffer();
        const meta = await sharp(buffer).metadata();
        return {
          buffer,
          mimeType: 'image/webp',
          ext: 'webp',
          width: meta.width ?? 0,
          height: meta.height ?? 0,
        };
      }
      case 'LETTERHEAD': {
        const buffer = await base
          .resize({ width: 1600, withoutEnlargement: true })
          .webp({ quality: 85 })
          .toBuffer();
        const meta = await sharp(buffer).metadata();
        return {
          buffer,
          mimeType: 'image/webp',
          ext: 'webp',
          width: meta.width ?? 0,
          height: meta.height ?? 0,
        };
      }
      case 'SIGNATURE':
      case 'STAMP': {
        const metaIn = await sharp(input).metadata();
        const resized = base.resize({ width: 800, withoutEnlargement: true });
        if (metaIn.hasAlpha || purpose === 'SIGNATURE' || purpose === 'STAMP') {
          const buffer = await resized.png({ compressionLevel: 6 }).toBuffer();
          const meta = await sharp(buffer).metadata();
          return {
            buffer,
            mimeType: 'image/png',
            ext: 'png',
            width: meta.width ?? 0,
            height: meta.height ?? 0,
          };
        }
        const buffer = await resized.webp({ quality: 90 }).toBuffer();
        const meta = await sharp(buffer).metadata();
        return {
          buffer,
          mimeType: 'image/webp',
          ext: 'webp',
          width: meta.width ?? 0,
          height: meta.height ?? 0,
        };
      }
      case 'ROLE_IMAGE':
      case 'OTHER':
      default: {
        const buffer = await base
          .resize({ width: 1200, withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer();
        const meta = await sharp(buffer).metadata();
        return {
          buffer,
          mimeType: 'image/webp',
          ext: 'webp',
          width: meta.width ?? 0,
          height: meta.height ?? 0,
        };
      }
    }
  }

  async upload(
    user: AuthUser,
    file: Express.Multer.File | undefined,
    opts: { purpose?: string; ownerType?: string; ownerId?: string },
  ) {
    const companyId = requireCompanyId(user);
    if (!file?.buffer?.length) {
      throw new BadRequestException('file is required');
    }
    if (file.size > MAX_RAW_BYTES || file.buffer.length > MAX_RAW_BYTES) {
      throw new BadRequestException('File must be 8MB or smaller');
    }

    const purpose = this.assertPurpose(opts.purpose ?? 'OTHER');
    const ownerType = this.assertOwnerType(opts.ownerType ?? 'GENERAL');

    let processed: {
      buffer: Buffer;
      mimeType: string;
      ext: string;
      width: number | null;
      height: number | null;
    };

    const asDocument = purpose === 'DOCUMENT' || purpose === 'OTHER';
    const doc = asDocument
      ? this.detectDocument(file.buffer, file.originalname)
      : null;

    if (doc) {
      processed = {
        buffer: file.buffer,
        mimeType: doc.mimeType,
        ext: doc.ext,
        width: null,
        height: null,
      };
    } else {
      this.detectMagic(file.buffer);
      try {
        const img = await this.processImage(file.buffer, purpose === 'DOCUMENT' ? 'OTHER' : purpose);
        processed = {
          buffer: img.buffer,
          mimeType: img.mimeType,
          ext: img.ext,
          width: img.width,
          height: img.height,
        };
      } catch (err) {
        throw new BadRequestException(
          err instanceof Error
            ? err.message
            : 'Unable to process file. Use PDF, DOC/DOCX, JPEG, PNG, or WebP.',
        );
      }
    }

    const fileId = randomUUID().replace(/-/g, '');
    const storageKey = `${companyId}/${fileId}.${processed.ext}`;
    const dir = join(this.mediaRoot(), companyId);
    mkdirSync(dir, { recursive: true });
    const absPath = join(this.mediaRoot(), storageKey);
    writeFileSync(absPath, processed.buffer);

    const asset = await this.prisma.mediaAsset.create({
      data: {
        companyId,
        ownerType,
        ownerId: opts.ownerId || null,
        purpose: doc ? 'DOCUMENT' : purpose,
        originalName: file.originalname || `upload.${processed.ext}`,
        mimeType: processed.mimeType,
        width: processed.width,
        height: processed.height,
        byteSize: processed.buffer.length,
        storageKey,
        uploadedById: user.userId,
        status: 'READY',
      },
    });

    return {
      id: asset.id,
      url: `/api/media/${asset.id}/file`,
      width: asset.width,
      height: asset.height,
      byteSize: asset.byteSize,
      mimeType: asset.mimeType,
      originalName: asset.originalName,
    };
  }

  async getFileStream(user: AuthUser, id: string) {
    const companyId = requireCompanyId(user);
    const asset = await this.prisma.mediaAsset.findFirst({
      where: { id, companyId, status: 'READY' },
    });
    if (!asset) throw new NotFoundException('Media not found');

    const absPath = join(this.mediaRoot(), asset.storageKey);
    if (!existsSync(absPath)) throw new NotFoundException('Media file missing');

    return {
      stream: createReadStream(absPath),
      mimeType: asset.mimeType,
      originalName: asset.originalName,
      byteSize: asset.byteSize,
    };
  }

  async remove(user: AuthUser, id: string) {
    const companyId = requireCompanyId(user);
    const asset = await this.prisma.mediaAsset.findFirst({
      where: { id, companyId },
    });
    if (!asset) throw new NotFoundException('Media not found');

    const absPath = join(this.mediaRoot(), asset.storageKey);
    if (existsSync(absPath)) {
      try {
        unlinkSync(absPath);
      } catch {
        // continue with DB delete even if file unlink fails
      }
    }

    await this.prisma.mediaAsset.delete({ where: { id: asset.id } });
    return { ok: true };
  }
}
