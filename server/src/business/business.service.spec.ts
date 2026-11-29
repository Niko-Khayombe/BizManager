import { Prisma } from '@prisma/client';
import { vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { BusinessService } from './business.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  SYSTEM_PERMISSIONS,
  ROLE_PERMISSION_KEYS,
} from './permissions/permissions.constants.js';
import { BusinessController } from './business.controller.js';
import { PERMISSIONS_KEY } from './permissions/permissions.decorator.js';

describe('BusinessService', () => {
  let service: BusinessService;

  describe('findMembers', () => {
  it('should return members belonging to the specified business', async () => {
    const joinedAt = new Date('2026-11-26T10:00:00.000Z');

    const fakeMemberships = [
      {
        id: 'membership-123',
        createdAt: joinedAt,
        user: {
          id: 'user-123',
          name: 'John Doe',
          email: 'john@example.com',
        },
        role: {
          id: 'role-123',
          name: 'Sales',
          key: 'SALES',
        },
      },
    ];

    mockPrisma.businessMembership.findMany.mockResolvedValue(
      fakeMemberships,
    );

    const result = await service.findMembers('business-123');

    expect(
      mockPrisma.businessMembership.findMany,
    ).toHaveBeenCalledWith({
      where: {
        businessId: 'business-123',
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

    expect(result).toEqual([
      {
        membershipId: 'membership-123',
        joinedAt,
        user: {
          id: 'user-123',
          name: 'John Doe',
          email: 'john@example.com',
        },
        role: {
          id: 'role-123',
          name: 'Sales',
          key: 'SALES',
        },
      },
    ]);

    expect(result[0]).not.toHaveProperty('user.passwordHash');
  });

  it('should return an empty array when the business has no members', async () => {
    mockPrisma.businessMembership.findMany.mockResolvedValue([]);

    const result = await service.findMembers('business-123');

    expect(result).toEqual([]);
  });
});

  describe('findRoles', () => {
    it('should return roles belonging to the specified business', async () => {
      const fakeRoles = [
        {
          id: 'role-123',
          name: 'Accountant',
          key: 'ACCOUNTANT',
        },
        {
          id: 'role-456',
          name: 'Sales',
          key: 'SALES',
        },
      ];

      mockPrisma.role.findMany.mockResolvedValue(fakeRoles);

      const result = await service.findRoles('business-123');

      expect(mockPrisma.role.findMany).toHaveBeenCalledWith({
        where: {
          businessId: 'business-123',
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

      expect(result).toEqual(fakeRoles);
    });

    it('should return an empty array when no roles exist', async () => {
      mockPrisma.role.findMany.mockResolvedValue([]);

      const result = await service.findRoles('business-123');

      expect(result).toEqual([]);
    });
  });

  const mockPrisma = {
    $transaction: vi.fn(),
    businessMembership: {
      findMany: vi.fn(),
    },
    customer: {
     create: vi.fn(),
     deleteMany: vi.fn(),
     findMany: vi.fn(),
     findFirst: vi.fn(),
     update: vi.fn(),
    },
    category: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    product: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    role: {
      findMany: vi.fn(),
    },
    business: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    stockLocation: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    productStock: {
      count: vi.fn(),
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    stockMovement: {
      count: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
    },
      quote: {
      count: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    quoteItem: {
      createMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    sale: {
      count: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      aggregate: vi.fn(),
    },
    saleItem: {
      createMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    invoice: {
      aggregate: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    payment: {
      create: vi.fn(),
      findMany: vi.fn(),
      aggregate: vi.fn(),
    },
    expense: {
      aggregate: vi.fn(),
    },

    purchaseOrder: {
      groupBy: vi.fn(),
    },

    expenseCategory: {
      findMany: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BusinessService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
      ],
    }).compile();

    service = module.get<BusinessService>(BusinessService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createProduct', () => {
  it('should create a product with normalized details and default values', async () => {
    const dto = {
      name: '  Laptop  ',
      description: '  Business laptop  ',
      sku: '  lap-001  ',
      barcode: '  123456789  ',
      sellingPrice: 75000,
      categoryId: 'category-123',
    };

    const fakeProduct = {
      id: 'product-123',
      businessId: 'business-123',
      categoryId: 'category-123',
      name: 'Laptop',
      description: 'Business laptop',
      sku: 'LAP-001',
      barcode: '123456789',
      costPrice: 0,
      sellingPrice: 75000,
      isActive: true,
    };

    mockPrisma.category.findFirst.mockResolvedValue({
      id: 'category-123',
    });

    mockPrisma.product.create.mockResolvedValue(fakeProduct);

    const result = await service.createProduct(
      'business-123',
      dto,
    );

    expect(mockPrisma.category.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'category-123',
        businessId: 'business-123',
      },
      select: {
        id: true,
      },
    });

    expect(mockPrisma.product.create).toHaveBeenCalledWith({
      data: {
        businessId: 'business-123',
        categoryId: 'category-123',
        name: 'Laptop',
        description: 'Business laptop',
        sku: 'LAP-001',
        barcode: '123456789',
        costPrice: 0,
        sellingPrice: 75000,
        minimumStock: 0,
        isActive: true,
      },
    });

    expect(result.product).toEqual(fakeProduct);
    expect(result.message).toBe('Product created successfully.');
  });

  it('should reject a category that does not belong to the business', async () => {
    mockPrisma.category.findFirst.mockResolvedValue(null);

    await expect(
      service.createProduct('business-123', {
        name: 'Laptop',
        sku: 'LAP-001',
        sellingPrice: 75000,
        categoryId: 'other-category',
      }),
    ).rejects.toThrow(
      'Category does not belong to this business.',
    );

    expect(mockPrisma.product.create).not.toHaveBeenCalled();
  });

  it('should reject an empty product name', async () => {
    await expect(
      service.createProduct('business-123', {
        name: '   ',
        sku: 'LAP-001',
        sellingPrice: 75000,
      }),
    ).rejects.toThrow('Product name cannot be empty.');

    expect(mockPrisma.product.create).not.toHaveBeenCalled();
  });

  it('should reject an empty product SKU', async () => {
    await expect(
      service.createProduct('business-123', {
        name: 'Laptop',
        sku: '   ',
        sellingPrice: 75000,
      }),
    ).rejects.toThrow('Product SKU cannot be empty.');

    expect(mockPrisma.product.create).not.toHaveBeenCalled();
  });
});

describe('findProducts', () => {
  it('should return products belonging to the specified business', async () => {
    const fakeProducts = [
      {
        id: 'product-123',
        businessId: 'business-123',
        name: 'Laptop',
        sku: 'LAP-001',
      },
      {
        id: 'product-456',
        businessId: 'business-123',
        name: 'Mouse',
        sku: 'MOU-001',
      },
    ];

    mockPrisma.product.findMany.mockResolvedValue(fakeProducts);

    const result = await service.findProducts('business-123');

    expect(mockPrisma.product.findMany).toHaveBeenCalledWith({
      where: {
        businessId: 'business-123',
      },
      include: {
        category: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    expect(result).toEqual(fakeProducts);
  });

  it('should return an empty array when no products exist', async () => {
    mockPrisma.product.findMany.mockResolvedValue([]);

    const result = await service.findProducts('business-123');

    expect(result).toEqual([]);
  });
});

describe('findProduct', () => {
  it('should retrieve a product belonging to the specified business', async () => {
    const fakeProduct = {
      id: 'product-123',
      businessId: 'business-123',
      name: 'Laptop',
      sku: 'LAP-001',
    };

    mockPrisma.product.findFirst.mockResolvedValue(fakeProduct);

    const result = await service.findProduct(
      'business-123',
      'product-123',
    );

    expect(mockPrisma.product.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'product-123',
        businessId: 'business-123',
      },
      include: {
        category: true,
      },
    });

    expect(result).toEqual(fakeProduct);
  });

  it('should reject a product belonging to another business or not existing', async () => {
    mockPrisma.product.findFirst.mockResolvedValue(null);

    await expect(
      service.findProduct('business-123', 'product-456'),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('updateProduct', () => {
  it('should update a product with normalized details', async () => {
    const dto = {
      name: '  Updated Laptop  ',
      sku: ' lap-002 ',
      description: '  Updated description  ',
      barcode: '  BAR123  ',
      costPrice: 50000,
      sellingPrice: 65000,
      isActive: false,
    };

    const fakeProduct = {
      id: 'product-123',
      name: 'Updated Laptop',
      sku: 'LAP-002',
    };

    mockPrisma.product.findFirst.mockResolvedValue({
      id: 'product-123',
    });

    mockPrisma.product.update.mockResolvedValue(fakeProduct);

    const result = await service.updateProduct(
      'business-123',
      'product-123',
      dto,
    );

    expect(mockPrisma.product.update).toHaveBeenCalledWith({
      where: {
        businessId_id: {
          businessId: 'business-123',
          id: 'product-123',
        },
      },
      data: {
        name: 'Updated Laptop',
        sku: 'LAP-002',
        description: 'Updated description',
        barcode: 'BAR123',
        costPrice: 50000,
        sellingPrice: 65000,
        isActive: false,
      },
      include: {
        category: true,
      },
    });

    expect(result.product).toEqual(fakeProduct);
    expect(result.message).toBe('Product updated successfully.');
  });

  it('should reject a product not belonging to the business', async () => {
    mockPrisma.product.findFirst.mockResolvedValue(null);

    await expect(
      service.updateProduct('business-123', 'product-456', {
        name: 'Updated Laptop',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrisma.product.update).not.toHaveBeenCalled();
  });

  it('should reject an empty product name', async () => {
    mockPrisma.product.findFirst.mockResolvedValue({
      id: 'product-123',
    });

    await expect(
      service.updateProduct('business-123', 'product-123', {
        name: '   ',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject an empty product SKU', async () => {
    mockPrisma.product.findFirst.mockResolvedValue({
      id: 'product-123',
    });

    await expect(
      service.updateProduct('business-123', 'product-123', {
        sku: '   ',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject a category belonging to another business', async () => {
    mockPrisma.product.findFirst.mockResolvedValue({
      id: 'product-123',
    });

    mockPrisma.category.findFirst.mockResolvedValue(null);

    await expect(
      service.updateProduct('business-123', 'product-123', {
        categoryId: 'category-456',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.product.update).not.toHaveBeenCalled();
  });
});

describe('deleteProduct', () => {
  it('should delete a product belonging to the business', async () => {
    mockPrisma.product.deleteMany.mockResolvedValue({
      count: 1,
    });

    const result = await service.deleteProduct(
      'business-123',
      'product-123',
    );

    expect(mockPrisma.product.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'product-123',
        businessId: 'business-123',
      },
    });

    expect(result).toEqual({
      message: 'Product deleted successfully.',
    });
  });

  it('should reject a product not belonging to the business', async () => {
    mockPrisma.product.deleteMany.mockResolvedValue({
      count: 0,
    });

    await expect(
      service.deleteProduct('business-123', 'product-456'),
    ).rejects.toThrow(NotFoundException);
  });
});

    describe('createCategory', () => {
    it('should create a category with normalized details', async () => {
      const dto = {
        name: '  Electronics  ',
        description: '  Electronic products  ',
      };

      const fakeCategory = {
        id: 'category-123',
        businessId: 'business-123',
        name: 'Electronics',
        description: 'Electronic products',
      };

      mockPrisma.category.create.mockResolvedValue(fakeCategory);

      const result = await service.createCategory(
        'business-123',
        dto,
      );

      expect(mockPrisma.category.create).toHaveBeenCalledWith({
        data: {
          businessId: 'business-123',
          name: 'Electronics',
          description: 'Electronic products',
        },
      });

      expect(result.category).toEqual(fakeCategory);
      expect(result.message).toBe('Category created successfully.');
    });

    it('should reject an empty category name', async () => {
      await expect(
        service.createCategory('business-123', {
          name: '   ',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.category.create).not.toHaveBeenCalled();
    });

    it('should reject duplicate category names', async () => {
      const duplicateError =
        new Prisma.PrismaClientKnownRequestError(
          'Unique constraint failed',
          {
            code: 'P2002',
            clientVersion: '6.19.3',
            meta: {
              target: ['businessId', 'name'],
            },
          },
        );

      mockPrisma.category.create.mockRejectedValue(duplicateError);

      await expect(
        service.createCategory('business-123', {
          name: 'Electronics',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

    describe('findCategories', () => {
    it('should return categories belonging to the specified business', async () => {
      const fakeCategories = [
        {
          id: 'category-123',
          businessId: 'business-123',
          name: 'Electronics',
          description: 'Electronic products',
        },
        {
          id: 'category-456',
          businessId: 'business-123',
          name: 'Furniture',
          description: 'Home furniture',
        },
      ];

      mockPrisma.category.findMany.mockResolvedValue(fakeCategories);

      const result = await service.findCategories('business-123');

      expect(mockPrisma.category.findMany).toHaveBeenCalledWith({
        where: {
          businessId: 'business-123',
        },
        orderBy: {
          name: 'asc',
        },
      });

      expect(result).toEqual(fakeCategories);
    });

    it('should return an empty array when no categories exist', async () => {
      mockPrisma.category.findMany.mockResolvedValue([]);

      const result = await service.findCategories('business-123');

      expect(result).toEqual([]);
    });
  });

    describe('findCategory', () => {
    it('should retrieve a category belonging to the specified business', async () => {
      const fakeCategory = {
        id: 'category-123',
        businessId: 'business-123',
        name: 'Electronics',
        description: 'Electronic products',
      };

      mockPrisma.category.findFirst.mockResolvedValue(fakeCategory);

      const result = await service.findCategory(
        'business-123',
        'category-123',
      );

      expect(mockPrisma.category.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'category-123',
          businessId: 'business-123',
        },
      });

      expect(result).toEqual(fakeCategory);
    });

    it('should reject a category belonging to another business or not existing', async () => {
      mockPrisma.category.findFirst.mockResolvedValue(null);

      await expect(
        service.findCategory('business-123', 'category-456'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateCategory', () => {
  it('should update a category with normalized details', async () => {
    const fakeCategory = {
      id: 'category-123',
      businessId: 'business-123',
      name: 'Computers',
      description: 'Computer accessories',
    };

    mockPrisma.category.findFirst.mockResolvedValue({
      id: 'category-123',
    });

    mockPrisma.category.update.mockResolvedValue(fakeCategory);

    const result = await service.updateCategory(
      'business-123',
      'category-123',
      {
        name: '  Computers  ',
        description: '  Computer accessories  ',
      },
    );

    expect(mockPrisma.category.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'category-123',
        businessId: 'business-123',
      },
      select: {
        id: true,
      },
    });

    expect(mockPrisma.category.update).toHaveBeenCalledWith({
      where: {
        id: 'category-123',
      },
      data: {
        name: 'Computers',
        description: 'Computer accessories',
      },
    });

    expect(result.category).toEqual(fakeCategory);
    expect(result.message).toBe('Category updated successfully.');
  });

  it('should reject a category that does not belong to the business', async () => {
    mockPrisma.category.findFirst.mockResolvedValue(null);

    await expect(
      service.updateCategory('business-123', 'category-456', {
        name: 'Computers',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrisma.category.update).not.toHaveBeenCalled();
  });

  it('should reject an empty category name', async () => {
    mockPrisma.category.findFirst.mockResolvedValue({
      id: 'category-123',
    });

    await expect(
      service.updateCategory('business-123', 'category-123', {
        name: '   ',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.category.update).not.toHaveBeenCalled();
  });

  it('should allow clearing the category description', async () => {
    mockPrisma.category.findFirst.mockResolvedValue({
      id: 'category-123',
    });

    mockPrisma.category.update.mockResolvedValue({
      id: 'category-123',
      businessId: 'business-123',
      name: 'Electronics',
      description: null,
    });

    await service.updateCategory(
      'business-123',
      'category-123',
      {
        description: '   ',
      },
    );

    expect(mockPrisma.category.update).toHaveBeenCalledWith({
      where: {
        id: 'category-123',
      },
      data: {
        description: null,
      },
    });
  });
});

describe('deleteCategory', () => {
  it('should delete a category belonging to the specified business', async () => {
    mockPrisma.category.deleteMany.mockResolvedValue({
      count: 1,
    });

    const result = await service.deleteCategory(
      'business-123',
      'category-123',
    );

    expect(mockPrisma.category.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'category-123',
        businessId: 'business-123',
      },
    });

    expect(result).toEqual({
      message: 'Category deleted successfully.',
    });
  });

  it('should reject a category not found in the specified business', async () => {
    mockPrisma.category.deleteMany.mockResolvedValue({
      count: 0,
    });

    await expect(
      service.deleteCategory('business-123', 'category-456'),
    ).rejects.toThrow(NotFoundException);
  });
});

  describe('createCustomer', () => {
  it('should create a customer with normalized details', async () => {
    const dto = {
      name: '  John Doe  ',
      email: '  JOHN@EXAMPLE.COM  ',
      phone: '  0712345678  ',
      address: '  Nairobi  ',
    };

    const fakeCustomer = {
      id: 'customer-123',
      businessId: 'business-123',
      name: 'John Doe',
      email: 'john@example.com',
      phone: '0712345678',
      address: 'Nairobi',
    };

    mockPrisma.customer.create.mockResolvedValue(fakeCustomer);

    const result = await service.createCustomer(
      'business-123',
      dto,
    );

    expect(mockPrisma.customer.create).toHaveBeenCalledWith({
      data: {
        businessId: 'business-123',
        name: 'John Doe',
        email: 'john@example.com',
        phone: '0712345678',
        address: 'Nairobi',
      },
    });

    expect(result.customer).toEqual(fakeCustomer);
    expect(result.message).toBe('Customer created successfully.');
  });

  it('should reject an empty customer name', async () => {
    await expect(
      service.createCustomer('business-123', {
        name: '   ',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.customer.create).not.toHaveBeenCalled();
  });
});

describe('findCustomers', () => {
  it('should retrieve customers belonging to the specified business', async () => {
    const fakeCustomers = [
      {
        id: 'customer-123',
        businessId: 'business-123',
        name: 'John Doe',
        email: 'john@example.com',
        phone: '0712345678',
        address: 'Nairobi',
      },
    ];

    mockPrisma.customer.findMany.mockResolvedValue(fakeCustomers);

    const result = await service.findCustomers('business-123');

    expect(mockPrisma.customer.findMany).toHaveBeenCalledWith({
      where: {
        businessId: 'business-123',
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    expect(result).toEqual(fakeCustomers);
  });

  it('should return an empty array when no customers exist', async () => {
    mockPrisma.customer.findMany.mockResolvedValue([]);

    const result = await service.findCustomers('business-123');

    expect(result).toEqual([]);
  });
});

describe('findCustomer', () => {
  it('should retrieve a customer belonging to the specified business', async () => {
    const fakeCustomer = {
      id: 'customer-123',
      businessId: 'business-123',
      name: 'John Doe',
      email: 'john@example.com',
      phone: '0712345678',
      address: 'Nairobi',
    };

    mockPrisma.customer.findFirst.mockResolvedValue(fakeCustomer);

    const result = await service.findCustomer(
      'business-123',
      'customer-123',
    );

    expect(mockPrisma.customer.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'customer-123',
        businessId: 'business-123',
      },
    });

    expect(result).toEqual(fakeCustomer);
  });

  it('should reject a customer who belongs to another business', async () => {
    mockPrisma.customer.findFirst.mockResolvedValue(null);

    await expect(
      service.findCustomer('business-123', 'customer-456'),
    ).rejects.toThrow(NotFoundException);
  });

  it('should reject a customer who does not exist', async () => {
    mockPrisma.customer.findFirst.mockResolvedValue(null);

    await expect(
      service.findCustomer('business-123', 'customer-999'),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('updateCustomer', () => {
  it('should update a customer belonging to the specified business', async () => {
    const existingCustomer = {
      id: 'customer-123',
    };

    const updatedCustomer = {
      id: 'customer-123',
      businessId: 'business-123',
      name: 'John Updated',
      email: 'john@example.com',
      phone: '0798765432',
      address: 'Nairobi',
    };

    mockPrisma.customer.findFirst.mockResolvedValue(
      existingCustomer,
    );

    mockPrisma.customer.update.mockResolvedValue(
      updatedCustomer,
    );

    const result = await service.updateCustomer(
      'business-123',
      'customer-123',
      {
        name: ' John Updated ',
        phone: ' 0798765432 ',
      },
    );

    expect(mockPrisma.customer.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'customer-123',
        businessId: 'business-123',
      },
      select: {
        id: true,
      },
    });

    expect(mockPrisma.customer.update).toHaveBeenCalledWith({
      where: {
        businessId_id: {
          businessId: 'business-123',
          id: 'customer-123',
        },
      },
      data: {
        name: 'John Updated',
        phone: '0798765432',
      },
    });

    expect(result.customer).toEqual(updatedCustomer);
  });

  it('should reject a customer belonging to another business', async () => {
    mockPrisma.customer.findFirst.mockResolvedValue(null);

    await expect(
      service.updateCustomer('business-123', 'customer-456', {
        name: 'Updated Name',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrisma.customer.update).not.toHaveBeenCalled();
  });

  it('should reject an empty customer name', async () => {
    mockPrisma.customer.findFirst.mockResolvedValue({
      id: 'customer-123',
    });

    await expect(
      service.updateCustomer('business-123', 'customer-123', {
        name: '   ',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.customer.update).not.toHaveBeenCalled();
  });

  it('should normalize email, phone and address', async () => {
    mockPrisma.customer.findFirst.mockResolvedValue({
      id: 'customer-123',
    });

    mockPrisma.customer.update.mockResolvedValue({
      id: 'customer-123',
    });

    await service.updateCustomer(
      'business-123',
      'customer-123',
      {
        email: ' JOHN@EXAMPLE.COM ',
        phone: ' 0712345678 ',
        address: ' Nairobi ',
      },
    );

    expect(mockPrisma.customer.update).toHaveBeenCalledWith({
      where: {
        businessId_id: {
          businessId: 'business-123',
          id: 'customer-123',
        },
      },
      data: {
        email: 'john@example.com',
        phone: '0712345678',
        address: 'Nairobi',
      },
    });
  });
});

describe('deleteCustomer', () => {
  beforeEach(() => {
    mockPrisma.quote.count.mockResolvedValue(0);
    mockPrisma.sale.count.mockResolvedValue(0);
    mockPrisma.invoice.count.mockResolvedValue(0);
  });

  it('should delete a customer with no transaction history', async () => {
    mockPrisma.customer.deleteMany.mockResolvedValue({
      count: 1,
    });

    const result = await service.deleteCustomer(
      'business-123',
      'customer-123',
    );

    expect(mockPrisma.quote.count).toHaveBeenCalledWith({
      where: {
        businessId: 'business-123',
        customerId: 'customer-123',
      },
    });

    expect(mockPrisma.sale.count).toHaveBeenCalledWith({
      where: {
        businessId: 'business-123',
        customerId: 'customer-123',
      },
    });

    expect(mockPrisma.invoice.count).toHaveBeenCalledWith({
      where: {
        businessId: 'business-123',
        customerId: 'customer-123',
      },
    });

    expect(mockPrisma.customer.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'customer-123',
        businessId: 'business-123',
      },
    });

    expect(result).toEqual({
      message: 'Customer deleted successfully.',
    });
  });

  it('should prevent deletion when the customer has quotations', async () => {
    mockPrisma.quote.count.mockResolvedValue(1);

    await expect(
      service.deleteCustomer('business-123', 'customer-123'),
    ).rejects.toThrow(ConflictException);

    expect(mockPrisma.customer.deleteMany).not.toHaveBeenCalled();
  });

  it('should prevent deletion when the customer has sales', async () => {
    mockPrisma.sale.count.mockResolvedValue(1);

    await expect(
      service.deleteCustomer('business-123', 'customer-123'),
    ).rejects.toThrow(ConflictException);

    expect(mockPrisma.customer.deleteMany).not.toHaveBeenCalled();
  });

  it('should prevent deletion when the customer has invoices', async () => {
    mockPrisma.invoice.count.mockResolvedValue(1);

    await expect(
      service.deleteCustomer('business-123', 'customer-123'),
    ).rejects.toThrow(ConflictException);

    expect(mockPrisma.customer.deleteMany).not.toHaveBeenCalled();
  });

  it('should reject a customer not found in the specified business', async () => {
    mockPrisma.customer.deleteMany.mockResolvedValue({
      count: 0,
    });

    await expect(
      service.deleteCustomer('business-123', 'customer-456'),
    ).rejects.toThrow(NotFoundException);
  });
});

  describe('create', () => {
    it('should reject an empty business name', async () => {
      await expect(
        service.create('user-123', {
          name: '   ',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should create a business, default roles and owner membership', async () => {
      const fakeBusiness = {
        id: 'business-123',
        name: 'Edwin Retail Store',
        currency: 'KES',
      };

      const fakeRoles = [
        { id: 'role-1', name: 'Owner', key: 'OWNER' },
        { id: 'role-2', name: 'Admin', key: 'ADMIN' },
        { id: 'role-3', name: 'Manager', key: 'MANAGER' },
        { id: 'role-4', name: 'Sales', key: 'SALES' },
        { id: 'role-5', name: 'Stock Manager', key: 'STOCK_MANAGER' },
        { id: 'role-6', name: 'Accountant', key: 'ACCOUNTANT' },
      ];

      const tx = {
        user: {
          findUnique: vi.fn().mockResolvedValue({ id: 'user-123' }),
        },
        business: {
          create: vi.fn().mockResolvedValue(fakeBusiness),
        },
        role: {
          create: vi.fn()
            .mockImplementation(({ data }) =>
              Promise.resolve({
                ...data,
                id: `role-${fakeRoles.findIndex(
                  (role) => role.key === data.key,
                ) + 1}`,
              }),
            ),
        },
permission: {
  createMany: vi.fn().mockResolvedValue({ count: SYSTEM_PERMISSIONS.length }),
  findMany: vi.fn().mockResolvedValue(
    SYSTEM_PERMISSIONS.map((permission, index) => ({
      id: `permission-${index + 1}`,
      key: permission.key,
    })),
  ),
},
rolePermission: {
  createMany: vi.fn().mockResolvedValue({ count: 10 }),
},
        businessMembership: {
          create: vi.fn().mockResolvedValue({
            userId: 'user-123',
            roleId: 'role-1',
          }),
        },
      };

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      const result = await service.create('user-123', {
        name: 'Edwin Retail Store',
      });

      expect(tx.business.create).toHaveBeenCalled();
      expect(tx.role.create).toHaveBeenCalledTimes(6);
// Verify that the system permission catalogue was registered.
expect(tx.permission.createMany).toHaveBeenCalledWith({
  data: [...SYSTEM_PERMISSIONS],
  skipDuplicates: true,
});

// Verify that permission records were retrieved.
expect(tx.permission.findMany).toHaveBeenCalled();

// Verify that all six roles received permission assignments.
expect(tx.rolePermission.createMany).toHaveBeenCalledTimes(6);

const assignments =
  tx.rolePermission.createMany.mock.calls.map(
    ([argument]) => argument.data,
  );

for (const role of fakeRoles) {
  const roleAssignments = assignments.flat().filter(
    (assignment) => assignment.roleId === role.id,
  );

  expect(roleAssignments).toHaveLength(
    ROLE_PERMISSION_KEYS[
      role.key as keyof typeof ROLE_PERMISSION_KEYS
    ].length,
  );
}
      expect(tx.businessMembership.create).toHaveBeenCalledWith({
        data: {
          businessId: 'business-123',
          userId: 'user-123',
          roleId: 'role-1',
        },
      });

      expect(result.business).toEqual(fakeBusiness);
      expect(result.roles).toHaveLength(6);
      expect(result.membership.role).toBe('Owner');
    });

    it('should reject creation if the user does not exist', async () => {
      const tx = {
        user: {
          findUnique: vi.fn().mockResolvedValue(null),
        },
      };

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      await expect(
        service.create('missing-user', {
          name: 'Test Business',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('addMember', () => {
  const createTransaction = () => ({
    user: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'user-456',
        name: 'Jane Doe',
        email: 'jane@example.com',
      }),
    },
    role: {
      findFirst: vi.fn().mockResolvedValue({
        id: 'role-sales',
        name: 'Sales',
        key: 'SALES',
      }),
    },
    rolePermission: {
      findMany: vi.fn()
        .mockResolvedValueOnce([
          { permission: { key: 'users.manage' } },
        ])
        .mockResolvedValueOnce([
          { permission: { key: 'sales.read' } },
        ]),
    },
    businessMembership: {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({
        id: 'membership-456',
        createdAt: new Date('2026-11-26T10:00:00.000Z'),
        user: {
          id: 'user-456',
          name: 'Jane Doe',
          email: 'jane@example.com',
        },
        role: {
          id: 'role-sales',
          name: 'Sales',
          key: 'SALES',
        },
      }),
    },
  });

  it('should add an existing user to the business', async () => {
    const tx = createTransaction();

    mockPrisma.$transaction.mockImplementation(
      (callback) => callback(tx),
    );

    const result = await service.addMember('business-123', {
      email: ' JANE@example.com ',
      roleId: 'role-sales',
    });

    expect(tx.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'jane@example.com' },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    expect(tx.role.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'role-sales',
        businessId: 'business-123',
      },
      select: {
        id: true,
        name: true,
        key: true,
      },
    });

    expect(tx.businessMembership.create).toHaveBeenCalledWith({
      data: {
        businessId: 'business-123',
        userId: 'user-456',
        roleId: 'role-sales',
      },
      select: expect.any(Object),
    });

    expect(result.membership.user).toEqual({
      id: 'user-456',
      name: 'Jane Doe',
      email: 'jane@example.com',
    });

    expect(result.membership.user).not.toHaveProperty(
      'passwordHash',
    );
  });

  it('should prevent an actor from assigning permissions they do not have', async () => {
    const tx = createTransaction();

    tx.businessMembership.findUnique
      .mockResolvedValueOnce({ roleId: 'actor-role' })
      .mockResolvedValueOnce(null);

    mockPrisma.$transaction.mockImplementation(
      (callback) => callback(tx),
    );

    await expect(
      service.addMember(
        'business-123',
        {
          email: 'jane@example.com',
          roleId: 'role-sales',
        },
        'actor-123',
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(tx.businessMembership.create).not.toHaveBeenCalled();
  });

  it('should reject an email that is not registered', async () => {
    const tx = createTransaction();
    tx.user.findUnique.mockResolvedValue(null);

    mockPrisma.$transaction.mockImplementation(
      (callback) => callback(tx),
    );

    await expect(
      service.addMember('business-123', {
        email: 'missing@example.com',
        roleId: 'role-sales',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(tx.role.findFirst).not.toHaveBeenCalled();
  });

  it('should reject a role that does not belong to the business', async () => {
    const tx = createTransaction();
    tx.role.findFirst.mockResolvedValue(null);

    mockPrisma.$transaction.mockImplementation(
      (callback) => callback(tx),
    );

    await expect(
      service.addMember('business-123', {
        email: 'jane@example.com',
        roleId: 'foreign-role',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(tx.businessMembership.create).not.toHaveBeenCalled();
  });

  it('should reject assignment of the Owner role', async () => {
    const tx = createTransaction();

    tx.role.findFirst.mockResolvedValue({
      id: 'role-owner',
      name: 'Owner',
      key: 'OWNER',
    });

    mockPrisma.$transaction.mockImplementation(
      (callback) => callback(tx),
    );

    await expect(
      service.addMember('business-123', {
        email: 'jane@example.com',
        roleId: 'role-owner',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(tx.businessMembership.create).not.toHaveBeenCalled();
  });

  it('should reject a user who is already a member', async () => {
    const tx = createTransaction();

    tx.businessMembership.findUnique.mockResolvedValue({
      id: 'existing-membership',
    });

    mockPrisma.$transaction.mockImplementation(
      (callback) => callback(tx),
    );

    await expect(
      service.addMember('business-123', {
        email: 'jane@example.com',
        roleId: 'role-sales',
      }),
    ).rejects.toThrow(ConflictException);

    expect(tx.businessMembership.create).not.toHaveBeenCalled();
  });
});

   describe('updateMemberRole', () => {
    const createTransaction = () => ({
      businessMembership: {
        findUnique: vi.fn().mockResolvedValue({
          roleId: 'actor-role',
        }),
        findFirst: vi.fn().mockResolvedValue({
          id: 'membership-456',
          role: {
            key: 'SALES',
          },
        }),
        update: vi.fn().mockResolvedValue({
          id: 'membership-456',
          createdAt: new Date('2026-11-27T08:00:00.000Z'),
          user: {
            id: 'user-456',
            name: 'Jane Doe',
            email: 'jane@example.com',
          },
          role: {
            id: 'role-manager',
            name: 'Manager',
            key: 'MANAGER',
          },
        }),
      },
      rolePermission: {
        findMany: vi.fn()
          .mockResolvedValueOnce([
            { permission: { key: 'users.manage' } },
          ])
          .mockResolvedValueOnce([
            { permission: { key: 'sales.read' } },
          ]),
      },
      role: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'role-manager',
          name: 'Manager',
          key: 'MANAGER',
        }),
      },
    });

    it('should update a member role successfully', async () => {
      const tx = createTransaction();

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      const result = await service.updateMemberRole(
        'business-123',
        'membership-456',
        { roleId: 'role-manager' },
      );

      expect(tx.businessMembership.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'membership-456',
          businessId: 'business-123',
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

      expect(tx.role.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'role-manager',
          businessId: 'business-123',
        },
        select: {
          id: true,
          name: true,
          key: true,
        },
      });

      expect(tx.businessMembership.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'membership-456' },
          data: { roleId: 'role-manager' },
        }),
      );

      expect(result.membership.role.key).toBe('MANAGER');
      expect(result.membership.user).not.toHaveProperty(
        'passwordHash',
      );
    });

    it('should prevent an actor from assigning a role with permissions they do not have', async () => {
      const tx = createTransaction();

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      await expect(
        service.updateMemberRole(
          'business-123',
          'membership-456',
          { roleId: 'role-manager' },
          'actor-123',
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.businessMembership.update).not.toHaveBeenCalled();
    });

    it('should reject a membership not found in the business', async () => {
      const tx = createTransaction();
      tx.businessMembership.findFirst.mockResolvedValue(null);

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      await expect(
        service.updateMemberRole(
          'business-123',
          'missing-membership',
          { roleId: 'role-manager' },
        ),
      ).rejects.toThrow(NotFoundException);

      expect(tx.role.findFirst).not.toHaveBeenCalled();
      expect(tx.businessMembership.update).not.toHaveBeenCalled();
    });

    it('should prevent changing the Owner role', async () => {
      const tx = createTransaction();

      tx.businessMembership.findFirst.mockResolvedValue({
        id: 'owner-membership',
        role: { key: 'OWNER' },
      });

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      await expect(
        service.updateMemberRole(
          'business-123',
          'owner-membership',
          { roleId: 'role-manager' },
        ),
      ).rejects.toThrow(BadRequestException);

      expect(tx.role.findFirst).not.toHaveBeenCalled();
      expect(tx.businessMembership.update).not.toHaveBeenCalled();
    });

    it('should reject a role that does not belong to the business', async () => {
      const tx = createTransaction();
      tx.role.findFirst.mockResolvedValue(null);

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      await expect(
        service.updateMemberRole(
          'business-123',
          'membership-456',
          { roleId: 'foreign-role' },
        ),
      ).rejects.toThrow(NotFoundException);

      expect(tx.businessMembership.update).not.toHaveBeenCalled();
    });

    it('should prevent assigning the Owner role', async () => {
      const tx = createTransaction();

      tx.role.findFirst.mockResolvedValue({
        id: 'role-owner',
        name: 'Owner',
        key: 'OWNER',
      });

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      await expect(
        service.updateMemberRole(
          'business-123',
          'membership-456',
          { roleId: 'role-owner' },
        ),
      ).rejects.toThrow(BadRequestException);

      expect(tx.businessMembership.update).not.toHaveBeenCalled();
    });
  });

    describe('removeMember', () => {
    const createTransaction = () => ({
      businessMembership: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'membership-456',
          role: {
            key: 'SALES',
          },
          user: {
            name: 'Jane Doe',
            email: 'jane@example.com',
          },
        }),
        delete: vi.fn().mockResolvedValue({
          id: 'membership-456',
        }),
      },
    });

    it('should remove a member successfully', async () => {
      const tx = createTransaction();

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      const result = await service.removeMember(
        'business-123',
        'membership-456',
      );

      expect(tx.businessMembership.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'membership-456',
          businessId: 'business-123',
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

      expect(tx.businessMembership.delete).toHaveBeenCalledWith({
        where: {
          id: 'membership-456',
        },
      });

      expect(result).toEqual({
        message: 'Team member removed successfully.',
        member: {
          name: 'Jane Doe',
          email: 'jane@example.com',
        },
      });
    });

    it('should reject a membership not found in the business', async () => {
      const tx = createTransaction();
      tx.businessMembership.findFirst.mockResolvedValue(null);

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      await expect(
        service.removeMember(
          'business-123',
          'missing-membership',
        ),
      ).rejects.toThrow(NotFoundException);

      expect(tx.businessMembership.delete).not.toHaveBeenCalled();
    });

    it('should prevent removing the Owner', async () => {
      const tx = createTransaction();

      tx.businessMembership.findFirst.mockResolvedValue({
        id: 'owner-membership',
        role: {
          key: 'OWNER',
        },
        user: {
          name: 'Business Owner',
          email: 'owner@example.com',
        },
      });

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      await expect(
        service.removeMember(
          'business-123',
          'owner-membership',
        ),
      ).rejects.toThrow(BadRequestException);

      expect(tx.businessMembership.delete).not.toHaveBeenCalled();
    });
    it('should prevent an actor from removing a member whose permissions they do not have', async () => {
      const tx = createTransaction();

      tx.businessMembership.findFirst.mockResolvedValue({
        id: 'membership-456',
        role: {
          id: 'sales-role',
          name: 'Sales',
          key: 'SALES',
        },
        user: {
          name: 'Jane Doe',
          email: 'jane@example.com',
        },
      });

      tx.businessMembership.findUnique = vi.fn().mockResolvedValue({
        roleId: 'actor-role',
      });

      tx.rolePermission = {
        findMany: vi.fn()
          .mockResolvedValueOnce([
            { permission: { key: 'users.manage' } },
          ])
          .mockResolvedValueOnce([
            { permission: { key: 'sales.read' } },
          ]),
      };

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      await expect(
        service.removeMember(
          'business-123',
          'membership-456',
          'actor-123',
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.businessMembership.delete).not.toHaveBeenCalled();
    });
  });

  describe('findMyBusinesses', () => {
    it('should return only the memberships belonging to the user', async () => {
      mockPrisma.businessMembership.findMany.mockResolvedValue([
        {
          id: 'membership-1',
          role: { name: 'Owner', key: 'OWNER' },
          business: {
            id: 'business-123',
            name: 'Edwin Retail Store',
          },
        },
      ]);

      const result = await service.findMyBusinesses('user-123');

      expect(
        mockPrisma.businessMembership.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-123' },
        }),
      );

      expect(result).toHaveLength(1);
      expect(result[0].business.id).toBe('business-123');
    });
  });

  describe('findOne', () => {
    it('should return a business when it exists', async () => {
      const fakeBusiness = {
        id: 'business-123',
        name: 'Edwin Retail Store',
      };

      mockPrisma.business.findUnique.mockResolvedValue(fakeBusiness);

      const result = await service.findOne('business-123');

      expect(result).toEqual(fakeBusiness);
    });

    it('should throw NotFoundException when the business does not exist', async () => {
      mockPrisma.business.findUnique.mockResolvedValue(null);

      await expect(
        service.findOne('missing-business'),
      ).rejects.toThrow(NotFoundException);
    });
  });


    describe('updateBusiness', () => {
  it('should update business settings', async () => {
    mockPrisma.business.findUnique.mockResolvedValue({
      id: 'business-123',
    });

    const updatedBusiness = {
      id: 'business-123',
      name: 'Updated Store',
      email: 'store@example.com',
      currency: 'USD',
    };

    mockPrisma.business.update.mockResolvedValue(updatedBusiness);

    const result = await service.updateBusiness('business-123', {
      name: ' Updated Store ',
      email: ' STORE@example.com ',
      currency: 'USD',
    });

    expect(mockPrisma.business.update).toHaveBeenCalledWith({
      where: { id: 'business-123' },
      data: {
        name: 'Updated Store',
        email: 'store@example.com',
        currency: 'USD',
      },
    });

    expect(result).toEqual(updatedBusiness);
  });

  it('should reject an empty business name', async () => {
    mockPrisma.business.findUnique.mockResolvedValue({
      id: 'business-123',
    });

    await expect(
      service.updateBusiness('business-123', { name: '  ' }),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.business.update).not.toHaveBeenCalled();
  });

  it('should throw when the business does not exist', async () => {
    mockPrisma.business.findUnique.mockResolvedValue(null);

    await expect(
      service.updateBusiness('missing-business', { name: 'New Name' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('should require business.update permission for updating business', () => {
  expect(
    Reflect.getMetadata(
      PERMISSIONS_KEY,
      BusinessController.prototype.updateBusiness,
    ),
  ).toEqual(['business.update']);
});
});

    describe('createRole', () => {
         it('should reject duplicate role names', async () => {
      const tx = createTransaction();

      tx.role.findFirst.mockResolvedValue({
        id: 'existing-role',
      });

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      await expect(
        service.createRole('business-123', {
          name: 'Supervisor',
          permissions: ['sales.read'],
        }),
      ).rejects.toThrow(ConflictException);

      expect(tx.role.create).not.toHaveBeenCalled();
    });
    const createTransaction = () => ({
      businessMembership: {
        findUnique: vi.fn().mockResolvedValue({
          roleId: 'actor-role',
        }),
      },
      role: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({
          id: 'role-supervisor',
          name: 'Supervisor',
          key: 'SUPERVISOR',
          isSystem: false,
        }),
      },
      permission: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'permission-1', key: 'sales.read' },
          { id: 'permission-2', key: 'sales.create' },
        ]),
      },
      rolePermission: {
        findMany: vi.fn().mockResolvedValue([
          { permission: { key: 'sales.read' } },
        ]),
        createMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
    });

    it('should create a custom role and assign permissions', async () => {
      const tx = createTransaction();

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      const result = await service.createRole(
        'business-123',
        {
          name: 'Supervisor',
          permissions: ['sales.read', 'sales.create'],
        },
      );

      expect(tx.role.create).toHaveBeenCalledWith({
        data: {
          businessId: 'business-123',
          name: 'Supervisor',
          key: 'SUPERVISOR',
          isSystem: false,
        },
        select: {
          id: true,
          name: true,
          key: true,
          isSystem: true,
        },
      });

      expect(tx.rolePermission.createMany).toHaveBeenCalledWith({
        data: [
          {
            businessId: 'business-123',
            roleId: 'role-supervisor',
            permissionId: 'permission-1',
          },
          {
            businessId: 'business-123',
            roleId: 'role-supervisor',
            permissionId: 'permission-2',
          },
        ],
      });

      expect(result.role.isSystem).toBe(false);
      expect(result.permissions).toEqual([
        'sales.read',
        'sales.create',
      ]);
    });

    it('should prevent an actor from creating a role with permissions they do not have', async () => {
      const tx = createTransaction();

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      await expect(
        service.createRole(
          'business-123',
          {
            name: 'Privileged Supervisor',
            permissions: ['users.manage'],
          },
          'actor-123',
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.role.create).not.toHaveBeenCalled();
      expect(tx.rolePermission.createMany).not.toHaveBeenCalled();
    });

    it('should reject invalid permission keys', async () => {
      await expect(
        service.createRole('business-123', {
          name: 'Supervisor',
          permissions: ['invalid.permission'],
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should reject reserved system role names', async () => {
      await expect(
        service.createRole('business-123', {
          name: 'Owner',
          permissions: ['sales.read'],
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });
        it('should convert Prisma duplicate errors into ConflictException', async () => {
      const prismaError =
        new Prisma.PrismaClientKnownRequestError(
          'Unique constraint failed',
          {
            code: 'P2002',
            clientVersion: '6.19.3',
            meta: {
              target: ['businessId', 'key'],
            },
          },
        );

      mockPrisma.$transaction.mockRejectedValue(prismaError);

      await expect(
        service.createRole('business-123', {
          name: 'Supervisor',
          permissions: ['sales.read'],
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

    describe('stock location management', () => {
    it('should create a stock location with trimmed details', async () => {
      const dto = {
        name: ' Main Warehouse ',
        description: '  Primary storage  ',
      };

      const fakeLocation = {
        id: 'location-123',
        businessId: 'business-123',
        name: 'Main Warehouse',
        description: 'Primary storage',
      };

      mockPrisma.stockLocation.create.mockResolvedValue(fakeLocation);

      const result = await service.createStockLocation(
        'business-123',
        dto,
      );

      expect(mockPrisma.stockLocation.create).toHaveBeenCalledWith({
        data: {
          businessId: 'business-123',
          name: 'Main Warehouse',
          description: 'Primary storage',
        },
      });

      expect(result.location).toEqual(fakeLocation);
      expect(result.message).toBe(
        'Stock location created successfully.',
      );
    });

    it('should reject an empty stock location name', async () => {
      await expect(
        service.createStockLocation('business-123', {
          name: '   ',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.stockLocation.create).not.toHaveBeenCalled();
    });

    it('should list stock locations belonging to a business', async () => {
      const locations = [
        {
          id: 'location-123',
          businessId: 'business-123',
          name: 'Main Warehouse',
        },
      ];

      mockPrisma.stockLocation.findMany.mockResolvedValue(locations);

      const result = await service.findStockLocations('business-123');

      expect(mockPrisma.stockLocation.findMany).toHaveBeenCalledWith({
        where: { businessId: 'business-123' },
        orderBy: { createdAt: 'desc' },
      });

      expect(result).toEqual(locations);
    });

        it('should find a stock location belonging to a business', async () => {
      const location = {
        id: 'location-123',
        businessId: 'business-123',
        name: 'Main Warehouse',
      };

      mockPrisma.stockLocation.findFirst.mockResolvedValue(location);

      const result = await service.findStockLocation(
        'business-123',
        'location-123',
      );

      expect(mockPrisma.stockLocation.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'location-123',
          businessId: 'business-123',
        },
      });

      expect(result).toEqual(location);
    });

    it('should reject when a stock location does not exist', async () => {
      mockPrisma.stockLocation.findFirst.mockResolvedValue(null);

      await expect(
        service.findStockLocation('business-123', 'missing-location'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should update a stock location', async () => {
      const existingLocation = {
        id: 'location-123',
        businessId: 'business-123',
        name: 'Old Warehouse',
      };

      const updatedLocation = {
        ...existingLocation,
        name: 'New Warehouse',
        description: 'Updated storage',
        isActive: false,
      };

      mockPrisma.stockLocation.findFirst.mockResolvedValue(existingLocation);
      mockPrisma.stockLocation.update.mockResolvedValue(updatedLocation);

      const result = await service.updateStockLocation(
        'business-123',
        'location-123',
        {
          name: ' New Warehouse ',
          description: ' Updated storage ',
          isActive: false,
        },
      );

      expect(mockPrisma.stockLocation.update).toHaveBeenCalledWith({
        where: {
          businessId_id: {
            businessId: 'business-123',
            id: 'location-123',
          },
        },
        data: {
          name: 'New Warehouse',
          description: 'Updated storage',
          isActive: false,
        },
      });

      expect(result.location).toEqual(updatedLocation);
    });

    it('should delete an unused stock location', async () => {
      mockPrisma.stockLocation.findFirst.mockResolvedValue({
        id: 'location-123',
        businessId: 'business-123',
        name: 'Main Warehouse',
      });

      mockPrisma.productStock.count.mockResolvedValue(0);
      mockPrisma.stockMovement.count.mockResolvedValue(0);
      mockPrisma.stockLocation.delete.mockResolvedValue({});

      const result = await service.deleteStockLocation(
        'business-123',
        'location-123',
      );

      expect(mockPrisma.stockLocation.delete).toHaveBeenCalledWith({
        where: {
          businessId_id: {
            businessId: 'business-123',
            id: 'location-123',
          },
        },
      });

      expect(result.message).toBe(
        'Stock location deleted successfully.',
      );
    });

    it('should prevent deleting a location with stock records', async () => {
      mockPrisma.stockLocation.findFirst.mockResolvedValue({
        id: 'location-123',
        businessId: 'business-123',
        name: 'Main Warehouse',
      });

      mockPrisma.productStock.count.mockResolvedValue(1);
      mockPrisma.stockMovement.count.mockResolvedValue(0);

      await expect(
        service.deleteStockLocation('business-123', 'location-123'),
      ).rejects.toThrow(ConflictException);

      expect(mockPrisma.stockLocation.delete).not.toHaveBeenCalled();
    });

    describe('inventory queries', () => {
  it('should return stock levels scoped to the business', async () => {
    const stocks = [
      {
        id: 'stock-1',
        businessId: 'business-123',
        quantity: new Prisma.Decimal(5),
        product: {
          id: 'product-1',
          name: 'Laptop',
          minimumStock: new Prisma.Decimal(3),
        },
        location: { id: 'location-1', name: 'Warehouse' },
      },
    ];

    mockPrisma.productStock.findMany.mockResolvedValue(stocks);

    const result = await service.findStockLevels('business-123', {});

    expect(mockPrisma.productStock.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { businessId: 'business-123' },
      }),
    );
    expect(result.total).toBe(1);
    expect(result.stocks[0].isLowStock).toBe(false);
  });

  it('should use combined stock across locations when determining low-stock status', async () => {
    mockPrisma.productStock.findMany.mockResolvedValue([
      {
        id: 'stock-1',
        productId: 'product-1',
        locationId: 'location-1',
        quantity: new Prisma.Decimal(6),
        product: {
          id: 'product-1',
          minimumStock: new Prisma.Decimal(10),
        },
        location: { id: 'location-1' },
      },
      {
        id: 'stock-2',
        productId: 'product-1',
        locationId: 'location-2',
        quantity: new Prisma.Decimal(7),
        product: {
          id: 'product-1',
          minimumStock: new Prisma.Decimal(10),
        },
        location: { id: 'location-2' },
      },
    ]);

    const result = await service.findStockLevels('business-123', {
      locationId: 'location-1',
    });

    expect(mockPrisma.productStock.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { businessId: 'business-123' },
      }),
    );
    expect(result.total).toBe(1);
    expect(result.stocks[0].id).toBe('stock-1');
    expect(result.stocks[0].quantity.toString()).toBe('6');
    expect(result.stocks[0].totalQuantity.toString()).toBe('13');
    expect(result.stocks[0].isLowStock).toBe(false);
  });

  it('should include all location rows when combined stock is low', async () => {
    mockPrisma.productStock.findMany.mockResolvedValue([
      {
        id: 'stock-1',
        productId: 'product-1',
        locationId: 'location-1',
        quantity: new Prisma.Decimal(3),
        product: {
          id: 'product-1',
          minimumStock: new Prisma.Decimal(10),
        },
        location: { id: 'location-1' },
      },
      {
        id: 'stock-2',
        productId: 'product-1',
        locationId: 'location-2',
        quantity: new Prisma.Decimal(4),
        product: {
          id: 'product-1',
          minimumStock: new Prisma.Decimal(10),
        },
        location: { id: 'location-2' },
      },
    ]);

    const result = await service.findStockLevels('business-123', {
      lowStockOnly: 'true',
    });

    expect(result.total).toBe(2);
    expect(result.stocks.map((stock) => stock.id)).toEqual([
      'stock-1',
      'stock-2',
    ]);
    expect(
      result.stocks.map((stock) => stock.totalQuantity.toString()),
    ).toEqual(['7', '7']);
    expect(result.stocks.every((stock) => stock.isLowStock)).toBe(true);
  });

  it('should filter stock levels to low-stock items when requested', async () => {
    mockPrisma.productStock.findMany.mockResolvedValue([
      {
        id: 'stock-1',
        quantity: new Prisma.Decimal(2),
        product: {
          id: 'product-1',
          minimumStock: new Prisma.Decimal(5),
        },
        location: { id: 'location-1' },
      },
      {
        id: 'stock-2',
        quantity: new Prisma.Decimal(10),
        product: {
          id: 'product-2',
          minimumStock: new Prisma.Decimal(5),
        },
        location: { id: 'location-1' },
      },
    ]);

    const result = await service.findStockLevels(
      'business-123',
      { lowStockOnly: 'true' },
    );

    expect(result.total).toBe(1);
    expect(result.stocks[0].id).toBe('stock-1');
  });

  it('should return products whose combined stock is at or below minimum', async () => {
    mockPrisma.product.findMany.mockResolvedValue([
      {
        id: 'product-1',
        name: 'Laptop',
        minimumStock: new Prisma.Decimal(10),
        stocks: [
          { quantity: new Prisma.Decimal(4), location: { id: 'loc-1' } },
          { quantity: new Prisma.Decimal(3), location: { id: 'loc-2' } },
        ],
      },
      {
        id: 'product-2',
        name: 'Mouse',
        minimumStock: new Prisma.Decimal(5),
        stocks: [
          { quantity: new Prisma.Decimal(20), location: { id: 'loc-1' } },
        ],
      },
    ]);

    const result = await service.findLowStockProducts('business-123');

    expect(mockPrisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { businessId: 'business-123', isActive: true },
      }),
    );
    expect(result.total).toBe(1);
    expect(result.products[0].id).toBe('product-1');
    expect(result.products[0].totalQuantity.toString()).toBe('7');
  });

  it('should include the entire UTC day in the stock movement end-date filter', async () => {
    mockPrisma.stockMovement.findMany.mockResolvedValue([]);
    mockPrisma.stockMovement.count.mockResolvedValue(0);

    await service.findStockMovements('business-123', {
      toDate: '2026-11-29',
    });

    const expectedWhere = {
      businessId: 'business-123',
      createdAt: {
        lte: new Date('2026-11-29T23:59:59.999Z'),
      },
    };

    expect(mockPrisma.stockMovement.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expectedWhere }),
    );
    expect(mockPrisma.stockMovement.count).toHaveBeenCalledWith({
      where: expectedWhere,
    });
  });

  it('should return paginated stock movements', async () => {
    const movements = [{ id: 'movement-1', type: 'RECEIPT' }];

    mockPrisma.stockMovement.findMany.mockResolvedValue(movements);
    mockPrisma.stockMovement.count.mockResolvedValue(21);

    const result = await service.findStockMovements(
      'business-123',
      { page: 2, limit: 10 },
    );

    expect(mockPrisma.stockMovement.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { businessId: 'business-123' },
        skip: 10,
        take: 10,
      }),
    );
    expect(result.pagination).toEqual({
      total: 21,
      page: 2,
      limit: 10,
      totalPages: 3,
    });
  });
});
  });

    describe('stock transaction management', () => {
    const createTransaction = () => ({
      product: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'product-123',
          businessId: 'business-123',
          isActive: true,
        }),
      },
      stockLocation: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'location-123',
          businessId: 'business-123',
          isActive: true,
        }),
      },
      productStock: {
        upsert: vi.fn().mockResolvedValue({
          id: 'stock-123',
          quantity: new Prisma.Decimal(10),
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUnique: vi.fn().mockResolvedValue({
          id: 'stock-123',
          quantity: new Prisma.Decimal(5),
        }),
      },
      stockMovement: {
        create: vi.fn().mockResolvedValue({
          id: 'movement-123',
          type: 'RECEIPT',
        }),
      },
    });

    it('should receive stock and record a movement', async () => {
      const tx = createTransaction();

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      const result = await service.receiveStock('business-123', {
        productId: 'product-123',
        locationId: 'location-123',
        quantity: 10,
        reference: 'PUR-001',
        note: 'Initial stock',
      });

      expect(tx.productStock.upsert).toHaveBeenCalled();
      expect(tx.stockMovement.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          businessId: 'business-123',
          productId: 'product-123',
          type: 'RECEIPT',
          quantity: new Prisma.Decimal(10),
          toLocationId: 'location-123',
          reference: 'PUR-001',
          note: 'Initial stock',
        }),
      });

      expect(result.message).toBe('Stock received successfully.');
    });

    it('should reject receipt when the product does not exist', async () => {
      const tx = createTransaction();
      tx.product.findFirst.mockResolvedValue(null);

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      await expect(
        service.receiveStock('business-123', {
          productId: 'missing-product',
          locationId: 'location-123',
          quantity: 10,
        }),
      ).rejects.toThrow(NotFoundException);

      expect(tx.productStock.upsert).not.toHaveBeenCalled();
      expect(tx.stockMovement.create).not.toHaveBeenCalled();
    });

        it('should issue stock and record a movement', async () => {
      const tx = createTransaction();

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      const result = await service.issueStock('business-123', {
        productId: 'product-123',
        locationId: 'location-123',
        quantity: 5,
        reference: 'SALE-001',
        note: 'Customer purchase',
      });

      expect(tx.productStock.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            businessId: 'business-123',
            productId: 'product-123',
            locationId: 'location-123',
            quantity: {
              gte: new Prisma.Decimal(5),
            },
          }),
        }),
      );

      expect(tx.stockMovement.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          businessId: 'business-123',
          productId: 'product-123',
          type: 'ISSUE',
          quantity: new Prisma.Decimal(5),
          fromLocationId: 'location-123',
          reference: 'SALE-001',
          note: 'Customer purchase',
        }),
      });

      expect(result).toBeDefined();
    });

    it('should reject issuing more stock than available', async () => {
      const tx = createTransaction();
      tx.productStock.updateMany.mockResolvedValue({ count: 0 });

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      await expect(
        service.issueStock('business-123', {
          productId: 'product-123',
          locationId: 'location-123',
          quantity: 50,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(tx.stockMovement.create).not.toHaveBeenCalled();
    });

        it('should adjust stock and record the quantity difference', async () => {
      const tx = createTransaction();

      tx.productStock.findUnique.mockResolvedValue({
        id: 'stock-123',
        quantity: new Prisma.Decimal(10),
      });

      mockPrisma.$transaction.mockImplementation(
        (callback) => callback(tx),
      );

      const result = await service.adjustStock('business-123', {
        productId: 'product-123',
        locationId: 'location-123',
        newQuantity: 7,
        reference: 'COUNT-001',
        note: 'Physical stock count',
      });

      expect(tx.productStock.upsert).toHaveBeenCalled();

      expect(tx.stockMovement.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          businessId: 'business-123',
          productId: 'product-123',
          type: 'ADJUSTMENT',
          quantity: new Prisma.Decimal(-3),
          fromLocationId: 'location-123',
          toLocationId: 'location-123',
          reference: 'COUNT-001',
          note: 'Physical stock count',
        }),
      });

      expect(result.previousQuantity).toEqual(
        new Prisma.Decimal(10),
      );
      expect(result.newQuantity).toEqual(
        new Prisma.Decimal(7),
      );
    });

        it('should convert transaction conflicts into ConflictException', async () => {
      const error = new Prisma.PrismaClientKnownRequestError(
        'Transaction failed due to a write conflict',
        {
          code: 'P2034',
          clientVersion: '6.19.3',
        },
      );

      mockPrisma.$transaction.mockRejectedValue(error);

      await expect(
        service.adjustStock('business-123', {
          productId: 'product-123',
          locationId: 'location-123',
          newQuantity: 10,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should transfer stock between locations and record a movement', async () => {
  const tx = createTransaction();

  mockPrisma.$transaction.mockImplementation(
    (callback) => callback(tx),
  );

  const result = await service.transferStock('business-123', {
    productId: 'product-123',
    fromLocationId: 'location-123',
    toLocationId: 'location-456',
    quantity: 5,
    reference: 'TRANSFER-001',
    note: 'Move stock to branch',
  });

  expect(tx.productStock.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: expect.objectContaining({
        businessId: 'business-123',
        productId: 'product-123',
        locationId: 'location-123',
        quantity: {
          gte: new Prisma.Decimal(5),
        },
      }),
      data: {
        quantity: {
          decrement: new Prisma.Decimal(5),
        },
      },
    }),
  );

  expect(tx.productStock.upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        businessId_productId_locationId: {
          businessId: 'business-123',
          productId: 'product-123',
          locationId: 'location-456',
        },
      },
    }),
  );

  expect(tx.stockMovement.create).toHaveBeenCalledWith({
    data: expect.objectContaining({
      businessId: 'business-123',
      productId: 'product-123',
      type: 'TRANSFER',
      quantity: new Prisma.Decimal(5),
      fromLocationId: 'location-123',
      toLocationId: 'location-456',
      reference: 'TRANSFER-001',
      note: 'Move stock to branch',
    }),
  });

  expect(result.message).toBe('Stock transferred successfully.');
});

it('should reject transfers between the same location', async () => {
  await expect(
    service.transferStock('business-123', {
      productId: 'product-123',
      fromLocationId: 'location-123',
      toLocationId: 'location-123',
      quantity: 5,
    }),
  ).rejects.toThrow(BadRequestException);

  expect(mockPrisma.$transaction).not.toHaveBeenCalled();
});

it('should reject transfers when source stock is insufficient', async () => {
  const tx = createTransaction();
  tx.productStock.updateMany.mockResolvedValue({ count: 0 });

  mockPrisma.$transaction.mockImplementation(
    (callback) => callback(tx),
  );

  await expect(
    service.transferStock('business-123', {
      productId: 'product-123',
      fromLocationId: 'location-123',
      toLocationId: 'location-456',
      quantity: 50,
    }),
  ).rejects.toThrow(BadRequestException);

  expect(tx.productStock.upsert).not.toHaveBeenCalled();
  expect(tx.stockMovement.create).not.toHaveBeenCalled();
});
  });

  describe('getFinancialSummary', () => {
  it('should return financial totals for the business', async () => {
    mockPrisma.sale.aggregate.mockResolvedValue({
      _sum: { total: new Prisma.Decimal(1500) },
      _count: { id: 3 },
    });

    mockPrisma.payment.aggregate.mockResolvedValue({
      _sum: { amount: new Prisma.Decimal(1000) },
      _count: { id: 2 },
    });

    mockPrisma.expense.aggregate.mockResolvedValue({
      _sum: { amount: new Prisma.Decimal(300) },
      _count: { id: 2 },
    });

    mockPrisma.invoice.findMany.mockResolvedValue([
      {
        total: new Prisma.Decimal(500),
        payments: [{ amount: new Prisma.Decimal(200) }],
      },
    ]);

    mockPrisma.purchaseOrder.groupBy.mockResolvedValue([
      {
        status: 'RECEIVED',
        _sum: { total: new Prisma.Decimal(400) },
      },
      {
        status: 'ORDERED',
        _sum: { total: new Prisma.Decimal(250) },
      },
    ]);

    const result = await service.getFinancialSummary(
      'business-123',
      {},
    );

    expect(result.sales.revenue).toEqual(new Prisma.Decimal(1500));
    expect(result.sales.completedCount).toBe(3);
    expect(result.payments.collected).toEqual(new Prisma.Decimal(1000));
    expect(result.expenses.total).toEqual(new Prisma.Decimal(300));
    expect(result.estimatedOperatingProfit).toEqual(
      new Prisma.Decimal(1200),
    );
    expect(result.invoices.outstandingBalance).toEqual(
      new Prisma.Decimal(300),
    );
    expect(result.purchases.receivedTotal).toEqual(
      new Prisma.Decimal(400),
    );
    expect(result.purchases.pendingTotal).toEqual(
      new Prisma.Decimal(250),
    );
  });

  it('should scope all report queries to the requested business', async () => {
    mockPrisma.sale.aggregate.mockResolvedValue({
      _sum: { total: null },
      _count: { id: 0 },
    });
    mockPrisma.payment.aggregate.mockResolvedValue({
      _sum: { amount: null },
      _count: { id: 0 },
    });
    mockPrisma.expense.aggregate.mockResolvedValue({
      _sum: { amount: null },
      _count: { id: 0 },
    });
    mockPrisma.invoice.findMany.mockResolvedValue([]);
    mockPrisma.purchaseOrder.groupBy.mockResolvedValue([]);

    await service.getFinancialSummary('business-456', {});

    expect(mockPrisma.sale.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ businessId: 'business-456' }),
      }),
    );
    expect(mockPrisma.payment.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ businessId: 'business-456' }),
      }),
    );
    expect(mockPrisma.expense.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ businessId: 'business-456' }),
      }),
    );
  });

  it('should reject an invalid date range', async () => {
    await expect(
      service.getFinancialSummary('business-123', {
        fromDate: '2026-11-20',
        toDate: '2026-11-10',
      }),
    ).rejects.toThrow('fromDate cannot be later than toDate.');

    expect(mockPrisma.sale.aggregate).not.toHaveBeenCalled();
  });
});

describe('getDashboard', () => {
  it('should return dashboard metrics and recent records', async () => {
    mockPrisma.sale.aggregate
      .mockResolvedValueOnce({
        _sum: { total: new Prisma.Decimal(5000) },
        _count: { id: 10 },
      })
      .mockResolvedValueOnce({
        _sum: { total: new Prisma.Decimal(1500) },
        _count: { id: 3 },
      });

      for (let i = 0; i < 6; i++) {
      mockPrisma.sale.aggregate.mockResolvedValueOnce({
        _sum: { total: new Prisma.Decimal((i + 1) * 1000) },
        _count: { id: i + 1 },
      });
    }

    mockPrisma.sale.findMany.mockResolvedValue([
      { id: 'sale-1', total: new Prisma.Decimal(500) },
    ]);

    mockPrisma.invoice.aggregate.mockResolvedValue({
      _sum: { total: new Prisma.Decimal(1000) },
      _count: { id: 1 },
    });

    mockPrisma.payment.aggregate.mockResolvedValue({
      _sum: { amount: new Prisma.Decimal(200) },
    });

    mockPrisma.invoice.findMany.mockResolvedValue([
      {
        id: 'invoice-1',
        invoiceNumber: 'INV-001',
        customer: { name: 'Customer One' },
        status: 'ISSUED',
        total: new Prisma.Decimal(1000),
        dueDate: new Date('2026-12-01'),
        payments: [
          { amount: new Prisma.Decimal(200) },
        ],
      },
    ]);

    mockPrisma.product.findMany.mockResolvedValue([]);

    mockPrisma.stockMovement.findMany.mockResolvedValue([
      { id: 'movement-1' },
    ]);

    const result = await service.getDashboard('business-123');

    expect(result.summary.totalRevenue).toEqual(
      new Prisma.Decimal(5000),
    );
    expect(result.summary.totalCompletedSales).toBe(10);
    expect(result.summary.monthlyRevenue).toEqual(
      new Prisma.Decimal(1500),
    );
    expect(result.summary.monthlySalesCount).toBe(3);
    expect(result.summary.outstandingInvoiceTotal).toEqual(
      new Prisma.Decimal(800),
    );
    expect(result.summary.lowStockCount).toBe(0);
    expect(result.recentSales).toHaveLength(1);
    expect(result.outstandingInvoices).toHaveLength(1);
    expect(result.recentStockMovements).toHaveLength(1);
  });
});
});
