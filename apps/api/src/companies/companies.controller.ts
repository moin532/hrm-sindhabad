import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { IsArray, IsBoolean, IsOptional, IsString, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { CompaniesService } from './companies.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';

class CreateCompanyDto {
  @IsString()
  @MinLength(2)
  code!: string;

  @IsString()
  nameEn!: string;

  @IsString()
  nameAr!: string;

  @IsOptional()
  @IsString()
  tradeNameEn?: string;

  @IsOptional()
  @IsString()
  tradeNameAr?: string;

  @IsOptional()
  @IsString()
  crNumber?: string;

  @IsOptional()
  @IsString()
  taxNumber?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;
}

class BrandAssetDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  kind!: string;

  @IsOptional()
  @IsString()
  label?: string;

  @IsString()
  fileUrl!: string;
}

class UpdateCompanyDto {
  @IsOptional()
  @IsString()
  nameEn?: string;

  @IsOptional()
  @IsString()
  nameAr?: string;

  @IsOptional()
  @IsString()
  tradeNameEn?: string;

  @IsOptional()
  @IsString()
  tradeNameAr?: string;

  @IsOptional()
  @IsString()
  crNumber?: string;

  @IsOptional()
  @IsString()
  taxNumber?: string;

  @IsOptional()
  @IsString()
  nationalAddress?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  website?: string;

  @IsOptional()
  @IsString()
  logoUrl?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BrandAssetDto)
  brandAssets?: BrandAssetDto[];
}

@Controller('companies')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  @Get()
  @RequirePermissions('companies.read', 'employees.create', 'employees.read')
  list(@CurrentUser() user: AuthUser) {
    return this.companies.listForUser(user);
  }

  @Get(':companyId')
  @RequirePermissions('companies.read')
  get(@CurrentUser() user: AuthUser, @Param('companyId') companyId: string) {
    return this.companies.getById(user, companyId);
  }

  @Patch(':companyId')
  @RequirePermissions('companies.update')
  update(
    @CurrentUser() user: AuthUser,
    @Param('companyId') companyId: string,
    @Body() dto: UpdateCompanyDto,
  ) {
    return this.companies.update(user, companyId, dto);
  }

  @Post()
  @RequirePermissions('companies.create')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCompanyDto) {
    return this.companies.create(user, dto);
  }
}
