import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { EmployeesService } from './employees.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';

class WorkExperienceDto {
  @IsString() companyName!: string;
  @IsString() jobTitle!: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() startDate?: string;
  @IsOptional() @IsString() endDate?: string;
  @IsOptional() @IsBoolean() isCurrent?: boolean;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() referenceLetterUrl?: string;
}

class EmergencyContactDto {
  @IsString() name!: string;
  @IsString() phone!: string;
  @IsOptional() @IsString() relation?: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsBoolean() isPrimary?: boolean;
}

class AttachmentDto {
  @IsString() title!: string;
  @IsString() category!: string;
  @IsOptional() @IsString() fileUrl?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() issuedAt?: string;
}

class CreateEmployeeDto {
  @IsString() @MinLength(1) employeeNumber!: string;
  @IsString() firstNameEn!: string;
  @IsString() lastNameEn!: string;
  @IsOptional() @IsString() firstNameAr?: string;
  @IsOptional() @IsString() lastNameAr?: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsString() personalEmail?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() phoneSecondary?: string;
  @IsOptional() @IsString() whatsapp?: string;
  @IsOptional() @IsString() photoUrl?: string;
  @IsOptional() @IsString() linkedinUrl?: string;
  @IsOptional() @IsString() twitterUrl?: string;
  @IsOptional() @IsString() personalWebsite?: string;
  @IsOptional() @IsString() addressLine1?: string;
  @IsOptional() @IsString() addressLine2?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() region?: string;
  @IsOptional() @IsString() postalCode?: string;
  @IsOptional() @IsString() country?: string;
  @IsOptional() @IsString() nationality?: string;
  @IsOptional() @IsString() workforceType?: 'SAUDI' | 'EXPAT';
  @IsOptional() @IsString() nationalId?: string;
  @IsOptional() @IsString() iqamaNumber?: string;
  @IsOptional() @IsString() passportNumber?: string;
  @IsOptional() @IsString() gender?: string;
  @IsOptional() @IsString() maritalStatus?: string;
  @IsOptional() @IsString() bloodGroup?: string;
  @IsOptional() @IsString() dateOfBirth?: string;
  @IsOptional() @IsString() hireDate?: string;
  @IsOptional() @IsString() probationStartDate?: string;
  @IsOptional() @IsString() probationEndDate?: string;
  @IsOptional() @IsString() contractType?: string;
  @IsOptional() @IsString() contractStartDate?: string;
  @IsOptional() @IsString() contractEndDate?: string;
  @IsOptional() @Type(() => Number) @IsNumber() noticePeriodDays?: number;
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() branchId?: string;
  @IsOptional() @IsString() departmentId?: string;
  @IsOptional() @IsString() jobTitleEn?: string;
  @IsOptional() @IsString() jobTitleAr?: string;
  @IsOptional() @IsString() positionId?: string;
  @IsOptional() @IsString() managerId?: string;
  @IsOptional() @IsString() iban?: string;
  @IsOptional() @IsString() bankName?: string;
  @IsOptional() @IsString() bankAccountNumber?: string;
  @IsOptional() @IsString() paymentMethod?: string;
  @IsOptional() @IsString() salaryCurrency?: string;
  @IsOptional() @Type(() => Number) @IsNumber() basicSalary?: number;
  @IsOptional() @Type(() => Number) @IsNumber() housingAllowance?: number;
  @IsOptional() @Type(() => Number) @IsNumber() transportAllowance?: number;
  @IsOptional() @Type(() => Number) @IsNumber() otherAllowances?: number;
  @IsOptional() @IsString() bio?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() roleId?: string;
  @IsOptional() @IsString() @MinLength(8) loginPassword?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkExperienceDto)
  workExperiences?: WorkExperienceDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EmergencyContactDto)
  emergencyContacts?: EmergencyContactDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AttachmentDto)
  attachments?: AttachmentDto[];
}

@Controller('employees')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class EmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  @Get()
  @RequirePermissions('employees.read')
  list(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('workforceType') workforceType?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.employees.list(user, {
      search,
      status,
      workforceType,
      page: page != null && page !== '' ? Number(page) : undefined,
      pageSize: pageSize != null && pageSize !== '' ? Number(pageSize) : undefined,
    });
  }

  @Get('compliance/people-expiry')
  @RequirePermissions('compliance.read', 'employees.read')
  peopleExpiry(
    @CurrentUser() user: AuthUser,
    @Query('withinDays') withinDays?: string,
  ) {
    return this.employees.peopleComplianceQueue(
      user,
      withinDays ? Number(withinDays) : 60,
    );
  }

  @Get(':employeeId/documents')
  @RequirePermissions('employees.read', 'documents.read')
  listDocuments(
    @CurrentUser() user: AuthUser,
    @Param('employeeId') employeeId: string,
  ) {
    return this.employees.listDocuments(user, employeeId);
  }

  @Post(':employeeId/documents')
  @RequirePermissions('employees.update', 'documents.write')
  addDocument(
    @CurrentUser() user: AuthUser,
    @Param('employeeId') employeeId: string,
    @Body() body: AttachmentDto & { expiresAt?: string; verificationStatus?: string },
  ) {
    return this.employees.addDocument(user, employeeId, body);
  }

  @Patch(':employeeId/documents/:documentId')
  @RequirePermissions('employees.update', 'documents.write')
  updateDocument(
    @CurrentUser() user: AuthUser,
    @Param('employeeId') employeeId: string,
    @Param('documentId') documentId: string,
    @Body()
    body: Partial<AttachmentDto> & {
      expiresAt?: string;
      verificationStatus?: string;
      bumpVersion?: boolean;
    },
  ) {
    return this.employees.updateDocument(user, employeeId, documentId, body);
  }

  @Delete(':employeeId/documents/:documentId')
  @RequirePermissions('employees.update', 'documents.write')
  deleteDocument(
    @CurrentUser() user: AuthUser,
    @Param('employeeId') employeeId: string,
    @Param('documentId') documentId: string,
  ) {
    return this.employees.deleteDocument(user, employeeId, documentId);
  }

  @Get(':employeeId')
  @RequirePermissions('employees.read')
  get(@CurrentUser() user: AuthUser, @Param('employeeId') employeeId: string) {
    return this.employees.get(user, employeeId);
  }

  @Post()
  @RequirePermissions('employees.create')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateEmployeeDto) {
    return this.employees.create(user, dto);
  }

  @Patch(':employeeId')
  @RequirePermissions('employees.update', 'employees.create')
  update(
    @CurrentUser() user: AuthUser,
    @Param('employeeId') employeeId: string,
    @Body() dto: Partial<CreateEmployeeDto>,
  ) {
    return this.employees.update(user, employeeId, dto);
  }

  @Post(':employeeId/terminate')
  @RequirePermissions('employees.update', 'employees.create')
  terminate(
    @CurrentUser() user: AuthUser,
    @Param('employeeId') employeeId: string,
    @Body() body: { reason?: string; effectiveDate?: string },
  ) {
    return this.employees.terminate(user, employeeId, body ?? {});
  }

  @Delete(':employeeId')
  @RequirePermissions('employees.update', 'employees.create')
  remove(@CurrentUser() user: AuthUser, @Param('employeeId') employeeId: string) {
    return this.employees.softDelete(user, employeeId);
  }
}
