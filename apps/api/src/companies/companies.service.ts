import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../common/decorators/current-user.decorator';

type BrandAssetInput = {
  id?: string;
  kind: string;
  label?: string;
  fileUrl: string;
};

type UpdateCompanyInput = {
  nameEn?: string;
  nameAr?: string;
  tradeNameEn?: string;
  tradeNameAr?: string;
  crNumber?: string;
  taxNumber?: string;
  nationalAddress?: string;
  email?: string;
  phone?: string;
  website?: string;
  logoUrl?: string;
  isActive?: boolean;
  brandAssets?: BrandAssetInput[];
};

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(user: AuthUser) {
    return this.prisma.company.findMany({
      where: {
        id: { in: user.membershipIds },
        isActive: true,
      },
      orderBy: { nameEn: 'asc' },
      select: {
        id: true,
        code: true,
        nameEn: true,
        nameAr: true,
        tradeNameEn: true,
        tradeNameAr: true,
        logoUrl: true,
        crNumber: true,
        taxNumber: true,
        email: true,
        phone: true,
        website: true,
        nationalAddress: true,
      },
    });
  }

  async getById(user: AuthUser, companyId: string) {
    this.assertMembership(user, companyId);
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      include: {
        branches: { orderBy: { nameEn: 'asc' } },
        departments: { orderBy: { nameEn: 'asc' } },
        brandAssets: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }

  async update(user: AuthUser, companyId: string, data: UpdateCompanyInput) {
    this.assertMembership(user, companyId);
    if (!user.permissions.includes('companies.update')) {
      throw new ForbiddenException('Missing companies.update');
    }

    const existing = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!existing) throw new NotFoundException('Company not found');

    const { brandAssets, ...fields } = data;

    await this.prisma.$transaction(async (tx) => {
      await tx.company.update({
        where: { id: companyId },
        data: {
          nameEn: fields.nameEn ?? undefined,
          nameAr: fields.nameAr ?? undefined,
          tradeNameEn: fields.tradeNameEn,
          tradeNameAr: fields.tradeNameAr,
          crNumber: fields.crNumber,
          taxNumber: fields.taxNumber,
          nationalAddress: fields.nationalAddress,
          email: fields.email,
          phone: fields.phone,
          website: fields.website,
          logoUrl: fields.logoUrl,
          isActive: fields.isActive,
        },
      });

      if (brandAssets) {
        // System-managed rows (theme, field customizations) share this table but are
        // never replaced by a company-profile save, so they cannot be wiped by it.
        const SYSTEM_KINDS = ['THEME_CONFIG', 'FIELD_CUSTOMIZATION'];
        const keepIds = brandAssets.filter((a) => a.id).map((a) => a.id!);
        await tx.companyBrandAsset.deleteMany({
          where: {
            companyId,
            kind: { notIn: SYSTEM_KINDS },
            ...(keepIds.length ? { id: { notIn: keepIds } } : {}),
          },
        });

        for (const asset of brandAssets) {
          if (!asset.kind || !asset.fileUrl) continue;
          if (SYSTEM_KINDS.includes(asset.kind)) continue;
          if (asset.id) {
            await tx.companyBrandAsset.updateMany({
              where: { id: asset.id, companyId },
              data: {
                kind: asset.kind,
                label: asset.label,
                fileUrl: asset.fileUrl,
              },
            });
          } else {
            await tx.companyBrandAsset.create({
              data: {
                companyId,
                kind: asset.kind,
                label: asset.label,
                fileUrl: asset.fileUrl,
              },
            });
          }
        }
      }

      await tx.auditEvent.create({
        data: {
          userId: user.userId,
          companyId,
          action: 'UPDATE',
          entityType: 'Company',
          entityId: companyId,
          summary: `Updated company ${existing.code}`,
        },
      });
    });

    return this.getById(user, companyId);
  }

  async create(
    user: AuthUser,
    data: {
      code: string;
      nameEn: string;
      nameAr: string;
      tradeNameEn?: string;
      tradeNameAr?: string;
      crNumber?: string;
      taxNumber?: string;
      email?: string;
      phone?: string;
    },
  ) {
    if (!user.permissions.includes('companies.create')) {
      throw new ForbiddenException('Missing companies.create');
    }

    const company = await this.prisma.company.create({
      data: {
        code: data.code.toUpperCase(),
        nameEn: data.nameEn,
        nameAr: data.nameAr,
        tradeNameEn: data.tradeNameEn,
        tradeNameAr: data.tradeNameAr,
        crNumber: data.crNumber,
        taxNumber: data.taxNumber,
        email: data.email,
        phone: data.phone,
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        userId: user.userId,
        companyId: company.id,
        action: 'CREATE',
        entityType: 'Company',
        entityId: company.id,
        summary: `Created company ${company.code}`,
      },
    });

    return company;
  }

  private assertMembership(user: AuthUser, companyId: string) {
    if (!user.membershipIds.includes(companyId)) {
      throw new ForbiddenException('Cross-company access denied');
    }
  }
}
