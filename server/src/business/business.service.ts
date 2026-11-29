import { UpdateBusinessDto } from './dto/update-business.dto.js';
import { GetFinancialReportDto } from './dto/get-financial-report.dto.js';
import { CreateExpenseCategoryDto } from './dto/create-expense-category.dto.js';
import { UpdateExpenseCategoryDto } from './dto/update-expense-category.dto.js';
import { CreateExpenseDto } from './dto/create-expense.dto.js';
import { UpdateExpenseDto } from './dto/update-expense.dto.js';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto.js';
import { UpdatePurchaseOrderDto } from './dto/update-purchase-order.dto.js';
import { ReceivePurchaseOrderDto } from './dto/receive-purchase-order.dto.js';
import { CreateSupplierDto } from './dto/create-supplier.dto.js';
import { UpdateSupplierDto } from './dto/update-supplier.dto.js';
import { CreateInvoiceDto } from './dto/create-invoice.dto.js';
import { UpdateInvoiceDto } from './dto/update-invoice.dto.js';
import { GetInvoicesDto } from './dto/get-invoices.dto.js';
import { GetPaymentsDto } from './dto/get-payments.dto.js';
import { GetAuditLogsDto } from './dto/get-audit-logs.dto.js';
import { CreatePaymentDto } from './dto/create-payment.dto.js';
import {
  InvoiceStatus,
  PaymentMethod,
} from '@prisma/client';
import { CreateQuoteDto } from './dto/create-quote.dto.js';
import { UpdateQuoteDto } from './dto/update-quote.dto.js';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { UpdateSaleDto } from './dto/update-sale.dto.js';
import { GetSalesDto, GetQuotesDto } from './dto/get-sales.dto.js';
import { QuoteStatus, SaleStatus } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { GetStockLevelsDto } from './dto/get-stock-levels.dto.js';
import { GetStockMovementsDto } from './dto/get-stock-movements.dto.js';
import { CreateStockLocationDto } from './dto/create-stock-location.dto.js';
import { UpdateStockLocationDto } from './dto/update-stock-location.dto.js';
import { CreateStockReceiptDto } from './dto/create-stock-receipt.dto.js';
import { CreateStockIssueDto } from './dto/create-stock-issue.dto.js';
import { CreateStockTransferDto } from './dto/create-stock-transfer.dto.js';
import { CreateStockAdjustmentDto } from './dto/create-stock-adjustment.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { CreateCustomerDto } from './dto/create-customer.dto.js';
import { UpdateCustomerDto } from './dto/update-customer.dto.js';
import { Prisma, StockMovementType } from '@prisma/client';
import { CreateBusinessRoleDto } from './dto/create-business-role.dto.js';
import { UpdateBusinessMemberRoleDto } from './dto/update-business-member-role.dto.js';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateBusinessDto } from './dto/create-business.dto.js';
import { AddBusinessMemberDto } from './dto/add-business-member.dto.js';
import {
  SYSTEM_PERMISSIONS,
  ROLE_PERMISSION_KEYS,
} from './permissions/permissions.constants.js';

@Injectable()
export class BusinessService {
  constructor(private readonly prisma: PrismaService) {}


private async recordAuditLog(
  businessId: string,
  userId: string,
  action: string,
  entity: string,
  entityId: string,
  description: string,
  newValues?: Prisma.InputJsonObject,
  oldValues?: Prisma.InputJsonObject,
) {
  return this.prisma.auditLog.create({
    data: {
      businessId,
      userId,
      action,
      entity,
      entityId,
      description,
      ...(newValues ? { newValues } : {}),
      ...(oldValues ? { oldValues } : {}),
    },
  });
}

  async create(userId: string, dto: CreateBusinessDto) {
    const name = dto.name.trim();

    if (!name) {
      throw new BadRequestException('Business name cannot be empty.',);
    }

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });

      if (!user) {
        throw new NotFoundException('User not found.');
      }

      const business = await tx.business.create({
        data: {
          name,
          email: dto.email?.trim().toLowerCase() || null,
          phone: dto.phone?.trim() || null,
          address: dto.address?.trim() || null,
          currency: dto.currency || 'KES',
        },
      });

      const defaultRoles = [
        { name: 'Owner', key: 'OWNER' },
        { name: 'Admin', key: 'ADMIN' },
        { name: 'Manager', key: 'MANAGER' },
        { name: 'Sales', key: 'SALES' },
        { name: 'Stock Manager', key: 'STOCK_MANAGER' },
        { name: 'Accountant', key: 'ACCOUNTANT' },
      ];

      const roles = await Promise.all(
        defaultRoles.map((role) =>
          tx.role.create({
            data: {
              ...role,
              businessId: business.id,
              isSystem: true,
            },
          }),
        ),
      );

// Register all system permissions.
await tx.permission.createMany({
  data: [...SYSTEM_PERMISSIONS],
  skipDuplicates: true,
});

// Retrieve the permission records.
const permissions = await tx.permission.findMany({
  where: {
    key: {
      in: SYSTEM_PERMISSIONS.map((permission) => permission.key),
    },
  },
  select: {
    id: true,
    key: true,
  },
});

// Assign permissions to each role.
await Promise.all(
  roles.map((role) => {
    const allowedKeys = new Set<string>(
      ROLE_PERMISSION_KEYS[
        role.key as keyof typeof ROLE_PERMISSION_KEYS
      ],
    );

    const assignments = permissions
      .filter((permission) => allowedKeys.has(permission.key))
      .map((permission) => ({
        businessId: business.id,
        roleId: role.id,
        permissionId: permission.id,
      }));

    return tx.rolePermission.createMany({
      data: assignments,
      skipDuplicates: true,
    });
  }),
);

      const ownerRole = roles.find((role) => role.key === 'OWNER');

      if (!ownerRole) {
        throw new Error('Owner role could not be created.');
      }

      await tx.businessMembership.create({
        data: {
          businessId: business.id,
          userId,
          roleId: ownerRole.id,
        },
      });

      return {
        message: 'Business created successfully.',
        business,
        roles,
        membership: {
          userId,
          role: ownerRole.name,
        },
      };
    });
  }


async findMyBusinesses(userId: string) {
  const memberships = await this.prisma.businessMembership.findMany({
    where: {
      userId,
    },
    include: {
      business: true,
      role: {
        select: {
          name: true,
          key: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  return memberships.map((membership) => ({
    membershipId: membership.id,
    role: membership.role.name,
    roleKey: membership.role.key,
    business: membership.business,
  }));
}

async findMembers(businessId: string) {
  const memberships = await this.prisma.businessMembership.findMany({
    where: {
      businessId,
    },
    select: {
      id: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      role: {
        select: {
          id: true,
          name: true,
          key: true,
        },
      },
    },
    orderBy: {
      createdAt: 'asc',
    },
  });

  return memberships.map((membership) => ({
    membershipId: membership.id,
    joinedAt: membership.createdAt,
    user: membership.user,
    role: membership.role,
  }));
}

async findRoles(businessId: string) {
  return this.prisma.role.findMany({
    where: {
      businessId,
    },
    select: {
      id: true,
      name: true,
      key: true,
    },
    orderBy: {
      name: 'asc',
    },
  });
}

private async getActorPermissionKeys(
  tx: Prisma.TransactionClient,
  businessId: string,
  userId: string,
): Promise<Set<string>> {
  const membership = await tx.businessMembership.findUnique({
    where: {
      businessId_userId: { businessId, userId },
    },
    select: { roleId: true },
  });

  if (!membership) {
    throw new ForbiddenException(
      'You are not a member of this business.',
    );
  }

  const assignments = await tx.rolePermission.findMany({
    where: {
      businessId,
      roleId: membership.roleId,
    },
    select: {
      permission: {
        select: { key: true },
      },
    },
  });

  return new Set(
    assignments.map((assignment) => assignment.permission.key),
  );
}

private async assertCanGrantPermissions(
  tx: Prisma.TransactionClient,
  businessId: string,
  userId: string,
  permissionKeys: string[],
): Promise<void> {
  const actorPermissions = await this.getActorPermissionKeys(
    tx,
    businessId,
    userId,
  );

  const forbidden = permissionKeys.filter(
    (permission) => !actorPermissions.has(permission),
  );

  if (forbidden.length > 0) {
    throw new ForbiddenException(
      `You cannot grant permissions you do not have: ${forbidden.join(', ')}`,
    );
  }
}

private async getRolePermissionKeys(
  tx: Prisma.TransactionClient,
  businessId: string,
  roleId: string,
): Promise<string[]> {
  const assignments = await tx.rolePermission.findMany({
    where: { businessId, roleId },
    select: {
      permission: {
        select: { key: true },
      },
    },
  });

  return assignments.map((assignment) => assignment.permission.key);
}

async createRole(
  businessId: string,
  dto: CreateBusinessRoleDto,
  userId?: string,
) {
  const name = dto.name.trim();

  if (!name) {
    throw new BadRequestException(
      'Role name cannot be empty.',
    );
  }

  const key = name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!key || key.length > 50) {
    throw new BadRequestException(
      'Invalid role name.',
    );
  }

  const reservedKeys = Object.keys(ROLE_PERMISSION_KEYS);

  if (reservedKeys.includes(key)) {
    throw new BadRequestException(
      'This role name is reserved for a system role.',
    );
  }

  const validPermissionKeys = new Set(
    SYSTEM_PERMISSIONS.map((permission) => permission.key),
  );

  const invalidPermissions = dto.permissions.filter(
    (permission) => !validPermissionKeys.has(
      permission as (typeof SYSTEM_PERMISSIONS)[number]['key'],
    ),
  );

  if (invalidPermissions.length > 0) {
    throw new BadRequestException(
      `Invalid permissions: ${invalidPermissions.join(', ')}`,
    );
  }

    try {
    const result = await this.prisma.$transaction(async (tx) => {
    const existingRole = await tx.role.findFirst({
      where: {
        businessId,
        OR: [
          { key },
          { name: { equals: name, mode: 'insensitive' } },
        ],
      },
      select: { id: true },
    });

    if (existingRole) {
      throw new ConflictException(
        'A role with this name already exists.',
      );
    }

    if (userId) {
      await this.assertCanGrantPermissions(
        tx,
        businessId,
        userId,
        dto.permissions,
      );
    }

    const permissions = await tx.permission.findMany({
      where: {
        key: { in: dto.permissions },
      },
      select: {
        id: true,
        key: true,
      },
    });

    if (permissions.length !== dto.permissions.length) {
      throw new BadRequestException(
        'One or more permissions are not registered.',
      );
    }

    const role = await tx.role.create({
      data: {
        businessId,
        name,
        key,
        isSystem: false,
      },
      select: {
        id: true,
        name: true,
        key: true,
        isSystem: true,
      },
    });

    if (permissions.length > 0) {
      await tx.rolePermission.createMany({
        data: permissions.map((permission) => ({
          businessId,
          roleId: role.id,
          permissionId: permission.id,
        })),
      });
    }

    return {
      message: 'Custom role created successfully.',
      role,
      permissions: permissions.map((permission) => permission.key),
    };
      });

    if (userId) {
      await this.recordAuditLog(
        businessId,
        userId,
        'CREATE',
        'ROLE',
        result.role.id,
        `Created role ${result.role.name}.`,
        {
          name: result.role.name,
          key: result.role.key,
          permissions: result.permissions,
        },
      );
    }

    return result;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'A role with this name already exists.',
      );
    }

    throw error;
  }
}


async addMember(
  businessId: string,
  dto: AddBusinessMemberDto,
  userId?: string,
) {
  const email = dto.email.trim().toLowerCase();

  const result = await this.prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    if (!user) {
      throw new NotFoundException(
        'No registered user found with this email.',
      );
    }

    const role = await tx.role.findFirst({
      where: {
        id: dto.roleId,
        businessId,
      },
      select: {
        id: true,
        name: true,
        key: true,
      },
    });

    if (!role) {
      throw new NotFoundException(
        'Role not found in this business.',
      );
    }

    if (role.key === 'OWNER') {
      throw new BadRequestException(
        'The Owner role cannot be assigned through this operation.',
      );
    }

    if (userId) {
      const rolePermissions = await this.getRolePermissionKeys(
        tx,
        businessId,
        role.id,
      );

      await this.assertCanGrantPermissions(
        tx,
        businessId,
        userId,
        rolePermissions,
      );
    }

    const existingMembership =
      await tx.businessMembership.findUnique({
        where: {
          businessId_userId: {
            businessId,
            userId: user.id,
          },
        },
        select: {
          id: true,
        },
      });

    if (existingMembership) {
      throw new ConflictException(
        'This user is already a member of the business.',
      );
    }

    const membership = await tx.businessMembership.create({
      data: {
        businessId,
        userId: user.id,
        roleId: role.id,
      },
      select: {
        id: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        role: {
          select: {
            id: true,
            name: true,
            key: true,
          },
        },
      },
    });

    return {
      message: 'Team member added successfully.',
      membership: {
        membershipId: membership.id,
        joinedAt: membership.createdAt,
        user: membership.user,
        role: membership.role,
      },
    };
  });

  if (userId) {
    await this.recordAuditLog(
      businessId,
      userId,
      'CREATE',
      'BUSINESS_MEMBER',
      result.membership.membershipId,
      `Added ${result.membership.user.email} as a ${result.membership.role.name}.`,
      {
        userId: result.membership.user.id,
        name: result.membership.user.name ?? '',
        email: result.membership.user.email,
        roleId: result.membership.role.id,
        roleName: result.membership.role.name,
        roleKey: result.membership.role.key,
      },
    );
  }

  return result;
}

async updateMemberRole(
  businessId: string,
  membershipId: string,
  dto: UpdateBusinessMemberRoleDto,
  userId?: string,
) {
  const result = await this.prisma.$transaction(async (tx) => {
    const membership = await tx.businessMembership.findFirst({
      where: {
        id: membershipId,
        businessId,
      },
      select: {
        id: true,
        role: {
          select: {
            id: true,
            name: true,
            key: true,
          },
        },
      },
    });

    if (!membership) {
      throw new NotFoundException(
        'Team member not found in this business.',
      );
    }

    if (membership.role.key === 'OWNER') {
      throw new BadRequestException(
        'The Owner role cannot be changed through this operation.',
      );
    }

    const role = await tx.role.findFirst({
      where: {
        id: dto.roleId,
        businessId,
      },
      select: {
        id: true,
        name: true,
        key: true,
      },
    });

    if (!role) {
      throw new NotFoundException(
        'Role not found in this business.',
      );
    }

    if (role.key === 'OWNER') {
      throw new BadRequestException(
        'The Owner role cannot be assigned through this operation.',
      );
    }

    if (userId) {
      const rolePermissions = await this.getRolePermissionKeys(
        tx,
        businessId,
        role.id,
      );

      await this.assertCanGrantPermissions(
        tx,
        businessId,
        userId,
        rolePermissions,
      );
    }

    const updatedMembership =
      await tx.businessMembership.update({
        where: {
          id: membershipId,
        },
        data: {
          roleId: role.id,
        },
        select: {
          id: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          role: {
            select: {
              id: true,
              name: true,
              key: true,
            },
          },
        },
      });

    return {
      response: {
        message: 'Team member role updated successfully.',
        membership: {
          membershipId: updatedMembership.id,
          joinedAt: updatedMembership.createdAt,
          user: updatedMembership.user,
          role: updatedMembership.role,
        },
      },
      previousRole: membership.role,
    };
  });

  if (userId) {
    await this.recordAuditLog(
      businessId,
      userId,
      'UPDATE',
      'BUSINESS_MEMBER',
      result.response.membership.membershipId,
      `Changed ${result.response.membership.user.email}'s role to ${result.response.membership.role.name}.`,
      {
        roleId: result.response.membership.role.id,
        roleName: result.response.membership.role.name,
        roleKey: result.response.membership.role.key,
      },
      {
        roleId: result.previousRole.id,
        roleName: result.previousRole.name,
        roleKey: result.previousRole.key,
      },
    );
  }

  return result.response;
}

async removeMember(
  businessId: string,
  membershipId: string,
  userId?: string,
) {
  const result = await this.prisma.$transaction(async (tx) => {
    const membership = await tx.businessMembership.findFirst({
      where: {
        id: membershipId,
        businessId,
      },
      select: {
        id: true,
        role: {
          select: {
            id: true,
            name: true,
            key: true,
          },
        },
        user: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });

    if (!membership) {
      throw new NotFoundException(
        'Team member not found in this business.',
      );
    }

    if (membership.role.key === 'OWNER') {
      throw new BadRequestException(
        'The Owner cannot be removed from the business.',
      );
    }

    if (userId) {
      const rolePermissions = await this.getRolePermissionKeys(
        tx,
        businessId,
        membership.role.id,
      );

      await this.assertCanGrantPermissions(
        tx,
        businessId,
        userId,
        rolePermissions,
      );
    }

    await tx.businessMembership.delete({
      where: {
        id: membership.id,
      },
    });

    return {
      member: membership.user,
      role: membership.role,
    };
  });

  if (userId) {
    await this.recordAuditLog(
      businessId,
      userId,
      'DELETE',
      'BUSINESS_MEMBER',
      membershipId,
      `Removed ${result.member.email} from the business.`,
      undefined,
      {
        name: result.member.name ?? '',
        email: result.member.email,
        roleId: result.role.id,
        roleName: result.role.name,
        roleKey: result.role.key,
      },
    );
  }

  return {
    message: 'Team member removed successfully.',
    member: result.member,
  };
}


async createProduct(
  businessId: string,
  dto: CreateProductDto,
  userId?: string,
) {
  const name = dto.name.trim();
  const sku = dto.sku.trim().toUpperCase();
  const categoryId = dto.categoryId?.trim();

  if (!name) {
    throw new BadRequestException(
      'Product name cannot be empty.',
    );
  }

  if (!sku) {
    throw new BadRequestException(
      'Product SKU cannot be empty.',
    );
  }

  if (categoryId) {
    const category = await this.prisma.category.findFirst({
      where: {
        id: categoryId,
        businessId,
      },
      select: {
        id: true,
      },
    });

    if (!category) {
      throw new BadRequestException(
        'Category does not belong to this business.',
      );
    }
  }

  try {
    const product = await this.prisma.product.create({
      data: {
        businessId,
        categoryId: categoryId || null,
        name,
        description: dto.description?.trim() || null,
        sku,
        barcode: dto.barcode?.trim() || null,
        costPrice: dto.costPrice ?? 0,
        sellingPrice: dto.sellingPrice,
        minimumStock: dto.minimumStock ?? 0,
        isActive: dto.isActive ?? true,
      },
    });

    if (userId) {
      await this.recordAuditLog(
      businessId,
      userId,
      'CREATE',
      'PRODUCT',
      product.id,
      `Created product ${product.name} (${product.sku}).`,
      {
        name: product.name,
        sku: product.sku,
        sellingPrice: product.sellingPrice.toString(),
      },
      );
    }

    return {
      message: 'Product created successfully.',
      product,
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'A product with this SKU already exists in this business.',
      );
    }

    throw error;
  }
}

async findProducts(businessId: string) {
  return this.prisma.product.findMany({
    where: {
      businessId,
    },
    include: {
      category: true,
    },
    orderBy: {
      name: 'asc',
    },
  });
}

async findProduct(
  businessId: string,
  productId: string,
) {
  const product = await this.prisma.product.findFirst({
    where: {
      id: productId,
      businessId,
    },
    include: {
      category: true,
    },
  });

  if (!product) {
    throw new NotFoundException(
      'Product not found in this business.',
    );
  }

  return product;
}

async updateProduct(
  businessId: string,
  productId: string,
  dto: UpdateProductDto,
  userId?: string,
) {
  const existingProduct = await this.prisma.product.findFirst({
    where: {
      id: productId,
      businessId,
    },
    select: {
      id: true,
    },
  });

  if (!existingProduct) {
    throw new NotFoundException(
      'Product not found in this business.',
    );
  }

  const data: Prisma.ProductUpdateInput = {};

  if (dto.name !== undefined) {
    const name = dto.name.trim();

    if (!name) {
      throw new BadRequestException(
        'Product name cannot be empty.',
      );
    }

    data.name = name;
  }

  if (dto.description !== undefined) {
    data.description = dto.description.trim() || null;
  }

  if (dto.sku !== undefined) {
    const sku = dto.sku.trim().toUpperCase();

    if (!sku) {
      throw new BadRequestException(
        'Product SKU cannot be empty.',
      );
    }

    data.sku = sku;
  }

  if (dto.barcode !== undefined) {
    data.barcode = dto.barcode.trim() || null;
  }

  if (dto.costPrice !== undefined) {
    data.costPrice = dto.costPrice;
  }

  if (dto.sellingPrice !== undefined) {
    data.sellingPrice = dto.sellingPrice;
  }

  if (dto.minimumStock !== undefined) {
  data.minimumStock = dto.minimumStock;
  }

  if (dto.isActive !== undefined) {
    data.isActive = dto.isActive;
  }

  if (dto.categoryId !== undefined) {
    const category = await this.prisma.category.findFirst({
      where: {
        id: dto.categoryId,
        businessId,
      },
      select: {
        id: true,
      },
    });

    if (!category) {
      throw new BadRequestException(
        'Category does not belong to this business.',
      );
    }

    data.category = {
      connect: {
        id: category.id,
      },
    };
  }

  try {
    const product = await this.prisma.product.update({
      where: {
        businessId_id: {
          businessId,
          id: productId,
        },
      },
      data,
      include: {
        category: true,
      },
    });

    if (userId) {
      await this.recordAuditLog(
      businessId,
      userId,
      'UPDATE',
      'PRODUCT',
      product.id,
      `Updated product ${product.name} (${product.sku}).`,
      {
        name: product.name,
        sku: product.sku,
        sellingPrice: product.sellingPrice.toString(),
      },
      );
    }

    return {
      message: 'Product updated successfully.',
      product,
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'A product with this SKU already exists in this business.',
      );
    }

    throw error;
  }
}

async deleteProduct(
  businessId: string,
  productId: string,
) {
  const result = await this.prisma.product.deleteMany({
    where: {
      id: productId,
      businessId,
    },
  });

  if (result.count === 0) {
    throw new NotFoundException(
      'Product not found in this business.',
    );
  }

  return {
    message: 'Product deleted successfully.',
  };
}

async createCategory(
  businessId: string,
  dto: CreateCategoryDto,
) {
  const name = dto.name.trim();

  if (!name) {
    throw new BadRequestException(
      'Category name cannot be empty.',
    );
  }

  try {
    const category = await this.prisma.category.create({
      data: {
        businessId,
        name,
        description: dto.description?.trim() || null,
      },
    });

    return {
      message: 'Category created successfully.',
      category,
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'A category with this name already exists in this business.',
      );
    }

    throw error;
  }
}

async findCategories(businessId: string) {
  return this.prisma.category.findMany({
    where: {
      businessId,
    },
    orderBy: {
      name: 'asc',
    },
  });
}

async findCategory(
  businessId: string,
  categoryId: string,
) {
  const category = await this.prisma.category.findFirst({
    where: {
      id: categoryId,
      businessId,
    },
  });

  if (!category) {
    throw new NotFoundException(
      'Category not found in this business.',
    );
  }

  return category;
}

async updateCategory(
  businessId: string,
  categoryId: string,
  dto: UpdateCategoryDto,
) {
  const existingCategory = await this.prisma.category.findFirst({
    where: {
      id: categoryId,
      businessId,
    },
    select: {
      id: true,
    },
  });

  if (!existingCategory) {
    throw new NotFoundException(
      'Category not found in this business.',
    );
  }

  const data: {
    name?: string;
    description?: string | null;
  } = {};

  if (dto.name !== undefined) {
    const name = dto.name.trim();

    if (!name) {
      throw new BadRequestException(
        'Category name cannot be empty.',
      );
    }

    data.name = name;
  }

  if (dto.description !== undefined) {
    data.description = dto.description.trim() || null;
  }

  try {
    const category = await this.prisma.category.update({
      where: {
        id: existingCategory.id,
      },
      data,
    });

    return {
      message: 'Category updated successfully.',
      category,
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'A category with this name already exists in this business.',
      );
    }

    throw error;
  }
}

async deleteCategory(
  businessId: string,
  categoryId: string,
) {
  const result = await this.prisma.category.deleteMany({
    where: {
      id: categoryId,
      businessId,
    },
  });

  if (result.count === 0) {
    throw new NotFoundException(
      'Category not found in this business.',
    );
  }

  return {
    message: 'Category deleted successfully.',
  };
}

async createPurchaseOrder(
  businessId: string,
  dto: CreatePurchaseOrderDto,
  userId?: string,
) {
  const result = await this.prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.findFirst({
      where: {
        id: dto.supplierId,
        businessId,
        isActive: true,
      },
      select: { id: true },
    });

    if (!supplier) {
      throw new NotFoundException(
        'Active supplier not found in this business.',
      );
    }

    const productIds = dto.items.map((item) => item.productId);

    if (new Set(productIds).size !== productIds.length) {
      throw new BadRequestException(
        'A product can only appear once in a purchase order.',
      );
    }

    const products = await tx.product.findMany({
      where: {
        businessId,
        isActive: true,
        id: { in: productIds },
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (products.length !== productIds.length) {
      throw new NotFoundException(
        'One or more active products were not found in this business.',
      );
    }

    const productMap = new Map(
      products.map((product) => [product.id, product]),
    );

    let subtotal = new Prisma.Decimal(0);

    const items = dto.items.map((item) => {
      const product = productMap.get(item.productId)!;
      const quantity = new Prisma.Decimal(item.quantity);
      const unitCost = new Prisma.Decimal(item.unitCost);
      const total = quantity.mul(unitCost).toDecimalPlaces(2);

      subtotal = subtotal.plus(total);

      return {
          description: item.description?.trim() || product.name,
          quantity,
          receivedQuantity: new Prisma.Decimal(0),
          unitCost,
          total,
          product: {
            connect: {
              businessId_id: {
                businessId,
                id: item.productId,
              },
    },
  },
};
    });

    const tax = new Prisma.Decimal(dto.tax ?? 0);
    const discount = new Prisma.Decimal(dto.discount ?? 0);

    if (discount.greaterThan(subtotal.plus(tax))) {
      throw new BadRequestException(
        'Discount cannot exceed subtotal plus tax.',
      );
    }

    const total = subtotal.plus(tax).minus(discount);

    const orderNumber =
      `PO-${Date.now()}-${randomBytes(3).toString('hex').toUpperCase()}`;

    const purchaseOrder = await tx.purchaseOrder.create({
  data: {
    orderNumber,
    orderDate: dto.orderDate
      ? new Date(dto.orderDate)
      : new Date(),
    expectedDate: dto.expectedDate
      ? new Date(dto.expectedDate)
      : null,
    subtotal,
    tax,
    discount,
    total,
    notes: dto.notes?.trim() || null,
    business: {
      connect: {
        id: businessId,
      },
    },
    supplier: {
      connect: {
        businessId_id: {
          businessId,
          id: dto.supplierId,
        },
      },
    },
    items: {
      create: items,
    },
  },
  include: {
    supplier: true,
    items: {
      include: {
        product: true,
      },
    },
  },
});

    return {
      message: 'Purchase order created successfully.',
      purchaseOrder,
    };
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'CREATE', 'PURCHASE_ORDER',
      result.purchaseOrder.id,
      `Created purchase order ${result.purchaseOrder.orderNumber}.`,
      {
        orderNumber: result.purchaseOrder.orderNumber,
        supplierId: result.purchaseOrder.supplierId,
        total: result.purchaseOrder.total.toString(),
        status: result.purchaseOrder.status,
      },
    );
  }

  return result;
}

async findPurchaseOrders(businessId: string) {
  return this.prisma.purchaseOrder.findMany({
    where: { businessId },
    include: {
      supplier: true,
      items: {
        include: {
          product: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
}

async findPurchaseOrder(
  businessId: string,
  purchaseOrderId: string,
) {
  const purchaseOrder = await this.prisma.purchaseOrder.findFirst({
    where: {
      id: purchaseOrderId,
      businessId,
    },
    include: {
      supplier: true,
      items: {
        include: {
          product: true,
        },
      },
    },
  });

  if (!purchaseOrder) {
    throw new NotFoundException(
      'Purchase order not found in this business.',
    );
  }

  return purchaseOrder;
}

async updatePurchaseOrder(
  businessId: string,
  purchaseOrderId: string,
  dto: UpdatePurchaseOrderDto,
  userId?: string,
) {
  const result = await this.prisma.$transaction(async (tx) => {
    const existing = await tx.purchaseOrder.findFirst({
      where: {
        id: purchaseOrderId,
        businessId,
      },
      include: { items: true },
    });

    if (!existing) {
      throw new NotFoundException(
        'Purchase order not found in this business.',
      );
    }

    if (existing.status !== 'DRAFT') {
      throw new BadRequestException(
        'Only draft purchase orders can be updated.',
      );
    }

    if (dto.supplierId !== undefined) {
      const supplier = await tx.supplier.findFirst({
        where: {
          id: dto.supplierId,
          businessId,
          isActive: true,
        },
        select: { id: true },
      });

      if (!supplier) {
        throw new NotFoundException(
          'Active supplier not found in this business.',
        );
      }
    }

    let subtotal = existing.subtotal;
    let itemsData:
      | {
          productId: string;
          description: string;
          quantity: Prisma.Decimal;
          unitCost: Prisma.Decimal;
          total: Prisma.Decimal;
        }[]
      | undefined;

    if (dto.items !== undefined) {
      const productIds = dto.items.map((item) => item.productId);

      if (new Set(productIds).size !== productIds.length) {
        throw new BadRequestException(
          'A product can only appear once in a purchase order.',
        );
      }

      const products = await tx.product.findMany({
        where: {
          businessId,
          isActive: true,
          id: { in: productIds },
        },
        select: { id: true, name: true },
      });

      if (products.length !== productIds.length) {
        throw new NotFoundException(
          'One or more active products were not found in this business.',
        );
      }

      const productMap = new Map(
        products.map((product) => [product.id, product]),
      );

      subtotal = new Prisma.Decimal(0);

      itemsData = dto.items.map((item) => {
        const product = productMap.get(item.productId)!;
        const quantity = new Prisma.Decimal(item.quantity);
        const unitCost = new Prisma.Decimal(item.unitCost);
        const total = quantity.mul(unitCost).toDecimalPlaces(2);

        subtotal = subtotal.plus(total);

        return {
          productId: item.productId,
          description: item.description?.trim() || product.name,
          quantity,
          unitCost,
          total,
        };
      });
    }

    const tax = dto.tax !== undefined
      ? new Prisma.Decimal(dto.tax)
      : existing.tax;

    const discount = dto.discount !== undefined
      ? new Prisma.Decimal(dto.discount)
      : existing.discount;

    if (discount.greaterThan(subtotal.plus(tax))) {
      throw new BadRequestException(
        'Discount cannot exceed subtotal plus tax.',
      );
    }

    const total = subtotal.plus(tax).minus(discount);

    if (itemsData !== undefined) {
      await tx.purchaseOrderItem.deleteMany({
        where: {
          businessId,
          purchaseOrderId,
        },
      });

      await tx.purchaseOrderItem.createMany({
        data: itemsData.map((item) => ({
          ...item,
          businessId,
          purchaseOrderId,
          receivedQuantity: new Prisma.Decimal(0),
        })),
      });
    }

    const purchaseOrder = await tx.purchaseOrder.update({
      where: {
        businessId_id: {
          businessId,
          id: existing.id,
        },
      },
      data: {
        ...(dto.supplierId !== undefined && {
          supplierId: dto.supplierId,
        }),
        ...(dto.orderDate !== undefined && {
          orderDate: new Date(dto.orderDate),
        }),
        ...(dto.expectedDate !== undefined && {
          expectedDate: new Date(dto.expectedDate),
        }),
        ...(dto.notes !== undefined && {
          notes: dto.notes.trim() || null,
        }),
        subtotal,
        tax,
        discount,
        total,
      },
      include: {
        supplier: true,
        items: {
          include: { product: true },
        },
      },
    });

    return {
      message: 'Purchase order updated successfully.',
      purchaseOrder,
    };
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'UPDATE', 'PURCHASE_ORDER',
      result.purchaseOrder.id,
      `Updated purchase order ${result.purchaseOrder.orderNumber}.`,
      {
        orderNumber: result.purchaseOrder.orderNumber,
        supplierId: result.purchaseOrder.supplierId,
        total: result.purchaseOrder.total.toString(),
        status: result.purchaseOrder.status,
      },
    );
  }

  return result;
}

async orderPurchaseOrder(
  businessId: string,
  purchaseOrderId: string,
  userId?: string,
) {
  const existing = await this.prisma.purchaseOrder.findFirst({
    where: {
      id: purchaseOrderId,
      businessId,
    },
    select: {
      id: true,
      status: true,
    },
  });

  if (!existing) {
    throw new NotFoundException(
      'Purchase order not found in this business.',
    );
  }

  if (existing.status !== 'DRAFT') {
    throw new BadRequestException(
      'Only draft purchase orders can be marked as ordered.',
    );
  }

  const purchaseOrder = await this.prisma.purchaseOrder.update({
    where: {
        businessId_id: {
          businessId,
          id: existing.id,
        },
      },
    data: { status: 'ORDERED' },
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'ORDER', 'PURCHASE_ORDER',
      purchaseOrder.id,
      `Marked purchase order ${purchaseOrder.orderNumber} as ordered.`,
      { status: 'ORDERED' },
      { status: existing.status },
    );
  }

  return {
    message: 'Purchase order marked as ordered.',
    purchaseOrder,
  };
}

async cancelPurchaseOrder(
  businessId: string,
  purchaseOrderId: string,
  userId?: string,
) {
  const existing = await this.prisma.purchaseOrder.findFirst({
    where: {
      id: purchaseOrderId,
      businessId,
    },
    include: {
      items: {
        select: { receivedQuantity: true },
      },
    },
  });

  if (!existing) {
    throw new NotFoundException(
      'Purchase order not found in this business.',
    );
  }

  if (!['DRAFT', 'ORDERED'].includes(existing.status)) {
    throw new BadRequestException(
      'Only draft or ordered purchase orders can be cancelled.',
    );
  }

  const hasReceivedStock = existing.items.some(
    (item) => item.receivedQuantity.greaterThan(0),
  );

  if (hasReceivedStock) {
    throw new BadRequestException(
      'Purchase orders with received stock cannot be cancelled.',
    );
  }

  const purchaseOrder = await this.prisma.purchaseOrder.update({
    where: {
        businessId_id: {
          businessId,
          id: existing.id,
        },
      },
    data: { status: 'CANCELLED' },
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'CANCEL', 'PURCHASE_ORDER',
      purchaseOrder.id,
      `Cancelled purchase order ${purchaseOrder.orderNumber}.`,
      { status: 'CANCELLED' },
      { status: existing.status },
    );
  }

  return {
    message: 'Purchase order cancelled successfully.',
    purchaseOrder,
  };
}

async receivePurchaseOrder(
  businessId: string,
  purchaseOrderId: string,
  dto: ReceivePurchaseOrderDto,
  userId?: string,
) {
  const result = await this.prisma.$transaction(async (tx) => {
    const purchaseOrder = await tx.purchaseOrder.findFirst({
      where: {
        id: purchaseOrderId,
        businessId,
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!purchaseOrder) {
      throw new NotFoundException('Purchase order not found.');
    }

    if (
      !['ORDERED', 'PARTIALLY_RECEIVED'].includes(
        purchaseOrder.status,
      )
    ) {
      throw new BadRequestException(
        'Only ordered or partially received purchase orders can receive stock.',
      );
    }

    const location = await tx.stockLocation.findFirst({
      where: {
        id: dto.locationId,
        businessId,
        isActive: true,
      },
    });

    if (!location) {
      throw new NotFoundException(
        'Active stock location not found in this business.',
      );
    }

    const itemIds = dto.items.map((item) => item.purchaseOrderItemId);

    if (new Set(itemIds).size !== itemIds.length) {
      throw new BadRequestException(
        'A purchase order item can only appear once per receipt.',
      );
    }

    for (const receivedItem of dto.items) {
      const orderItem = purchaseOrder.items.find(
        (item) =>
          item.id === receivedItem.purchaseOrderItemId,
      );

      if (!orderItem) {
        throw new NotFoundException(
          'Purchase order item not found.',
        );
      }

      if (!orderItem.product.isActive) {
        throw new BadRequestException(
          `Product ${orderItem.product.name} is inactive.`,
        );
      }

      const quantity = new Prisma.Decimal(receivedItem.quantity);
      const remaining = orderItem.quantity.sub(
        orderItem.receivedQuantity,
      );

      if (quantity.lte(0) || quantity.gt(remaining)) {
        throw new BadRequestException(
          `Received quantity exceeds the remaining quantity for ${orderItem.product.name}.`,
        );
      }

      const updateResult = await tx.purchaseOrderItem.updateMany({
        where: {
          id: orderItem.id,
          businessId,
          purchaseOrderId,
          receivedQuantity: {
            lte: orderItem.quantity.sub(quantity),
          },
        },
        data: {
          receivedQuantity: {
            increment: quantity,
          },
        },
      });

      if (updateResult.count !== 1) {
        throw new BadRequestException(
          `Could not receive ${orderItem.product.name}. Please refresh and try again.`,
        );
      }

      await tx.productStock.upsert({
        where: {
          businessId_productId_locationId: {
            businessId,
            productId: orderItem.productId,
            locationId: dto.locationId,
          },
        },
        create: {
          businessId,
          productId: orderItem.productId,
          locationId: dto.locationId,
          quantity,
        },
        update: {
          quantity: {
            increment: quantity,
          },
        },
      });

      await tx.stockMovement.create({
        data: {
          businessId,
          productId: orderItem.productId,
          type: 'RECEIPT',
          quantity,
          toLocationId: dto.locationId,
          reference: purchaseOrder.orderNumber,
          note: `Received against purchase order ${purchaseOrder.orderNumber}.`,
        },
      });
    }

    const updatedItems = await tx.purchaseOrderItem.findMany({
      where: {
        businessId,
        purchaseOrderId,
      },
    });

    const fullyReceived = updatedItems.every((item) =>
      item.receivedQuantity.gte(item.quantity),
    );

    return tx.purchaseOrder.update({
      where: {
        businessId_id: {
          businessId,
          id: purchaseOrderId,
        },
      },
      data: {
        status: fullyReceived ? 'RECEIVED' : 'PARTIALLY_RECEIVED',
      },
      include: {
        supplier: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'RECEIVE', 'PURCHASE_ORDER',
      result.id,
      `Received stock for purchase order ${result.orderNumber}.`,
      {
        orderNumber: result.orderNumber,
        status: result.status,
        locationId: dto.locationId,
        receivedItems: dto.items.length,
      },
    );
  }

  return result;
}

// EXPENSE CATEGORIES

async createExpenseCategory(
  businessId: string,
  dto: CreateExpenseCategoryDto,
  userId?: string,
) {
  const name = dto.name.trim();

  if (!name) {
    throw new BadRequestException('Category name cannot be empty.');
  }

  const category = await this.prisma.expenseCategory.create({
    data: {
      businessId,
      name,
      description: dto.description?.trim() || null,
    },
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'CREATE', 'EXPENSE_CATEGORY',
      category.id,
      `Created expense category ${category.name}.`,
      { name: category.name, description: category.description ?? '' },
    );
  }

  return {
    message: 'Expense category created successfully.',
    category,
  };
}

async findExpenseCategories(businessId: string) {
  return this.prisma.expenseCategory.findMany({
    where: { businessId },
    include: {
      _count: { select: { expenses: true } },
    },
    orderBy: { name: 'asc' },
  });
}

async findExpenseCategory(
  businessId: string,
  categoryId: string,
) {
  const category = await this.prisma.expenseCategory.findFirst({
    where: { id: categoryId, businessId },
    include: {
      _count: { select: { expenses: true } },
    },
  });

  if (!category) {
    throw new NotFoundException('Expense category not found.');
  }

  return category;
}

async updateExpenseCategory(
  businessId: string,
  categoryId: string,
  dto: UpdateExpenseCategoryDto,
  userId?: string,
) {
  const existing = await this.prisma.expenseCategory.findFirst({
    where: { id: categoryId, businessId },
    select: { id: true },
  });

  if (!existing) {
    throw new NotFoundException('Expense category not found.');
  }

  const data: {
    name?: string;
    description?: string | null;
  } = {};

  if (dto.name !== undefined) {
    const name = dto.name.trim();

    if (!name) {
      throw new BadRequestException('Category name cannot be empty.');
    }

    data.name = name;
  }

  if (dto.description !== undefined) {
    data.description = dto.description.trim() || null;
  }

  const category = await this.prisma.expenseCategory.update({
    where: {
      businessId_id: {
        businessId,
        id: existing.id,
      },
    },
    data,
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'UPDATE', 'EXPENSE_CATEGORY',
      category.id,
      `Updated expense category ${category.name}.`,
      { name: category.name, description: category.description ?? '' },
    );
  }

  return {
    message: 'Expense category updated successfully.',
    category,
  };
}

async deleteExpenseCategory(
  businessId: string,
  categoryId: string,
  userId?: string,
) {
  const category = await this.prisma.expenseCategory.findFirst({
    where: { id: categoryId, businessId },
    select: {
      id: true,
      _count: { select: { expenses: true } },
    },
  });

  if (!category) {
    throw new NotFoundException('Expense category not found.');
  }

  if (category._count.expenses > 0) {
    throw new ConflictException(
      'Category cannot be deleted because expenses reference it.',
    );
  }

  await this.prisma.expenseCategory.delete({
    where: {
      businessId_id: {
        businessId,
        id: category.id,
      },
    },
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'DELETE', 'EXPENSE_CATEGORY',
      category.id,
      'Deleted an expense category.',
      undefined,
      { categoryId: category.id },
    );
  }

  return { message: 'Expense category deleted successfully.' };
}

// EXPENSES

async createExpense(
  businessId: string,
  dto: CreateExpenseDto,
  userId?: string,
) {
  const category = await this.prisma.expenseCategory.findFirst({
    where: { id: dto.categoryId, businessId },
    select: { id: true },
  });

  if (!category) {
    throw new NotFoundException('Expense category not found.');
  }

  const description = dto.description.trim();

  if (!description) {
    throw new BadRequestException('Expense description cannot be empty.');
  }

  const expense = await this.prisma.expense.create({
    data: {
      businessId,
      categoryId: category.id,
      description,
      amount: new Prisma.Decimal(dto.amount),
      method: dto.method,
      reference: dto.reference?.trim() || null,
      payee: dto.payee?.trim() || null,
      expenseDate: dto.expenseDate
        ? new Date(dto.expenseDate)
        : new Date(),
      notes: dto.notes?.trim() || null,
    },
    include: { category: true },
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'CREATE', 'EXPENSE',
      expense.id,
      `Recorded expense: ${expense.description}.`,
      {
        categoryId: expense.categoryId,
        description: expense.description,
        amount: expense.amount.toString(),
        method: expense.method,
        expenseDate: expense.expenseDate.toISOString(),
      },
    );
  }

  return {
    message: 'Expense recorded successfully.',
    expense,
  };
}

async findExpenses(
  businessId: string,
  filters: {
    categoryId?: string;
    method?: PaymentMethod;
    fromDate?: string;
    toDate?: string;
  } = {},
) {
  const expenseDate: Prisma.DateTimeFilter = {};

  if (filters.fromDate) {
    expenseDate.gte = new Date(filters.fromDate);
  }

  if (filters.toDate) {
    expenseDate.lte = new Date(filters.toDate);
  }

  return this.prisma.expense.findMany({
    where: {
      businessId,
      ...(filters.categoryId && { categoryId: filters.categoryId }),
      ...(filters.method && { method: filters.method }),
      ...(Object.keys(expenseDate).length > 0 && { expenseDate }),
    },
    include: { category: true },
    orderBy: { expenseDate: 'desc' },
  });
}

async findExpense(
  businessId: string,
  expenseId: string,
) {
  const expense = await this.prisma.expense.findFirst({
    where: { id: expenseId, businessId },
    include: { category: true },
  });

  if (!expense) {
    throw new NotFoundException('Expense not found.');
  }

  return expense;
}

async updateExpense(
  businessId: string,
  expenseId: string,
  dto: UpdateExpenseDto,
  userId?: string,
) {
  const existing = await this.prisma.expense.findFirst({
    where: { id: expenseId, businessId },
    select: { id: true },
  });

  if (!existing) {
    throw new NotFoundException('Expense not found.');
  }

  if (dto.categoryId) {
    const category = await this.prisma.expenseCategory.findFirst({
      where: { id: dto.categoryId, businessId },
      select: { id: true },
    });

    if (!category) {
      throw new NotFoundException('Expense category not found.');
    }
  }

  const data: Prisma.ExpenseUpdateInput = {};

  if (dto.categoryId !== undefined) {
    data.category = {
      connect: {
        businessId_id: {
          businessId,
          id: dto.categoryId,
        },
      },
    };
  }

  if (dto.description !== undefined) {
    const description = dto.description.trim();

    if (!description) {
      throw new BadRequestException(
        'Expense description cannot be empty.',
      );
    }

    data.description = description;
  }

  if (dto.amount !== undefined) {
    data.amount = new Prisma.Decimal(dto.amount);
  }

  if (dto.method !== undefined) data.method = dto.method;
  if (dto.reference !== undefined) data.reference = dto.reference.trim() || null;
  if (dto.payee !== undefined) data.payee = dto.payee.trim() || null;
  if (dto.notes !== undefined) data.notes = dto.notes.trim() || null;

  if (dto.expenseDate !== undefined) {
    data.expenseDate = new Date(dto.expenseDate);
  }

  const expense = await this.prisma.expense.update({
    where: {
      businessId_id: {
        businessId,
        id: existing.id,
      },
    },
    data,
    include: { category: true },
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'UPDATE', 'EXPENSE',
      expense.id,
      `Updated expense: ${expense.description}.`,
      {
        categoryId: expense.categoryId,
        description: expense.description,
        amount: expense.amount.toString(),
        method: expense.method,
        expenseDate: expense.expenseDate.toISOString(),
      },
    );
  }

  return {
    message: 'Expense updated successfully.',
    expense,
  };
}

async deleteExpense(
  businessId: string,
  expenseId: string,
  userId?: string,
) {
  const expense = await this.prisma.expense.findFirst({
    where: { id: expenseId, businessId },
    select: { id: true },
  });

  if (!expense) {
    throw new NotFoundException('Expense not found.');
  }

  await this.prisma.expense.delete({
    where: {
      businessId_id: {
        businessId,
        id: expense.id,
      },
    },
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'DELETE', 'EXPENSE',
      expense.id,
      'Deleted an expense record.',
      undefined,
      { expenseId: expense.id },
    );
  }

  return { message: 'Expense deleted successfully.' };
}


async getDashboard(businessId: string) {
  const now = new Date();

  const startOfMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );

  const monthPeriods = Array.from({ length: 6 }, (_, index) => {
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + index, 1),
    );

    const nextMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 4 + index, 1),
    );

    return {
      start: monthStart,
      end: nextMonth,
      label: new Intl.DateTimeFormat('en', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(monthStart),
    };
  });

  const [
    totalSales,
    monthlySales,
    monthlyRevenueHistory,
    recentSales,
    outstandingInvoices,
    outstandingInvoiceTotals,
    outstandingPaymentTotals,
    lowStock,
    recentStockMovements,
  ] = await Promise.all([
    this.prisma.sale.aggregate({
      where: {
        businessId,
        status: SaleStatus.COMPLETED,
      },
      _sum: { total: true },
      _count: { id: true },
    }),

    this.prisma.sale.aggregate({
      where: {
        businessId,
        status: SaleStatus.COMPLETED,
        completedAt: { gte: startOfMonth },
      },
      _sum: { total: true },
      _count: { id: true },
    }),

    Promise.all(
      monthPeriods.map((period) =>
        this.prisma.sale.aggregate({
          where: {
            businessId,
            status: SaleStatus.COMPLETED,
            completedAt: {
              gte: period.start,
              lt: period.end,
            },
          },
          _sum: { total: true },
          _count: { id: true },
        }),
      ),
    ),

    this.prisma.sale.findMany({
      where: {
        businessId,
        status: SaleStatus.COMPLETED,
      },
      include: { customer: true },
      orderBy: { completedAt: 'desc' },
      take: 5,
    }),

    this.prisma.invoice.findMany({
      where: {
        businessId,
        status: {
          in: [
            InvoiceStatus.ISSUED,
            InvoiceStatus.PARTIALLY_PAID,
            InvoiceStatus.OVERDUE,
          ],
        },
      },
      include: {
        customer: true,
        payments: {
          select: { amount: true },
        },
      },
      orderBy: { dueDate: 'asc' },
      take: 5,
    }),

    this.prisma.invoice.aggregate({
      where: {
        businessId,
        status: {
          in: [
            InvoiceStatus.ISSUED,
            InvoiceStatus.PARTIALLY_PAID,
            InvoiceStatus.OVERDUE,
          ],
        },
      },
      _sum: { total: true },
      _count: { id: true },
    }),

    this.prisma.payment.aggregate({
      where: {
        businessId,
        invoice: {
          is: {
            businessId,
            status: {
              in: [
                InvoiceStatus.ISSUED,
                InvoiceStatus.PARTIALLY_PAID,
                InvoiceStatus.OVERDUE,
              ],
            },
          },
        },
      },
      _sum: { amount: true },
    }),

    this.findLowStockProducts(businessId),

    this.prisma.stockMovement.findMany({
      where: { businessId },
      include: { product: true },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
  ]);

  const revenueHistory = monthlyRevenueHistory.map((item, index) => ({
    month: monthPeriods[index].label,
    revenue: item._sum.total ?? new Prisma.Decimal(0),
    salesCount: item._count.id,
  }));

  const outstandingItems = outstandingInvoices.map((invoice) => {
    const paidAmount = invoice.payments.reduce(
      (sum, payment) => sum.add(payment.amount),
      new Prisma.Decimal(0),
    );

    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      customer: invoice.customer,
      status: invoice.status,
      total: invoice.total,
      paidAmount,
      outstandingBalance: new Prisma.Decimal(invoice.total).sub(
        paidAmount,
      ),
      dueDate: invoice.dueDate,
    };
  });

  const outstandingTotal = new Prisma.Decimal(
    outstandingInvoiceTotals._sum.total ?? 0,
  ).sub(
    outstandingPaymentTotals._sum.amount ?? 0,
  );

  return {
    summary: {
      totalRevenue: totalSales._sum.total ?? new Prisma.Decimal(0),
      totalCompletedSales: totalSales._count.id,
      monthlyRevenue: monthlySales._sum.total ?? new Prisma.Decimal(0),
      monthlySalesCount: monthlySales._count.id,
      outstandingInvoiceTotal: outstandingTotal,
      outstandingInvoiceCount: outstandingInvoiceTotals._count.id,
      lowStockCount: lowStock.total,
    },
    recentSales,
    monthlyRevenueHistory: revenueHistory,
    outstandingInvoices: outstandingItems,
    lowStockProducts: lowStock.products.slice(0, 5),
    recentStockMovements,
  };
}

async getFinancialSummary(
  businessId: string,
  dto: GetFinancialReportDto,
) {
  const fromDate = dto.fromDate ? new Date(dto.fromDate) : undefined;
  const toDate = dto.toDate ? new Date(dto.toDate) : undefined;

if (toDate && /^\d{4}-\d{2}-\d{2}$/.test(dto.toDate!)) {
  toDate.setUTCHours(23, 59, 59, 999);
}

  if (
    fromDate &&
    toDate &&
    fromDate.getTime() > toDate.getTime()
  ) {
    throw new BadRequestException(
      'fromDate cannot be later than toDate.',
    );
  }

  const completedAt: Prisma.DateTimeFilter = {};
  const paidAt: Prisma.DateTimeFilter = {};
  const expenseDate: Prisma.DateTimeFilter = {};
  const issueDate: Prisma.DateTimeFilter = {};
  const orderDate: Prisma.DateTimeFilter = {};

  if (fromDate) {
    completedAt.gte = fromDate;
    paidAt.gte = fromDate;
    expenseDate.gte = fromDate;
    issueDate.gte = fromDate;
    orderDate.gte = fromDate;
  }

  if (toDate) {
    completedAt.lte = toDate;
    paidAt.lte = toDate;
    expenseDate.lte = toDate;
    issueDate.lte = toDate;
    orderDate.lte = toDate;
  }

  const dateFilter = (filter: Prisma.DateTimeFilter) =>
    Object.keys(filter).length > 0 ? filter : undefined;

  const [
    sales,
    payments,
    expenses,
    invoices,
    purchaseOrders,
  ] = await Promise.all([
    this.prisma.sale.aggregate({
      where: {
        businessId,
        status: SaleStatus.COMPLETED,
        ...(dateFilter(completedAt) && {
          completedAt: dateFilter(completedAt),
        }),
      },
      _sum: { total: true },
      _count: { id: true },
    }),

    this.prisma.payment.aggregate({
      where: {
        businessId,
        ...(dateFilter(paidAt) && {
          paidAt: dateFilter(paidAt),
        }),
      },
      _sum: { amount: true },
      _count: { id: true },
    }),

    this.prisma.expense.aggregate({
      where: {
        businessId,
        ...(dateFilter(expenseDate) && {
          expenseDate: dateFilter(expenseDate),
        }),
      },
      _sum: { amount: true },
      _count: { id: true },
    }),

    this.prisma.invoice.findMany({
      where: {
        businessId,
        status: {
          in: [
            InvoiceStatus.ISSUED,
            InvoiceStatus.PARTIALLY_PAID,
            InvoiceStatus.OVERDUE,
          ],
        },
        ...(dateFilter(issueDate) && {
          issueDate: dateFilter(issueDate),
        }),
      },
      select: {
        total: true,
        payments: {
          select: { amount: true },
        },
      },
    }),

    this.prisma.purchaseOrder.groupBy({
      by: ['status'],
      where: {
        businessId,
        status: {
          in: [
            'RECEIVED',
            'ORDERED',
            'PARTIALLY_RECEIVED',
          ],
        },
        ...(dateFilter(orderDate) && {
          orderDate: dateFilter(orderDate),
        }),
      },
      _sum: { total: true },
    }),
  ]);

  const zero = new Prisma.Decimal(0);

  const revenue = sales._sum.total ?? zero;
  const collected = payments._sum.amount ?? zero;
  const expenseTotal = expenses._sum.amount ?? zero;

  const outstanding = invoices.reduce((sum, invoice) => {
    const paid = invoice.payments.reduce(
      (paymentSum, payment) => paymentSum.add(payment.amount),
      zero,
    );

    const balance = new Prisma.Decimal(invoice.total).sub(paid);

    return sum.add(balance.greaterThan(zero) ? balance : zero);
  }, zero);

  const receivedPurchases = purchaseOrders
    .filter((item) => item.status === 'RECEIVED')
    .reduce(
      (sum, item) => sum.add(item._sum.total ?? zero),
      zero,
    );

  const pendingPurchases = purchaseOrders
    .filter((item) =>
      ['ORDERED', 'PARTIALLY_RECEIVED'].includes(item.status),
    )
    .reduce(
      (sum, item) => sum.add(item._sum.total ?? zero),
      zero,
    );

  return {
    period: {
      fromDate: dto.fromDate ?? null,
      toDate: dto.toDate ?? null,
    },
    sales: {
      revenue,
      completedCount: sales._count.id,
    },
    payments: {
      collected,
      paymentCount: payments._count.id,
    },
    expenses: {
      total: expenseTotal,
      expenseCount: expenses._count.id,
    },
    estimatedOperatingProfit: revenue.sub(expenseTotal),
    invoices: {
      outstandingBalance: outstanding,
      outstandingCount: invoices.length,
    },
    purchases: {
      receivedTotal: receivedPurchases,
      pendingTotal: pendingPurchases,
    },
  };
}

async getExpenseSummary(
  businessId: string,
  fromDate?: string,
  toDate?: string,
) {
  const expenseDate: Prisma.DateTimeFilter = {};

  if (fromDate) expenseDate.gte = new Date(fromDate);

  if (toDate) {
    const endDate = new Date(toDate);

    if (/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
      endDate.setUTCHours(23, 59, 59, 999);
    }

    expenseDate.lte = endDate;
  }

  const where: Prisma.ExpenseWhereInput = {
    businessId,
    ...(Object.keys(expenseDate).length > 0 && { expenseDate }),
  };

  const [aggregate, byCategory] = await Promise.all([
    this.prisma.expense.aggregate({
      where,
      _sum: { amount: true },
      _count: { id: true },
    }),
    this.prisma.expense.groupBy({
      by: ['categoryId'],
      where,
      _sum: { amount: true },
      _count: { id: true },
    }),
  ]);

  const categories = await this.prisma.expenseCategory.findMany({
    where: {
      businessId,
      id: { in: byCategory.map((item) => item.categoryId) },
    },
    select: { id: true, name: true },
  });

  return {
    totalAmount: aggregate._sum.amount ?? new Prisma.Decimal(0),
    expenseCount: aggregate._count.id,
    byCategory: byCategory.map((item) => ({
      category: categories.find((category) => category.id === item.categoryId),
      totalAmount: item._sum.amount ?? new Prisma.Decimal(0),
      expenseCount: item._count.id,
    })),
  };
}

async createSupplier(
  businessId: string,
  dto: CreateSupplierDto,
  userId?: string,
) {
  const name = dto.name.trim();

  if (!name) {
    throw new BadRequestException('Supplier name cannot be empty.');
  }

  const supplier = await this.prisma.supplier.create({
    data: {
      businessId,
      name,
      email: dto.email?.trim().toLowerCase() || null,
      phone: dto.phone?.trim() || null,
      address: dto.address?.trim() || null,
      taxPin: dto.taxPin?.trim() || null,
      notes: dto.notes?.trim() || null,
    },
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'CREATE', 'SUPPLIER', supplier.id,
      `Created supplier ${supplier.name}.`,
      {
        name: supplier.name,
        email: supplier.email,
        phone: supplier.phone,
        address: supplier.address,
        taxPin: supplier.taxPin,
      },
    );
  }

  return {
    message: 'Supplier created successfully.',
    supplier,
  };
}

async findSuppliers(businessId: string) {
  return this.prisma.supplier.findMany({
    where: { businessId },
    orderBy: { createdAt: 'desc' },
  });
}

async findSupplier(
  businessId: string,
  supplierId: string,
) {
  const supplier = await this.prisma.supplier.findFirst({
    where: {
      id: supplierId,
      businessId,
    },
  });

  if (!supplier) {
    throw new NotFoundException(
      'Supplier not found in this business.',
    );
  }

  return supplier;
}

async updateSupplier(
  businessId: string,
  supplierId: string,
  dto: UpdateSupplierDto,
  userId?: string,
) {
  const existing = await this.prisma.supplier.findFirst({
    where: { id: supplierId, businessId },
  });

  if (!existing) {
    throw new NotFoundException('Supplier not found in this business.');
  }

  const data: {
    name?: string;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    taxPin?: string | null;
    notes?: string | null;
    isActive?: boolean;
  } = {};

  if (dto.name !== undefined) {
    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException('Supplier name cannot be empty.');
    }
    data.name = name;
  }

  if (dto.email !== undefined) data.email = dto.email.trim().toLowerCase() || null;
  if (dto.phone !== undefined) data.phone = dto.phone.trim() || null;
  if (dto.address !== undefined) data.address = dto.address.trim() || null;
  if (dto.taxPin !== undefined) data.taxPin = dto.taxPin.trim() || null;
  if (dto.notes !== undefined) data.notes = dto.notes.trim() || null;
  if (dto.isActive !== undefined) data.isActive = dto.isActive;

  const supplier = await this.prisma.supplier.update({
    where: {
      businessId_id: {
        businessId,
        id: existing.id,
      },
    },
    data,
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'UPDATE', 'SUPPLIER', supplier.id,
      `Updated supplier ${supplier.name}.`,
      {
        name: supplier.name,
        email: supplier.email,
        phone: supplier.phone,
        address: supplier.address,
        taxPin: supplier.taxPin,
        isActive: supplier.isActive,
      },
      {
        name: existing.name,
        email: existing.email,
        phone: existing.phone,
        address: existing.address,
        taxPin: existing.taxPin,
        isActive: existing.isActive,
      },
    );
  }

  return {
    message: 'Supplier updated successfully.',
    supplier,
  };
}

async deleteSupplier(
  businessId: string,
  supplierId: string,
  userId?: string,
) {
  const supplier = await this.prisma.supplier.findFirst({
    where: { id: supplierId, businessId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      address: true,
      taxPin: true,
      _count: { select: { purchaseOrders: true } },
    },
  });

  if (!supplier) {
    throw new NotFoundException('Supplier not found in this business.');
  }

  if (supplier._count.purchaseOrders > 0) {
    throw new ConflictException(
      'Supplier cannot be deleted because purchase orders reference it. Deactivate the supplier instead.',
    );
  }

  await this.prisma.supplier.delete({
    where: {
      businessId_id: {
        businessId,
        id: supplier.id,
      },
    },
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'DELETE', 'SUPPLIER', supplier.id,
      `Deleted supplier ${supplier.name}.`,
      undefined,
      {
        name: supplier.name,
        email: supplier.email,
        phone: supplier.phone,
        address: supplier.address,
        taxPin: supplier.taxPin,
      },
    );
  }

  return {
    message: 'Supplier deleted successfully.',
  };
}

async createCustomer(
  businessId: string,
  dto: CreateCustomerDto,
  userId?: string,
) {
  const name = dto.name.trim();

  if (!name) {
    throw new BadRequestException('Customer name cannot be empty.');
  }

  const customer = await this.prisma.customer.create({
    data: {
      businessId,
      name,
      email: dto.email?.trim().toLowerCase() || null,
      phone: dto.phone?.trim() || null,
      address: dto.address?.trim() || null,
    },
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'CREATE', 'CUSTOMER', customer.id,
      `Created customer ${customer.name}.`,
      {
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        address: customer.address,
      },
    );
  }

  return {
    message: 'Customer created successfully.',
    customer,
  };
}

async findCustomers(businessId: string) {
  return this.prisma.customer.findMany({
    where: {
      businessId,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
}

async findCustomer(
  businessId: string,
  customerId: string,
) {
  const customer = await this.prisma.customer.findFirst({
    where: {
      id: customerId,
      businessId,
    },
  });

  if (!customer) {
    throw new NotFoundException(
      'Customer not found in this business.',
    );
  }

  return customer;
}

async updateCustomer(
  businessId: string,
  customerId: string,
  dto: UpdateCustomerDto,
  userId?: string,
) {
  const existingCustomer = await this.prisma.customer.findFirst({
    where: { id: customerId, businessId },
    select: { id: true },
  });

  if (!existingCustomer) {
    throw new NotFoundException('Customer not found in this business.');
  }

  const oldCustomer = userId
    ? await this.prisma.customer.findFirst({
        where: { id: customerId, businessId },
      })
    : null;

  const data: {
    name?: string;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
  } = {};

  if (dto.name !== undefined) {
    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException('Customer name cannot be empty.');
    }
    data.name = name;
  }

  if (dto.email !== undefined) data.email = dto.email.trim().toLowerCase() || null;
  if (dto.phone !== undefined) data.phone = dto.phone.trim() || null;
  if (dto.address !== undefined) data.address = dto.address.trim() || null;

  const customer = await this.prisma.customer.update({
    where: {
      businessId_id: {
        businessId,
        id: existingCustomer.id,
      },
    },
    data,
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'UPDATE', 'CUSTOMER', customer.id,
      `Updated customer ${customer.name}.`,
      {
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        address: customer.address,
      },
      {
        name: oldCustomer?.name ?? null,
        email: oldCustomer?.email ?? null,
        phone: oldCustomer?.phone ?? null,
        address: oldCustomer?.address ?? null,
      },
    );
  }

  return {
    message: 'Customer updated successfully.',
    customer,
  };
}

async deleteCustomer(
  businessId: string,
  customerId: string,
  userId?: string,
) {
  const customer = userId
    ? await this.prisma.customer.findFirst({
        where: { id: customerId, businessId },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          address: true,
        },
      })
    : null;

  const [quoteCount, saleCount, invoiceCount] = await Promise.all([
    this.prisma.quote.count({
      where: { businessId, customerId },
    }),
    this.prisma.sale.count({
      where: { businessId, customerId },
    }),
    this.prisma.invoice.count({
      where: { businessId, customerId },
    }),
  ]);

  if (quoteCount > 0 || saleCount > 0 || invoiceCount > 0) {
    throw new ConflictException(
      'This customer cannot be deleted because they are linked to existing quotations, sales, or invoices.',
    );
  }

  const result = await this.prisma.customer.deleteMany({
    where: {
      id: customerId,
      businessId,
    },
  });

  if (result.count === 0) {
    throw new NotFoundException('Customer not found in this business.');
  }

  if (userId && customer) {
    await this.recordAuditLog(
      businessId, userId, 'DELETE', 'CUSTOMER', customer.id,
      `Deleted customer ${customer.name}.`,
      undefined,
      {
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        address: customer.address,
      },
    );
  }

  return {
    message: 'Customer deleted successfully.',
  };
}

async createStockLocation(
  businessId: string,
  dto: CreateStockLocationDto,
  userId?: string,
) {
  const name = dto.name.trim();

  if (!name) {
    throw new BadRequestException(
      'Stock location name cannot be empty.',
    );
  }

  try {
    const location = await this.prisma.stockLocation.create({
      data: {
        businessId,
        name,
        description: dto.description?.trim() || null,
      },
    });

    if (userId) {
      await this.recordAuditLog(
        businessId, userId, 'CREATE', 'STOCK_LOCATION', location.id,
        `Created stock location ${location.name}.`,
        {
          name: location.name,
          description: location.description,
        },
      );
    }

    return {
      message: 'Stock location created successfully.',
      location,
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'A stock location with this name already exists.',
      );
    }

    throw error;
  }
}

async findStockLocations(businessId: string) {
  return this.prisma.stockLocation.findMany({
    where: { businessId },
    orderBy: { createdAt: 'desc' },
  });
}

async findStockLocation(
  businessId: string,
  locationId: string,
) {
  const location = await this.prisma.stockLocation.findFirst({
    where: {
      id: locationId,
      businessId,
    },
  });

  if (!location) {
    throw new NotFoundException(
      'Stock location not found in this business.',
    );
  }

  return location;
}

async updateStockLocation(
  businessId: string,
  locationId: string,
  dto: UpdateStockLocationDto,
  userId?: string,
) {
  const existingLocation = await this.findStockLocation(
    businessId,
    locationId,
  );

  const data: {
    name?: string;
    description?: string | null;
    isActive?: boolean;
  } = {};

  if (dto.name !== undefined) {
    const name = dto.name.trim();

    if (!name) {
      throw new BadRequestException(
        'Stock location name cannot be empty.',
      );
    }

    data.name = name;
  }

  if (dto.description !== undefined) {
    data.description = dto.description.trim() || null;
  }

  if (dto.isActive !== undefined) {
    data.isActive = dto.isActive;
  }

  try {
    const location = await this.prisma.stockLocation.update({
      where: {
        businessId_id: {
          businessId,
          id: existingLocation.id,
        },
      },
      data,
    });

    if (userId) {
      await this.recordAuditLog(
        businessId, userId, 'UPDATE', 'STOCK_LOCATION', location.id,
        `Updated stock location ${location.name}.`,
        {
          name: location.name,
          description: location.description,
          isActive: location.isActive,
        },
        {
          name: existingLocation.name,
          description: existingLocation.description,
          isActive: existingLocation.isActive,
        },
      );
    }

    return {
      message: 'Stock location updated successfully.',
      location,
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'A stock location with this name already exists.',
      );
    }

    throw error;
  }
}

async deleteStockLocation(
  businessId: string,
  locationId: string,
  userId?: string,
) {
  const location = await this.findStockLocation(
    businessId,
    locationId,
  );

  const [stockCount, movementCount] = await Promise.all([
    this.prisma.productStock.count({
      where: {
        businessId,
        locationId,
      },
    }),
    this.prisma.stockMovement.count({
      where: {
        businessId,
        OR: [
          { fromLocationId: locationId },
          { toLocationId: locationId },
        ],
      },
    }),
  ]);

  if (stockCount > 0 || movementCount > 0) {
    throw new ConflictException(
      'This location cannot be deleted because it has stock records or movement history. Deactivate it instead.',
    );
  }

  await this.prisma.stockLocation.delete({
    where: {
      businessId_id: {
        businessId,
        id: location.id,
      },
    },
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'DELETE', 'STOCK_LOCATION', location.id,
      `Deleted stock location ${location.name}.`,
      undefined,
      {
        name: location.name,
        description: location.description,
        isActive: location.isActive,
      },
    );
  }

  return {
    message: 'Stock location deleted successfully.',
  };
}

async receiveStock(
  businessId: string,
  dto: CreateStockReceiptDto,
  userId?: string,
) {
  const result = await this.prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({
      where: {
        id: dto.productId,
        businessId,
        isActive: true,
      },
    });

    if (!product) {
      throw new NotFoundException(
        'Active product not found in this business.',
      );
    }

    const location = await tx.stockLocation.findFirst({
      where: {
        id: dto.locationId,
        businessId,
        isActive: true,
      },
    });

    if (!location) {
      throw new NotFoundException(
        'Active stock location not found in this business.',
      );
    }

    const quantity = new Prisma.Decimal(dto.quantity);

    const stock = await tx.productStock.upsert({
      where: {
        businessId_productId_locationId: {
          businessId,
          productId: dto.productId,
          locationId: dto.locationId,
        },
      },
      create: {
        businessId,
        productId: dto.productId,
        locationId: dto.locationId,
        quantity,
      },
      update: {
        quantity: {
          increment: quantity,
        },
      },
    });

    const movement = await tx.stockMovement.create({
      data: {
        businessId,
        productId: dto.productId,
        type: 'RECEIPT',
        quantity,
        toLocationId: dto.locationId,
        reference: dto.reference?.trim() || null,
        note: dto.note?.trim() || null,
      },
    });

    return {
      message: 'Stock received successfully.',
      stock,
      movement,
    };
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'CREATE', 'STOCK_MOVEMENT',
      result.movement.id, 'Received stock into inventory.',
      {
        type: 'RECEIPT',
        productId: dto.productId,
        locationId: dto.locationId,
        quantity: dto.quantity,
        ...(dto.reference ? { reference: dto.reference } : {}),
      },
    );
  }

  return result;
}

async issueStock(
  businessId: string,
  dto: CreateStockIssueDto,
  userId?: string,
) {
  const result = await this.prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({
      where: {
        id: dto.productId,
        businessId,
        isActive: true,
      },
    });

    if (!product) {
      throw new NotFoundException(
        'Active product not found in this business.',
      );
    }

    const location = await tx.stockLocation.findFirst({
      where: {
        id: dto.locationId,
        businessId,
        isActive: true,
      },
    });

    if (!location) {
      throw new NotFoundException(
        'Active stock location not found in this business.',
      );
    }

    const quantity = new Prisma.Decimal(dto.quantity);

    const result = await tx.productStock.updateMany({
      where: {
        businessId,
        productId: dto.productId,
        locationId: dto.locationId,
        quantity: {
          gte: quantity,
        },
      },
      data: {
        quantity: {
          decrement: quantity,
        },
      },
    });

    if (result.count === 0) {
      throw new BadRequestException(
        'Insufficient stock. The requested quantity is not available.',
      );
    }

    const stock = await tx.productStock.findUnique({
      where: {
        businessId_productId_locationId: {
          businessId,
          productId: dto.productId,
          locationId: dto.locationId,
        },
      },
    });

    const movement = await tx.stockMovement.create({
      data: {
        businessId,
        productId: dto.productId,
        type: 'ISSUE',
        quantity,
        fromLocationId: dto.locationId,
        reference: dto.reference?.trim() || null,
        note: dto.note?.trim() || null,
      },
    });

    return {
      message: 'Stock issued successfully.',
      stock,
      movement,
    };
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'CREATE', 'STOCK_MOVEMENT',
      result.movement.id, 'Issued stock from inventory.',
      {
        type: 'ISSUE',
        productId: dto.productId,
        locationId: dto.locationId,
        quantity: dto.quantity,
        ...(dto.reference ? { reference: dto.reference } : {}),
      },
    );
  }

  return result;
}

async adjustStock(
  businessId: string,
  dto: CreateStockAdjustmentDto,
  userId?: string,
) {
  try {
    const result = await this.prisma.$transaction(
      async (tx) => {
        const product = await tx.product.findFirst({
          where: {
            id: dto.productId,
            businessId,
            isActive: true,
          },
        });

        if (!product) {
          throw new NotFoundException(
            'Active product not found in this business.',
          );
        }

        const location = await tx.stockLocation.findFirst({
          where: {
            id: dto.locationId,
            businessId,
            isActive: true,
          },
        });

        if (!location) {
          throw new NotFoundException(
            'Active stock location not found in this business.',
          );
        }

        const existingStock = await tx.productStock.findUnique({
          where: {
            businessId_productId_locationId: {
              businessId,
              productId: dto.productId,
              locationId: dto.locationId,
            },
          },
        });

        const currentQuantity =
          existingStock?.quantity ?? new Prisma.Decimal(0);

        const newQuantity = new Prisma.Decimal(dto.newQuantity);

        const difference = newQuantity.minus(currentQuantity);

        const stock = await tx.productStock.upsert({
          where: {
            businessId_productId_locationId: {
              businessId,
              productId: dto.productId,
              locationId: dto.locationId,
            },
          },
          create: {
            businessId,
            productId: dto.productId,
            locationId: dto.locationId,
            quantity: newQuantity,
          },
          update: {
            quantity: newQuantity,
          },
        });

        const movement = await tx.stockMovement.create({
          data: {
            businessId,
            productId: dto.productId,
            type: 'ADJUSTMENT',
            quantity: difference,
            fromLocationId: dto.locationId,
            toLocationId: dto.locationId,
            reference: dto.reference?.trim() || null,
            note: dto.note?.trim() || null,
          },
        });

        return {
          message: 'Stock adjusted successfully.',
          previousQuantity: currentQuantity,
          newQuantity,
          difference,
          stock,
          movement,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    if (userId) {
      await this.recordAuditLog(
        businessId, userId, 'CREATE', 'STOCK_MOVEMENT',
        result.movement.id, 'Adjusted inventory stock quantity.',
        {
          type: 'ADJUSTMENT',
          productId: dto.productId,
          locationId: dto.locationId,
          previousQuantity: result.previousQuantity.toString(),
          newQuantity: result.newQuantity.toString(),
          difference: result.difference.toString(),
          ...(dto.reference ? { reference: dto.reference } : {}),
        },
      );
    }

    return result;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2034'
    ) {
      throw new ConflictException(
        'A concurrent stock adjustment occurred. Please retry.',
      );
    }

    throw error;
  }
}

async transferStock(
  businessId: string,
  dto: CreateStockTransferDto,
  userId?: string,
) {
  if (dto.fromLocationId === dto.toLocationId) {
    throw new BadRequestException(
      'Source and destination locations must be different.',
    );
  }

  const result = await this.prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({
      where: {
        id: dto.productId,
        businessId,
        isActive: true,
      },
    });

    if (!product) {
      throw new NotFoundException(
        'Active product not found in this business.',
      );
    }

    const sourceLocation = await tx.stockLocation.findFirst({
      where: {
        id: dto.fromLocationId,
        businessId,
        isActive: true,
      },
    });

    if (!sourceLocation) {
      throw new NotFoundException(
        'Active source stock location not found in this business.',
      );
    }

    const destinationLocation = await tx.stockLocation.findFirst({
      where: {
        id: dto.toLocationId,
        businessId,
        isActive: true,
      },
    });

    if (!destinationLocation) {
      throw new NotFoundException(
        'Active destination stock location not found in this business.',
      );
    }

    const quantity = new Prisma.Decimal(dto.quantity);

    const result = await tx.productStock.updateMany({
      where: {
        businessId,
        productId: dto.productId,
        locationId: dto.fromLocationId,
        quantity: {
          gte: quantity,
        },
      },
      data: {
        quantity: {
          decrement: quantity,
        },
      },
    });

    if (result.count === 0) {
      throw new BadRequestException(
        'Insufficient stock at the source location.',
      );
    }

    const destinationStock = await tx.productStock.upsert({
      where: {
        businessId_productId_locationId: {
          businessId,
          productId: dto.productId,
          locationId: dto.toLocationId,
        },
      },
      create: {
        businessId,
        productId: dto.productId,
        locationId: dto.toLocationId,
        quantity,
      },
      update: {
        quantity: {
          increment: quantity,
        },
      },
    });

    const movement = await tx.stockMovement.create({
      data: {
        businessId,
        productId: dto.productId,
        type: 'TRANSFER',
        quantity,
        fromLocationId: dto.fromLocationId,
        toLocationId: dto.toLocationId,
        reference: dto.reference?.trim() || null,
        note: dto.note?.trim() || null,
      },
    });

    return {
      message: 'Stock transferred successfully.',
      transferredQuantity: quantity,
      destinationStock,
      movement,
    };
  });

  if (userId) {
    await this.recordAuditLog(
      businessId, userId, 'CREATE', 'STOCK_MOVEMENT',
      result.movement.id, 'Transferred stock between locations.',
      {
        type: 'TRANSFER',
        productId: dto.productId,
        fromLocationId: dto.fromLocationId,
        toLocationId: dto.toLocationId,
        quantity: dto.quantity,
        ...(dto.reference ? { reference: dto.reference } : {}),
      },
    );
  }

  return result;
}

async findStockLevels(
  businessId: string,
  dto: GetStockLevelsDto,
) {
  const stocks = await this.prisma.productStock.findMany({
    where: {
      businessId,
      ...(dto.productId ? { productId: dto.productId } : {}),
    },
    include: {
      product: true,
      location: true,
    },
    orderBy: [
      { product: { name: 'asc' } },
      { location: { name: 'asc' } },
    ],
  });

  // Calculate each product's total stock across every location.
  const totalQuantities = new Map<string, Prisma.Decimal>();

  for (const stock of stocks) {
    const productId = stock.productId ?? stock.product.id;
    const currentTotal =
      totalQuantities.get(productId) ?? new Prisma.Decimal(0);

    totalQuantities.set(
      productId,
      currentTotal.add(stock.quantity),
    );
  }

  // Determine low-stock status using combined stock, then apply
  // the location filter to the rows shown to the user.
  const results = stocks
    .filter((stock) =>
      !dto.locationId || stock.locationId === dto.locationId,
    )
    .map((stock) => {
      const productId = stock.productId ?? stock.product.id;
      const totalQuantity =
        totalQuantities.get(productId) ?? new Prisma.Decimal(0);

      return {
        ...stock,
        totalQuantity,
        isLowStock: totalQuantity.lte(stock.product.minimumStock),
      };
    });

  const filteredStocks = dto.lowStockOnly === 'true'
    ? results.filter((stock) => stock.isLowStock)
    : results;

  return {
    total: filteredStocks.length,
    stocks: filteredStocks,
  };
}

async findLowStockProducts(businessId: string) {
  const products = await this.prisma.product.findMany({
    where: {
      businessId,
      isActive: true,
    },
    include: {
      stocks: {
        where: { businessId },
        include: {
          location: true,
        },
      },
    },
    orderBy: { name: 'asc' },
  });

  const lowStockProducts = products
    .map((product) => {
      const totalQuantity = product.stocks.reduce(
        (total, stock) => total.add(stock.quantity),
        new Prisma.Decimal(0),
      );

      return {
        ...product,
        totalQuantity,
        isLowStock: totalQuantity.lte(product.minimumStock),
      };
    })
    .filter((product) => product.isLowStock);

  return {
    total: lowStockProducts.length,
    products: lowStockProducts,
  };
}

async findStockMovements(
  businessId: string,
  dto: GetStockMovementsDto,
) {
  const page = dto.page ?? 1;
  const limit = dto.limit ?? 20;

    const where: Prisma.StockMovementWhereInput = {
    businessId,
    ...(dto.productId ? { productId: dto.productId } : {}),
    ...(dto.type ? { type: dto.type as StockMovementType } : {}),
    ...(dto.locationId
      ? {
          OR: [
            { fromLocationId: dto.locationId },
            { toLocationId: dto.locationId },
          ],
        }
      : {}),
    ...(dto.fromDate || dto.toDate
      ? {
          createdAt: {
            ...(dto.fromDate
              ? { gte: new Date(dto.fromDate) }
              : {}),
            ...(dto.toDate
              ? (() => {
                  const endDate = new Date(dto.toDate!);

                  if (/^\d{4}-\d{2}-\d{2}$/.test(dto.toDate!)) {
                    endDate.setUTCHours(23, 59, 59, 999);
                  }

                  return { lte: endDate };
                })()
              : {}),
          },
        }
      : {}),
  };

  const [movements, total] = await Promise.all([
  this.prisma.stockMovement.findMany({
    where,
    include: {
      product: true,
      fromLocation: true,
      toLocation: true,
    },
    orderBy: { createdAt: 'desc' },
    skip: (page - 1) * limit,
    take: limit,
  }),
  this.prisma.stockMovement.count({ where }),
]);

  return {
    movements,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async createQuote(businessId: string, dto: CreateQuoteDto) {
  if (!dto.items?.length) {
    throw new BadRequestException('A quotation must contain at least one item.');
  }

  return this.prisma.$transaction(async (tx) => {
    if (dto.customerId) {
      const customer = await tx.customer.findFirst({
        where: { id: dto.customerId, businessId },
      });

      if (!customer) {
        throw new NotFoundException('Customer not found in this business.');
      }
    }

    const productIds = [...new Set(dto.items.map((item) => item.productId))];

    const products = await tx.product.findMany({
      where: {
        businessId,
        id: { in: productIds },
        isActive: true,
      },
    });

    if (products.length !== productIds.length) {
      throw new NotFoundException('One or more active products were not found in this business.');
    }

    const productMap = new Map(products.map((product) => [product.id, product]));

    let subtotal = new Prisma.Decimal(0);
    let discountTotal = new Prisma.Decimal(0);

    const items = dto.items.map((item) => {
      const product = productMap.get(item.productId)!;
      const quantity = new Prisma.Decimal(item.quantity);
      const unitPrice = new Prisma.Decimal(item.unitPrice);
      const discount = new Prisma.Decimal(item.discount ?? 0);
      const gross = quantity.mul(unitPrice);

      if (discount.gt(gross)) {
        throw new BadRequestException(`Discount exceeds item value for ${product.name}.`);
      }

      const total = gross.sub(discount);
      subtotal = subtotal.add(gross);
      discountTotal = discountTotal.add(discount);

      return {
        description: product.name,
        quantity,
        unitPrice,
        discount,
        total,
        product: {
          connect: {
            businessId_id: {
              businessId,
              id: product.id,
            },
          },
        },
      };
    });

    const quote = await tx.quote.create({
      data: {
        businessId,
        customerId: dto.customerId ?? null,
        quoteNumber: `QT-${Date.now()}-${randomBytes(3).toString('hex').toUpperCase()}`,
        validUntil: dto.validUntil ? new Date(dto.validUntil) : null,
        notes: dto.notes?.trim() || null,
        subtotal,
        discount: discountTotal,
        total: subtotal.sub(discountTotal),
        items: { create: items },
      },
      include: {
        customer: true,
        items: { include: { product: true } },
      },
    });

    return {
      message: 'Quotation created successfully.',
      quote,
    };
  });
}

async findQuotes(businessId: string, dto: GetQuotesDto) {
  const page = dto.page ?? 1;
  const limit = dto.limit ?? 20;

  const where: Prisma.QuoteWhereInput = {
    businessId,
    ...(dto.status ? { status: dto.status } : {}),
    ...(dto.customerId ? { customerId: dto.customerId } : {}),
    ...(dto.search
      ? {
          OR: [
            { quoteNumber: { contains: dto.search, mode: 'insensitive' } },
            {
              customer: {
                is: {
                  name: { contains: dto.search, mode: 'insensitive' },
                },
              },
            },
          ],
        }
      : {}),
  };

  const [quotes, total] = await Promise.all([
    this.prisma.quote.findMany({
      where,
      include: {
        customer: true,
        items: { include: { product: true } },
        sale: { select: { id: true, saleNumber: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    this.prisma.quote.count({ where }),
  ]);

  return {
    quotes,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async findQuote(businessId: string, quoteId: string) {
  const quote = await this.prisma.quote.findFirst({
    where: {
      id: quoteId,
      businessId,
    },
    include: {
      customer: true,
      items: {
        include: { product: true },
      },
      sale: {
        select: {
          id: true,
          saleNumber: true,
          status: true,
        },
      },
    },
  });

  if (!quote) {
    throw new NotFoundException('Quotation not found in this business.');
  }

  return quote;
}

async updateQuote(
  businessId: string,
  quoteId: string,
  dto: UpdateQuoteDto,
) {
  return this.prisma.$transaction(async (tx) => {
    const existing = await tx.quote.findFirst({
      where: { id: quoteId, businessId },
      include: { items: true },
    });

    if (!existing) {
      throw new NotFoundException('Quotation not found in this business.');
    }

    if (existing.status !== QuoteStatus.DRAFT) {
      throw new BadRequestException('Only draft quotations can be updated.');
    }

    if (dto.customerId !== undefined && dto.customerId !== null) {
      const customer = await tx.customer.findFirst({
        where: { id: dto.customerId, businessId },
      });

      if (!customer) {
        throw new NotFoundException('Customer not found in this business.');
      }
    }

    let subtotal = existing.subtotal;
    let discountTotal = existing.discount;

    if (dto.items !== undefined) {
      if (!dto.items.length) {
        throw new BadRequestException('A quotation must contain at least one item.');
      }

      const productIds = [...new Set(dto.items.map((item) => item.productId))];

      const products = await tx.product.findMany({
        where: {
          businessId,
          id: { in: productIds },
          isActive: true,
        },
      });

      if (products.length !== productIds.length) {
        throw new NotFoundException('One or more active products were not found in this business.');
      }

      const productMap = new Map(products.map((product) => [product.id, product]));

      subtotal = new Prisma.Decimal(0);
      discountTotal = new Prisma.Decimal(0);

      const items = dto.items.map((item) => {
        const product = productMap.get(item.productId)!;
        const quantity = new Prisma.Decimal(item.quantity);
        const unitPrice = new Prisma.Decimal(item.unitPrice);
        const discount = new Prisma.Decimal(item.discount ?? 0);
        const gross = quantity.mul(unitPrice);

        if (discount.gt(gross)) {
          throw new BadRequestException(`Discount exceeds item value for ${product.name}.`);
        }

        const total = gross.sub(discount);
        subtotal = subtotal.add(gross);
        discountTotal = discountTotal.add(discount);

        return {
          businessId,
          quoteId,
          productId: product.id,
          description: product.name,
          quantity,
          unitPrice,
          discount,
          total,
        };
      });

      await tx.quoteItem.deleteMany({
        where: { businessId, quoteId },
      });

      await tx.quoteItem.createMany({ data: items });
    }

    const quote = await tx.quote.update({
      where: {
        businessId_id: { businessId, id: quoteId },
      },
      data: {
        ...(dto.customerId !== undefined
          ? { customerId: dto.customerId || null }
          : {}),
        ...(dto.validUntil !== undefined
          ? { validUntil: dto.validUntil ? new Date(dto.validUntil) : null }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes.trim() || null } : {}),
        ...(dto.items !== undefined
          ? {
              subtotal,
              discount: discountTotal,
              total: subtotal.sub(discountTotal),
            }
          : {}),
      },
      include: {
        customer: true,
        items: { include: { product: true } },
      },
    });

    return {
      message: 'Quotation updated successfully.',
      quote,
    };
  });
}

async updateQuoteStatus(
  businessId: string,
  quoteId: string,
  status: QuoteStatus,
) {
  const quote = await this.prisma.quote.findFirst({
    where: { id: quoteId, businessId },
  });

  if (!quote) {
    throw new NotFoundException('Quotation not found in this business.');
  }

  if (quote.status === QuoteStatus.CONVERTED) {
    throw new BadRequestException('A converted quotation cannot be changed.');
  }

  const allowedTransitions: Record<QuoteStatus, QuoteStatus[]> = {
    DRAFT: [QuoteStatus.SENT],
    SENT: [
      QuoteStatus.ACCEPTED,
      QuoteStatus.REJECTED,
      QuoteStatus.EXPIRED,
    ],
    ACCEPTED: [],
    REJECTED: [],
    EXPIRED: [],
    CONVERTED: [],
  };

  if (!allowedTransitions[quote.status].includes(status)) {
    throw new BadRequestException(
      `Cannot change quotation status from ${quote.status} to ${status}.`,
    );
  }

  return this.prisma.quote.update({
    where: {
      businessId_id: { businessId, id: quoteId },
    },
    data: { status },
    include: {
      customer: true,
      items: { include: { product: true } },
    },
  });
}

async createSale(businessId: string, dto: CreateSaleDto, userId?: string) {
  if (!dto.items?.length) {
    throw new BadRequestException('A sale must contain at least one item.');
  }

  return this.prisma.$transaction(async (tx) => {
    if (dto.customerId) {
      const customer = await tx.customer.findFirst({
        where: { id: dto.customerId, businessId },
      });

      if (!customer) {
        throw new NotFoundException('Customer not found in this business.');
      }
    }

    if (dto.quoteId) {
      const quote = await tx.quote.findFirst({
        where: {
          id: dto.quoteId,
          businessId,
          status: QuoteStatus.ACCEPTED,
        },
      });

      if (!quote) {
        throw new BadRequestException(
          'Only accepted quotations in this business can be converted to sales.',
        );
      }

      const existingSale = await tx.sale.findFirst({
        where: { businessId, quoteId: dto.quoteId },
      });

      if (existingSale) {
        throw new ConflictException('This quotation has already been converted.');
      }
    }

    const productIds = [...new Set(dto.items.map((item) => item.productId))];
    const locationIds = [...new Set(dto.items.map((item) => item.locationId))];

    const [products, locations] = await Promise.all([
      tx.product.findMany({
        where: { businessId, id: { in: productIds }, isActive: true },
      }),
      tx.stockLocation.findMany({
        where: { businessId, id: { in: locationIds }, isActive: true },
      }),
    ]);

    if (products.length !== productIds.length) {
      throw new NotFoundException('One or more active products were not found in this business.');
    }

    if (locations.length !== locationIds.length) {
      throw new NotFoundException('One or more active stock locations were not found in this business.');
    }

    const productMap = new Map(products.map((product) => [product.id, product]));

    let subtotal = new Prisma.Decimal(0);
    let discountTotal = new Prisma.Decimal(0);

    const items = dto.items.map((item) => {
      const product = productMap.get(item.productId)!;
      const quantity = new Prisma.Decimal(item.quantity);
      const unitPrice = new Prisma.Decimal(item.unitPrice);
      const discount = new Prisma.Decimal(item.discount ?? 0);
      const gross = quantity.mul(unitPrice);

      if (discount.gt(gross)) {
        throw new BadRequestException(`Discount exceeds item value for ${product.name}.`);
      }

      const total = gross.sub(discount);
      subtotal = subtotal.add(gross);
      discountTotal = discountTotal.add(discount);

      return {
        businessId,
        productId: product.id,
        locationId: item.locationId,
        description: product.name,
        quantity,
        unitPrice,
        discount,
        total,
      };
    });

    const sale = await tx.sale.create({
      data: {
        businessId,
        customerId: dto.customerId ?? null,
        quoteId: dto.quoteId ?? null,
        saleNumber: `SL-${Date.now()}-${randomBytes(3).toString('hex').toUpperCase()}`,
        notes: dto.notes?.trim() || null,
        subtotal,
        discount: discountTotal,
        total: subtotal.sub(discountTotal),
        items: {
          create: items.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discount: item.discount,
            total: item.total,
            product: {
              connect: {
                businessId_id: {
                  businessId,
                  id: item.productId,
                },
              },
            },
            location: {
              connect: {
                businessId_id: {
                  businessId,
                  id: item.locationId,
                },
              },
            },
          })),
        },
      },
      include: {
        customer: true,
        items: {
          include: { product: true, location: true },
        },
      },
    });

    if (userId) {
      await tx.auditLog.create({
        data: {
          businessId,
          userId,
          action: 'CREATE',
          entity: 'SALE',
          entityId: sale.id,
          description: `Created sale ${sale.saleNumber}.`,
          newValues: {
            saleNumber: sale.saleNumber,
            total: sale.total.toString(),
            customerId: sale.customerId,
            quoteId: sale.quoteId,
          },
        },
      });
    }

    return {
      message: 'Sale created successfully.',
      sale,
    };
  });
}

async findSales(businessId: string, dto: GetSalesDto) {
  const page = dto.page ?? 1;
  const limit = dto.limit ?? 20;

  const where: Prisma.SaleWhereInput = {
    businessId,
    ...(dto.status ? { status: dto.status } : {}),
    ...(dto.customerId ? { customerId: dto.customerId } : {}),
    ...(dto.search
      ? {
          OR: [
            { saleNumber: { contains: dto.search, mode: 'insensitive' } },
            {
              customer: {
                is: {
                  name: { contains: dto.search, mode: 'insensitive' },
                },
              },
            },
          ],
        }
      : {}),
  };

  const [sales, total] = await Promise.all([
    this.prisma.sale.findMany({
      where,
      include: {
        customer: true,
        items: {
          include: { product: true, location: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    this.prisma.sale.count({ where }),
  ]);

  return {
    sales,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async findSale(businessId: string, saleId: string) {
  const sale = await this.prisma.sale.findFirst({
    where: {
      id: saleId,
      businessId,
    },
    include: {
      customer: true,
      quote: true,
      items: {
        include: {
          product: true,
          location: true,
        },
      },
    },
  });

  if (!sale) {
    throw new NotFoundException('Sale not found in this business.');
  }

  return sale;
}

async updateSale(
  businessId: string,
  saleId: string,
  dto: UpdateSaleDto,
) {
  return this.prisma.$transaction(async (tx) => {
    const existing = await tx.sale.findFirst({
      where: { id: saleId, businessId },
    });

    if (!existing) {
      throw new NotFoundException('Sale not found in this business.');
    }

    if (existing.status !== SaleStatus.DRAFT) {
      throw new BadRequestException('Only draft sales can be updated.');
    }

    if (dto.customerId) {
      const customer = await tx.customer.findFirst({
        where: { id: dto.customerId, businessId },
      });

      if (!customer) {
        throw new NotFoundException('Customer not found in this business.');
      }
    }

    let subtotal = existing.subtotal;
    let discountTotal = existing.discount;

    if (dto.items !== undefined) {
      if (!dto.items.length) {
        throw new BadRequestException('A sale must contain at least one item.');
      }

      const productIds = [...new Set(dto.items.map((item) => item.productId))];
      const locationIds = [...new Set(dto.items.map((item) => item.locationId))];

      const [products, locations] = await Promise.all([
        tx.product.findMany({
          where: { businessId, id: { in: productIds }, isActive: true },
        }),
        tx.stockLocation.findMany({
          where: { businessId, id: { in: locationIds }, isActive: true },
        }),
      ]);

      if (products.length !== productIds.length) {
        throw new NotFoundException('One or more active products were not found in this business.');
      }

      if (locations.length !== locationIds.length) {
        throw new NotFoundException('One or more active stock locations were not found in this business.');
      }

      const productMap = new Map(products.map((product) => [product.id, product]));

      subtotal = new Prisma.Decimal(0);
      discountTotal = new Prisma.Decimal(0);

      const items = dto.items.map((item) => {
        const product = productMap.get(item.productId)!;
        const quantity = new Prisma.Decimal(item.quantity);
        const unitPrice = new Prisma.Decimal(item.unitPrice);
        const discount = new Prisma.Decimal(item.discount ?? 0);
        const gross = quantity.mul(unitPrice);

        if (discount.gt(gross)) {
          throw new BadRequestException(`Discount exceeds item value for ${product.name}.`);
        }

        const total = gross.sub(discount);
        subtotal = subtotal.add(gross);
        discountTotal = discountTotal.add(discount);

        return {
          businessId,
          saleId,
          productId: product.id,
          locationId: item.locationId,
          description: product.name,
          quantity,
          unitPrice,
          discount,
          total,
        };
      });

      await tx.saleItem.deleteMany({
        where: { businessId, saleId },
      });

      await tx.saleItem.createMany({ data: items });
    }

    const sale = await tx.sale.update({
      where: {
        businessId_id: { businessId, id: saleId },
      },
      data: {
        ...(dto.customerId !== undefined
          ? { customerId: dto.customerId || null }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes.trim() || null } : {}),
        ...(dto.items !== undefined
          ? {
              subtotal,
              discount: discountTotal,
              total: subtotal.sub(discountTotal),
            }
          : {}),
      },
      include: {
        customer: true,
        items: { include: { product: true, location: true } },
      },
    });

    return {
      message: 'Sale updated successfully.',
      sale,
    };
  });
}

async completeSale(businessId: string, saleId: string) {
  return this.prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findFirst({
      where: { id: saleId, businessId },
      include: { items: true },
    });

    if (!sale) {
      throw new NotFoundException('Sale not found in this business.');
    }

    if (sale.status !== SaleStatus.DRAFT) {
      throw new BadRequestException('Only draft sales can be completed.');
    }

    for (const item of sale.items) {
      const stock = await tx.productStock.updateMany({
          where: {
            businessId,
            productId: item.productId,
            locationId: item.locationId,
            quantity: { gte: item.quantity },
          },
          data: {
            quantity: { decrement: item.quantity },
          },
        });

      if (stock.count !== 1) {
        throw new BadRequestException(
          `Insufficient stock for product ${item.productId} at location ${item.locationId}.`,
        );
      }

      await tx.stockMovement.create({
        data: {
          businessId,
          productId: item.productId,
          fromLocationId: item.locationId,
          type: StockMovementType.ISSUE,
          quantity: item.quantity,
          reference: sale.saleNumber,
          note: 'Stock deducted for completed sale.',
        },
      });
    }

    const completedSale = await tx.sale.update({
      where: {
        businessId_id: { businessId, id: saleId },
      },
      data: {
        status: SaleStatus.COMPLETED,
        completedAt: new Date(),
      },
      include: {
        customer: true,
        items: { include: { product: true, location: true } },
      },
    });

    if (sale.quoteId) {
      await tx.quote.update({
        where: {
          businessId_id: {
            businessId,
            id: sale.quoteId,
          },
        },
        data: { status: QuoteStatus.CONVERTED },
      });
    }

    return {
      message: 'Sale completed and stock deducted successfully.',
      sale: completedSale,
    };
  });
}

async cancelSale(businessId: string, saleId: string) {
  const sale = await this.prisma.sale.findFirst({
    where: { id: saleId, businessId },
  });

  if (!sale) {
    throw new NotFoundException('Sale not found in this business.');
  }

  if (sale.status !== SaleStatus.DRAFT) {
    throw new BadRequestException('Only draft sales can be cancelled.');
  }

  return this.prisma.sale.update({
    where: {
      businessId_id: { businessId, id: saleId },
    },
    data: {
      status: SaleStatus.CANCELLED,
    },
    include: {
      customer: true,
      items: { include: { product: true, location: true } },
    },
  });
}

async createInvoice(businessId: string, dto: CreateInvoiceDto, userId?: string) {
  return this.prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findFirst({
      where: {
        id: dto.saleId,
        businessId,
      },
      include: {
        items: true,
      },
    });

    if (!sale) {
      throw new NotFoundException('Sale not found in this business.');
    }

    if (sale.status !== SaleStatus.COMPLETED) {
      throw new BadRequestException(
        'Only completed sales can be invoiced.',
      );
    }

    const existingInvoice = await tx.invoice.findFirst({
      where: {
        businessId,
        saleId: sale.id,
      },
    });

    if (existingInvoice) {
      throw new ConflictException(
        'An invoice already exists for this sale.',
      );
    }

    const invoiceNumber =
      `INV-${Date.now()}-${randomBytes(3).toString('hex').toUpperCase()}`;

    const invoice = await tx.invoice.create({
      data: {
        businessId,
        customerId: sale.customerId,
        saleId: sale.id,
        invoiceNumber,
        issueDate: new Date(),
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        subtotal: sale.subtotal,
        discount: sale.discount,
        tax: sale.tax,
        total: sale.total,
        notes: dto.notes,
        items: {
          create: sale.items.map((item) => ({
            productId: item.productId,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discount: item.discount,
            total: item.total,
          })),
        },
      },
      include: {
        customer: true,
        items: true,
        sale: true,
      },
    });

    if (userId) {
      await tx.auditLog.create({
        data: {
          businessId,
          userId,
          action: 'CREATE',
          entity: 'INVOICE',
          entityId: invoice.id,
          description: `Created invoice ${invoice.invoiceNumber}.`,
          newValues: {
            invoiceNumber: invoice.invoiceNumber,
            total: invoice.total.toString(),
            saleId: invoice.saleId,
            customerId: invoice.customerId,
          },
        },
      });
    }

    return invoice;
  });
}

async findInvoices(businessId: string, dto: GetInvoicesDto) {
  const page = dto.page ?? 1;
  const limit = dto.limit ?? 20;

  const where: Prisma.InvoiceWhereInput = {
    businessId,
    ...(dto.status ? { status: dto.status } : {}),
    ...(dto.customerId ? { customerId: dto.customerId } : {}),
    ...(dto.search
      ? {
          OR: [
            {
              invoiceNumber: {
                contains: dto.search,
                mode: 'insensitive',
              },
            },
            {
              customer: {
                name: {
                  contains: dto.search,
                  mode: 'insensitive',
                },
              },
            },
          ],
        }
      : {}),
  };

  const [invoices, total] = await this.prisma.$transaction([
    this.prisma.invoice.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: true,
        payments: true,
        sale: true,
      },
    }),
    this.prisma.invoice.count({ where }),
  ]);

  return {
    data: invoices.map((invoice) => {
      const paidAmount = invoice.payments.reduce(
        (sum, payment) => sum.add(payment.amount),
        new Prisma.Decimal(0),
      );

      return {
        ...invoice,
        paidAmount,
        outstandingBalance: new Prisma.Decimal(invoice.total).sub(paidAmount),
      };
    }),
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async findInvoice(businessId: string, invoiceId: string) {
  const invoice = await this.prisma.invoice.findFirst({
    where: {
      id: invoiceId,
      businessId,
    },
    include: {
      customer: true,
      sale: true,
      items: true,
      payments: {
        orderBy: { paidAt: 'desc' },
      },
    },
  });

  if (!invoice) {
    throw new NotFoundException('Invoice not found in this business.');
  }

  const paidAmount = invoice.payments.reduce(
    (sum, payment) => sum.add(payment.amount),
    new Prisma.Decimal(0),
  );

  return {
    ...invoice,
    paidAmount,
    outstandingBalance: new Prisma.Decimal(invoice.total).sub(paidAmount),
  };
}

async createPayment(
  businessId: string,
  invoiceId: string,
  dto: CreatePaymentDto,
  userId?: string,
) {
  try {
    return await this.prisma.$transaction(
      async (tx) => {
        const invoice = await tx.invoice.findFirst({
          where: { id: invoiceId, businessId },
        });

        if (!invoice) {
          throw new NotFoundException(
            'Invoice not found in this business.',
          );
        }

        if (
          invoice.status === InvoiceStatus.DRAFT ||
          invoice.status === InvoiceStatus.CANCELLED ||
          invoice.status === InvoiceStatus.PAID
        ) {
          throw new BadRequestException(
            'This invoice cannot receive payments.',
          );
        }

        const existingPayments = await tx.payment.aggregate({
          where: { businessId, invoiceId },
          _sum: { amount: true },
        });

        const paidSoFar =
          existingPayments._sum.amount ?? new Prisma.Decimal(0);

        const amount = new Prisma.Decimal(dto.amount);
        const balance = new Prisma.Decimal(invoice.total).sub(paidSoFar);

        if (amount.lte(0)) {
          throw new BadRequestException(
            'Payment amount must be greater than zero.',
          );
        }

        if (amount.gt(balance)) {
          throw new BadRequestException(
            'Payment amount exceeds the outstanding balance.',
          );
        }

        const payment = await tx.payment.create({
          data: {
            businessId,
            invoiceId,
            amount,
            method: dto.method,
            reference: dto.reference?.trim() || undefined,
            paidAt: dto.paidAt ? new Date(dto.paidAt) : new Date(),
            notes: dto.notes,
          },
        });

        const newPaidTotal = paidSoFar.add(amount);
        const newBalance = new Prisma.Decimal(invoice.total).sub(
          newPaidTotal,
        );

        let newStatus: InvoiceStatus;

        if (newBalance.equals(0)) {
          newStatus = InvoiceStatus.PAID;
        } else if (
          invoice.dueDate &&
          invoice.dueDate < new Date()
        ) {
          newStatus = InvoiceStatus.OVERDUE;
        } else {
          newStatus = InvoiceStatus.PARTIALLY_PAID;
        }

        const updatedInvoice = await tx.invoice.update({
          where: {
            businessId_id: { businessId, id: invoiceId },
          },
          data: { status: newStatus },
          include: {
            customer: true,
            payments: {
              orderBy: { paidAt: 'desc' },
            },
          },
        });

        if (userId) {
          await tx.auditLog.create({
            data: {
              businessId,
              userId,
              action: 'CREATE',
              entity: 'PAYMENT',
              entityId: payment.id,
              description: `Recorded payment of ${amount.toString()} for invoice ${invoice.invoiceNumber}.`,
              newValues: {
                amount: amount.toString(),
                method: payment.method,
                reference: payment.reference,
                invoiceId,
                invoiceNumber: invoice.invoiceNumber,
              },
            },
          });
        }

        return {
          payment,
          invoice: updatedInvoice,
          paidAmount: newPaidTotal,
          outstandingBalance: newBalance,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'A payment with this reference already exists in this business.',
      );
    }

    throw error;
  }
}

async findPayments(businessId: string, dto: GetPaymentsDto) {
  const page = dto.page ?? 1;
  const limit = dto.limit ?? 20;
  const endDate = dto.endDate ? new Date(dto.endDate) : undefined;

  // Include the entire day when the filter contains only a date.
  if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(dto.endDate!)) {
    endDate.setUTCHours(23, 59, 59, 999);
  }

  const where: Prisma.PaymentWhereInput = {
    businessId,
    ...(dto.method ? { method: dto.method } : {}),
    ...(dto.startDate || dto.endDate
      ? {
          paidAt: {
            ...(dto.startDate ? { gte: new Date(dto.startDate) } : {}),
            ...(endDate ? { lte: endDate } : {}),
          },
        }
      : {}),
    ...(dto.search
      ? {
          OR: [
            { reference: { contains: dto.search, mode: 'insensitive' } },
            {
              invoice: {
                is: {
                  invoiceNumber: {
                    contains: dto.search,
                    mode: 'insensitive',
                  },
                },
              },
            },
            {
              invoice: {
                is: {
                  customer: {
                    is: {
                      name: {
                        contains: dto.search,
                        mode: 'insensitive',
                      },
                    },
                  },
                },
              },
            },
          ],
        }
      : {}),
  };

  const [payments, total, aggregate] = await Promise.all([
    this.prisma.payment.findMany({
      where,
      include: {
        invoice: {
          include: {
            customer: true,
          },
        },
      },
      orderBy: { paidAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    this.prisma.payment.count({ where }),
    this.prisma.payment.aggregate({
      where,
      _sum: { amount: true },
    }),
  ]);

  return {
    payments,
    totalCollected: aggregate._sum.amount ?? new Prisma.Decimal(0),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async updateInvoice(
  businessId: string,
  invoiceId: string,
  dto: UpdateInvoiceDto,
) {
  const invoice = await this.prisma.invoice.findFirst({
    where: { id: invoiceId, businessId },
  });

  if (!invoice) {
    throw new NotFoundException('Invoice not found in this business.');
  }

  if (invoice.status !== InvoiceStatus.DRAFT) {
    throw new BadRequestException(
      'Only draft invoices can be updated.',
    );
  }

  return this.prisma.invoice.update({
    where: {
      businessId_id: { businessId, id: invoiceId },
    },
    data: {
      ...(dto.dueDate !== undefined
        ? { dueDate: new Date(dto.dueDate) }
        : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
    },
    include: {
      customer: true,
      items: true,
      sale: true,
    },
  });
}

async issueInvoice(businessId: string, invoiceId: string) {
  const invoice = await this.prisma.invoice.findFirst({
    where: { id: invoiceId, businessId },
  });

  if (!invoice) {
    throw new NotFoundException('Invoice not found in this business.');
  }

  if (invoice.status !== InvoiceStatus.DRAFT) {
    throw new BadRequestException(
      'Only draft invoices can be issued.',
    );
  }

  return this.prisma.invoice.update({
    where: {
      businessId_id: { businessId, id: invoiceId },
    },
    data: { status: InvoiceStatus.ISSUED },
    include: {
      customer: true,
      items: true,
      sale: true,
    },
  });
}

async cancelInvoice(businessId: string, invoiceId: string) {
  const invoice = await this.prisma.invoice.findFirst({
    where: { id: invoiceId, businessId },
    include: { payments: true },
  });

  if (!invoice) {
    throw new NotFoundException('Invoice not found in this business.');
  }

  if (
    invoice.status !== InvoiceStatus.DRAFT &&
    invoice.status !== InvoiceStatus.ISSUED &&
    invoice.status !== InvoiceStatus.OVERDUE
  ) {
    throw new BadRequestException(
      'This invoice cannot be cancelled.',
    );
  }

  if (invoice.payments.length > 0) {
    throw new BadRequestException(
      'An invoice with recorded payments cannot be cancelled.',
    );
  }

  return this.prisma.invoice.update({
    where: {
      businessId_id: { businessId, id: invoiceId },
    },
    data: { status: InvoiceStatus.CANCELLED },
    include: {
      customer: true,
      items: true,
      sale: true,
    },
  });
}

async updateBusiness(businessId: string, dto: UpdateBusinessDto) {
  await this.findOne(businessId);

  const data: {
    name?: string;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    currency?: string;
  } = {};

  if (dto.name !== undefined) {
    const name = dto.name.trim();

    if (name.length < 2) {
      throw new BadRequestException(
        'Business name must contain at least 2 characters.',
      );
    }

    data.name = name;
  }

  if (dto.email !== undefined) {
    data.email = dto.email?.trim().toLowerCase() || null;
  }

  if (dto.phone !== undefined) {
    data.phone = dto.phone?.trim() || null;
  }

  if (dto.address !== undefined) {
    data.address = dto.address?.trim() || null;
  }

  if (dto.currency !== undefined) {
    data.currency = dto.currency;
  }

  return this.prisma.business.update({
    where: { id: businessId },
    data,
  });
}

async findOne(businessId: string) {
  const business = await this.prisma.business.findUnique({
    where: {
      id: businessId,
    },
  });

  if (!business) {
    throw new NotFoundException('Business not found.');
  }

  return business;
}


async findAuditLogs(businessId: string, dto: GetAuditLogsDto) {
  const page = dto.page ?? 1;
  const limit = dto.limit ?? 20;

  const endDate = dto.endDate ? new Date(dto.endDate) : undefined;
  if (endDate && /^\\d{4}-\\d{2}-\\d{2}$/.test(dto.endDate!)) {
    endDate.setUTCHours(23, 59, 59, 999);
  }

  const where: Prisma.AuditLogWhereInput = {
    businessId,
    ...(dto.action ? { action: dto.action } : {}),
    ...(dto.entity ? { entity: dto.entity } : {}),
    ...(dto.startDate || endDate
      ? {
          createdAt: {
            ...(dto.startDate ? { gte: new Date(dto.startDate) } : {}),
            ...(endDate ? { lte: endDate } : {}),
          },
        }
      : {}),
    ...(dto.search
      ? {
          OR: [
            { description: { contains: dto.search, mode: 'insensitive' } },
            { entity: { contains: dto.search, mode: 'insensitive' } },
            { action: { contains: dto.search, mode: 'insensitive' } },
            {
              user: {
                is: {
                  name: { contains: dto.search, mode: 'insensitive' },
                },
              },
            },
          ],
        }
      : {}),
  };

  const [logs, total] = await Promise.all([
    this.prisma.auditLog.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    this.prisma.auditLog.count({ where }),
  ]);

  return {
    logs,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}


}
