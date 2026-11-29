import { UpdateBusinessDto } from './dto/update-business.dto.js';
import { GetFinancialReportDto } from './dto/get-financial-report.dto.js';
import { CreateExpenseCategoryDto } from './dto/create-expense-category.dto.js';
import { UpdateExpenseCategoryDto } from './dto/update-expense-category.dto.js';
import { CreateExpenseDto } from './dto/create-expense.dto.js';
import { UpdateExpenseDto } from './dto/update-expense.dto.js';
import { GetExpensesDto } from './dto/get-expenses.dto.js';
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
import { CreateQuoteDto } from './dto/create-quote.dto.js';
import { UpdateQuoteDto } from './dto/update-quote.dto.js';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { UpdateSaleDto } from './dto/update-sale.dto.js';
import { GetSalesDto, GetQuotesDto } from './dto/get-sales.dto.js';
import { QuoteStatus } from '@prisma/client';
import { GetStockLevelsDto } from './dto/get-stock-levels.dto.js';
import { GetStockMovementsDto } from './dto/get-stock-movements.dto.js';
import { CreateStockLocationDto } from './dto/create-stock-location.dto.js';
import { UpdateStockLocationDto } from './dto/update-stock-location.dto.js';
import { CreateStockReceiptDto } from './dto/create-stock-receipt.dto.js';
import { CreateStockTransferDto } from './dto/create-stock-transfer.dto.js';
import { CreateStockIssueDto } from './dto/create-stock-issue.dto.js';
import { CreateStockAdjustmentDto } from './dto/create-stock-adjustment.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCustomerDto } from './dto/update-customer.dto.js';
import { CreateCustomerDto } from './dto/create-customer.dto.js';
import { CreateBusinessRoleDto } from './dto/create-business-role.dto.js';
import { UpdateBusinessMemberRoleDto } from './dto/update-business-member-role.dto.js';
import {
  Body,
  Controller,
  Delete,
  Post,
  Param,
  Patch,
  Get,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { BusinessService } from './business.service.js';
import { AddBusinessMemberDto } from './dto/add-business-member.dto.js';
import { CreateBusinessDto } from './dto/create-business.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { BusinessMembershipGuard } from './guards/business-membership.guard.js';
import { PermissionsGuard } from './permissions/permissions.guard.js';
import { RequirePermissions } from './permissions/permissions.decorator.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
  };
}

@Controller('businesses')
@UseGuards(JwtAuthGuard)
export class BusinessController {
  constructor(
    private readonly businessService: BusinessService,
  ) {}

  @Post()
  create(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateBusinessDto,
  ) {
    return this.businessService.create(
      request!.user!.userId,
      dto,
    );
  }

  @Get()
  findMyBusinesses(@Req() request: AuthenticatedRequest) {
    return this.businessService.findMyBusinesses(
      request!.user!.userId,
    );
  }

  @Post(':businessId/members')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('users.manage')
  addMember(
    @Param('businessId') businessId: string,
    @Body() dto: AddBusinessMemberDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.addMember(
          businessId, dto, request!.user!.userId,
        )
      : this.businessService.addMember(businessId, dto);
  }

  @Patch(':businessId/members/:membershipId/role')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('users.manage')
  updateMemberRole(
    @Param('businessId') businessId: string,
    @Param('membershipId') membershipId: string,
    @Body() dto: UpdateBusinessMemberRoleDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.updateMemberRole(
          businessId, membershipId, dto, request!.user!.userId,
        )
      : this.businessService.updateMemberRole(businessId, membershipId, dto);
  }

  @Get(':businessId/members')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('users.read')
  findMembers(
    @Param('businessId') businessId: string,
  ) {
    return this.businessService.findMembers(businessId);
  }

  @Get(':businessId/roles')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('roles.read')
  findRoles(
    @Param('businessId') businessId: string,
  ) {
    return this.businessService.findRoles(businessId);
  }

@Post(':businessId/products')
@UseGuards(BusinessMembershipGuard, PermissionsGuard)
@RequirePermissions('products.create')
createProduct(
  @Param('businessId') businessId: string,
  @Body() dto: CreateProductDto,
  @Req() request?: AuthenticatedRequest,
) {
  return request?.user?.userId
    ? this.businessService.createProduct(
        businessId,
        dto,
        request!.user!.userId,
      )
    : this.businessService.createProduct(businessId, dto);
}

@Get(':businessId/products')
@UseGuards(BusinessMembershipGuard, PermissionsGuard)
@RequirePermissions('products.read')
findProducts(
  @Param('businessId') businessId: string,
) {
  return this.businessService.findProducts(businessId);
}

@Get(':businessId/products/:productId')
@UseGuards(BusinessMembershipGuard, PermissionsGuard)
@RequirePermissions('products.read')
findProduct(
  @Param('businessId') businessId: string,
  @Param('productId') productId: string,
) {
  return this.businessService.findProduct(
    businessId,
    productId,
  );
}

@Patch(':businessId/products/:productId')
@UseGuards(BusinessMembershipGuard, PermissionsGuard)
@RequirePermissions('products.update')
updateProduct(
  @Param('businessId') businessId: string,
  @Param('productId') productId: string,
  @Body() dto: UpdateProductDto,
  @Req() request?: AuthenticatedRequest,
) {
  return request?.user?.userId
    ? this.businessService.updateProduct(
        businessId,
        productId,
        dto,
        request!.user!.userId,
      )
    : this.businessService.updateProduct(
        businessId,
        productId,
        dto,
      );
}

@Delete(':businessId/products/:productId')
@UseGuards(BusinessMembershipGuard, PermissionsGuard)
@RequirePermissions('products.delete')
deleteProduct(
  @Param('businessId') businessId: string,
  @Param('productId') productId: string,
) {
  return this.businessService.deleteProduct(
    businessId,
    productId,
  );
}

@Post(':businessId/categories')
@UseGuards(BusinessMembershipGuard, PermissionsGuard)
@RequirePermissions('categories.create')
createCategory(
  @Param('businessId') businessId: string,
  @Body() dto: CreateCategoryDto,
) {
  return this.businessService.createCategory(businessId, dto);
}

  @Get(':businessId/categories')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('categories.read')
  findCategories(
    @Param('businessId') businessId: string,
  ) {
    return this.businessService.findCategories(businessId);
  }

    @Get(':businessId/categories/:categoryId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('categories.read')
  findCategory(
    @Param('businessId') businessId: string,
    @Param('categoryId') categoryId: string,
  ) {
    return this.businessService.findCategory(
      businessId,
      categoryId,
    );
  }

  @Patch(':businessId/categories/:categoryId')
@UseGuards(BusinessMembershipGuard, PermissionsGuard)
@RequirePermissions('categories.update')
updateCategory(
  @Param('businessId') businessId: string,
  @Param('categoryId') categoryId: string,
  @Body() dto: UpdateCategoryDto,
) {
  return this.businessService.updateCategory(
    businessId,
    categoryId,
    dto,
  );
}

@Delete(':businessId/categories/:categoryId')
@UseGuards(BusinessMembershipGuard, PermissionsGuard)
@RequirePermissions('categories.delete')
deleteCategory(
  @Param('businessId') businessId: string,
  @Param('categoryId') categoryId: string,
) {
  return this.businessService.deleteCategory(
    businessId,
    categoryId,
  );
}

  @Post(':businessId/customers')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('customers.create')
  createCustomer(
    @Param('businessId') businessId: string,
    @Body() dto: CreateCustomerDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.createCustomer(
          businessId, dto,
          request!.user!.userId,
        )
      : this.businessService.createCustomer(
          businessId, dto,
        );
  }

    @Post(':businessId/suppliers')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('suppliers.create')
  createSupplier(
    @Param('businessId') businessId: string,
    @Body() dto: CreateSupplierDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.createSupplier(
          businessId, dto,
          request!.user!.userId,
        )
      : this.businessService.createSupplier(
          businessId, dto,
        );
  }

  @Get(':businessId/suppliers')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('suppliers.read')
  findSuppliers(
    @Param('businessId') businessId: string,
  ) {
    return this.businessService.findSuppliers(businessId);
  }

  @Get(':businessId/suppliers/:supplierId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('suppliers.read')
  findSupplier(
    @Param('businessId') businessId: string,
    @Param('supplierId') supplierId: string,
  ) {
    return this.businessService.findSupplier(businessId, supplierId);
  }

  @Patch(':businessId/suppliers/:supplierId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('suppliers.update')
  updateSupplier(
    @Param('businessId') businessId: string,
    @Param('supplierId') supplierId: string,
    @Body() dto: UpdateSupplierDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.updateSupplier(
          businessId, supplierId, dto,
          request!.user!.userId,
        )
      : this.businessService.updateSupplier(
          businessId, supplierId, dto,
        );
  }

  @Delete(':businessId/suppliers/:supplierId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('suppliers.delete')
  deleteSupplier(
    @Param('businessId') businessId: string,
    @Param('supplierId') supplierId: string,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.deleteSupplier(
          businessId, supplierId,
          request!.user!.userId,
        )
      : this.businessService.deleteSupplier(
          businessId, supplierId,
        );
  }

    // Expense categories

  @Post(':businessId/expense-categories')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('expenses.create')
  createExpenseCategory(
    @Param('businessId') businessId: string,
    @Body() dto: CreateExpenseCategoryDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    const userId = request?.user?.userId;
    return userId
      ? this.businessService.createExpenseCategory(businessId, dto, userId)
      : this.businessService.createExpenseCategory(businessId, dto);
  }

  @Get(':businessId/expense-categories')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('expenses.read')
  findExpenseCategories(
    @Param('businessId') businessId: string,
  ) {
    return this.businessService.findExpenseCategories(businessId);
  }

  @Get(':businessId/expense-categories/:categoryId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('expenses.read')
  findExpenseCategory(
    @Param('businessId') businessId: string,
    @Param('categoryId') categoryId: string,
  ) {
    return this.businessService.findExpenseCategory(businessId, categoryId);
  }

  @Patch(':businessId/expense-categories/:categoryId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('expenses.update')
  updateExpenseCategory(
    @Param('businessId') businessId: string,
    @Param('categoryId') categoryId: string,
    @Body() dto: UpdateExpenseCategoryDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    const userId = request?.user?.userId;
    return userId
      ? this.businessService.updateExpenseCategory(businessId, categoryId, dto, userId)
      : this.businessService.updateExpenseCategory(businessId, categoryId, dto);
  }

  @Delete(':businessId/expense-categories/:categoryId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('expenses.delete')
  deleteExpenseCategory(
    @Param('businessId') businessId: string,
    @Param('categoryId') categoryId: string,
    @Req() request?: AuthenticatedRequest,
  ) {
    const userId = request?.user?.userId;
    return userId
      ? this.businessService.deleteExpenseCategory(businessId, categoryId, userId)
      : this.businessService.deleteExpenseCategory(businessId, categoryId);
  }

  // Expenses

  @Post(':businessId/expenses')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('expenses.create')
  createExpense(
    @Param('businessId') businessId: string,
    @Body() dto: CreateExpenseDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    const userId = request?.user?.userId;
    return userId
      ? this.businessService.createExpense(businessId, dto, userId)
      : this.businessService.createExpense(businessId, dto);
  }

  @Get(':businessId/expenses')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('expenses.read')
  findExpenses(
    @Param('businessId') businessId: string,
    @Query() filters: GetExpensesDto,
  ) {
    return this.businessService.findExpenses(businessId, filters);
  }


  @Get(':businessId/dashboard')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('reports.read')
  getDashboard(
    @Param('businessId') businessId: string,
  ) {
    return this.businessService.getDashboard(businessId);
  }


  @Get(':businessId/reports/financial')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('reports.read')
  getFinancialSummary(
    @Param('businessId') businessId: string,
    @Query() dto: GetFinancialReportDto,
  ) {
    return this.businessService.getFinancialSummary(
      businessId,
      dto,
    );
  }

  // Keep summary before :expenseId to avoid route conflicts.
  @Get(':businessId/expenses/summary')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('expenses.read')
  getExpenseSummary(
    @Param('businessId') businessId: string,
    @Query() filters: GetExpensesDto,
  ) {
    return this.businessService.getExpenseSummary(
      businessId,
      filters.fromDate,
      filters.toDate,
    );
  }

  @Get(':businessId/expenses/:expenseId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('expenses.read')
  findExpense(
    @Param('businessId') businessId: string,
    @Param('expenseId') expenseId: string,
  ) {
    return this.businessService.findExpense(businessId, expenseId);
  }

  @Patch(':businessId/expenses/:expenseId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('expenses.update')
  updateExpense(
    @Param('businessId') businessId: string,
    @Param('expenseId') expenseId: string,
    @Body() dto: UpdateExpenseDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    const userId = request?.user?.userId;
    return userId
      ? this.businessService.updateExpense(businessId, expenseId, dto, userId)
      : this.businessService.updateExpense(businessId, expenseId, dto);
  }

  @Delete(':businessId/expenses/:expenseId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('expenses.delete')
  deleteExpense(
    @Param('businessId') businessId: string,
    @Param('expenseId') expenseId: string,
    @Req() request?: AuthenticatedRequest,
  ) {
    const userId = request?.user?.userId;
    return userId
      ? this.businessService.deleteExpense(businessId, expenseId, userId)
      : this.businessService.deleteExpense(businessId, expenseId);
  }

  @Get(':businessId/customers')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('customers.read')
  findCustomers(
    @Param('businessId') businessId: string,
  ) {
    return this.businessService.findCustomers(businessId);
  }

    @Get(':businessId/customers/:customerId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('customers.read')
  findCustomer(
    @Param('businessId') businessId: string,
    @Param('customerId') customerId: string,
  ) {
    return this.businessService.findCustomer(
      businessId,
      customerId,
    );
  }

  @Patch(':businessId/customers/:customerId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('customers.update')
  updateCustomer(
    @Param('businessId') businessId: string,
    @Param('customerId') customerId: string,
    @Body() dto: UpdateCustomerDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.updateCustomer(
          businessId, customerId, dto,
          request!.user!.userId,
        )
      : this.businessService.updateCustomer(
          businessId, customerId, dto,
        );
  }

    @Delete(':businessId/customers/:customerId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('customers.delete')
  deleteCustomer(
    @Param('businessId') businessId: string,
    @Param('customerId') customerId: string,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.deleteCustomer(
          businessId, customerId,
          request!.user!.userId,
        )
      : this.businessService.deleteCustomer(
          businessId, customerId,
        );
  }

  @Post(':businessId/roles')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('roles.manage')
  createRole(
    @Param('businessId') businessId: string,
    @Body() dto: CreateBusinessRoleDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.createRole(
          businessId, dto, request!.user!.userId,
        )
      : this.businessService.createRole(businessId, dto);
  }

  @Delete(':businessId/members/:membershipId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('users.manage')
  removeMember(
    @Param('businessId') businessId: string,
    @Param('membershipId') membershipId: string,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.removeMember(
          businessId, membershipId, request!.user!.userId,
        )
      : this.businessService.removeMember(businessId, membershipId);
  }
  
    @Post(':businessId/stock-locations')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('inventory.locations.create')
  createStockLocation(
    @Param('businessId') businessId: string,
    @Body() dto: CreateStockLocationDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.createStockLocation(
          businessId, dto, request!.user!.userId,
        )
      : this.businessService.createStockLocation(businessId, dto);
  }

  @Get(':businessId/stock-locations')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('inventory.locations.read')
  findStockLocations(
    @Param('businessId') businessId: string,
  ) {
    return this.businessService.findStockLocations(businessId);
  }

  @Get(':businessId/stock-locations/:locationId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('inventory.locations.read')
  findStockLocation(
    @Param('businessId') businessId: string,
    @Param('locationId') locationId: string,
  ) {
    return this.businessService.findStockLocation(
      businessId,
      locationId,
    );
  }

  @Patch(':businessId/stock-locations/:locationId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('inventory.locations.update')
  updateStockLocation(
    @Param('businessId') businessId: string,
    @Param('locationId') locationId: string,
    @Body() dto: UpdateStockLocationDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.updateStockLocation(
          businessId, locationId, dto, request!.user!.userId,
        )
      : this.businessService.updateStockLocation(
          businessId, locationId, dto,
        );
  }

  @Delete(':businessId/stock-locations/:locationId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('inventory.locations.delete')
  deleteStockLocation(
    @Param('businessId') businessId: string,
    @Param('locationId') locationId: string,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.deleteStockLocation(
          businessId, locationId, request!.user!.userId,
        )
      : this.businessService.deleteStockLocation(businessId, locationId);
  }

  @Post(':businessId/stock/receipts')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('inventory.stock.adjust')
  receiveStock(
    @Param('businessId') businessId: string,
    @Body() dto: CreateStockReceiptDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.receiveStock(
          businessId, dto, request!.user!.userId,
        )
      : this.businessService.receiveStock(businessId, dto);
  }

  @Post(':businessId/stock/issues')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('inventory.stock.adjust')
  issueStock(
    @Param('businessId') businessId: string,
    @Body() dto: CreateStockIssueDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.issueStock(
          businessId, dto, request!.user!.userId,
        )
      : this.businessService.issueStock(businessId, dto);
  }

  @Post(':businessId/stock/adjustments')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('inventory.stock.adjust')
  adjustStock(
    @Param('businessId') businessId: string,
    @Body() dto: CreateStockAdjustmentDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.adjustStock(
          businessId, dto, request!.user!.userId,
        )
      : this.businessService.adjustStock(businessId, dto);
  }

  @Post(':businessId/stock/transfers')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('inventory.stock.transfer')
  transferStock(
    @Param('businessId') businessId: string,
    @Body() dto: CreateStockTransferDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.transferStock(
          businessId, dto, request!.user!.userId,
        )
      : this.businessService.transferStock(businessId, dto);
  }

  @Get(':businessId/stock-levels')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('inventory.stock.read')
  findStockLevels(
    @Param('businessId') businessId: string,
    @Query() dto: GetStockLevelsDto,
  ) {
    return this.businessService.findStockLevels(businessId, dto);
  }

  @Get(':businessId/low-stock')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('inventory.stock.read')
  findLowStockProducts(
    @Param('businessId') businessId: string,
  ) {
    return this.businessService.findLowStockProducts(businessId);
  }

  @Get(':businessId/stock-movements')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('inventory.movements.read')
  findStockMovements(
    @Param('businessId') businessId: string,
    @Query() dto: GetStockMovementsDto,
  ) {
    return this.businessService.findStockMovements(businessId, dto);
  }

  @Post(':businessId/quotes')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('quotes.create')
  createQuote(
    @Param('businessId') businessId: string,
    @Body() dto: CreateQuoteDto,
  ) {
    return this.businessService.createQuote(businessId, dto);
  }

  @Get(':businessId/quotes')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('quotes.read')
  findQuotes(
    @Param('businessId') businessId: string,
    @Query() dto: GetQuotesDto,
  ) {
    return this.businessService.findQuotes(businessId, dto);
  }

  @Get(':businessId/quotes/:quoteId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('quotes.read')
  findQuote(
    @Param('businessId') businessId: string,
    @Param('quoteId') quoteId: string,
  ) {
    return this.businessService.findQuote(businessId, quoteId);
  }

  @Patch(':businessId/quotes/:quoteId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('quotes.update')
  updateQuote(
    @Param('businessId') businessId: string,
    @Param('quoteId') quoteId: string,
    @Body() dto: UpdateQuoteDto,
  ) {
    return this.businessService.updateQuote(businessId, quoteId, dto);
  }

  @Patch(':businessId/quotes/:quoteId/status')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('quotes.update')
  updateQuoteStatus(
    @Param('businessId') businessId: string,
    @Param('quoteId') quoteId: string,
    @Body('status') status: QuoteStatus,
  ) {
    return this.businessService.updateQuoteStatus(
      businessId,
      quoteId,
      status,
    );
  }

  // SALES

  @Post(':businessId/sales')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('sales.create')
  createSale(
    @Param('businessId') businessId: string,
    @Body() dto: CreateSaleDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.createSale(businessId, dto, request.user.userId)
      : this.businessService.createSale(businessId, dto);
  }

  @Get(':businessId/sales')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('sales.read')
  findSales(
    @Param('businessId') businessId: string,
    @Query() dto: GetSalesDto,
  ) {
    return this.businessService.findSales(businessId, dto);
  }

  @Get(':businessId/sales/:saleId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('sales.read')
  findSale(
    @Param('businessId') businessId: string,
    @Param('saleId') saleId: string,
  ) {
    return this.businessService.findSale(businessId, saleId);
  }

  @Patch(':businessId/sales/:saleId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('sales.update')
  updateSale(
    @Param('businessId') businessId: string,
    @Param('saleId') saleId: string,
    @Body() dto: UpdateSaleDto,
  ) {
    return this.businessService.updateSale(businessId, saleId, dto);
  }

  @Post(':businessId/sales/:saleId/complete')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('sales.update')
  completeSale(
    @Param('businessId') businessId: string,
    @Param('saleId') saleId: string,
  ) {
    return this.businessService.completeSale(businessId, saleId);
  }

  @Post(':businessId/sales/:saleId/cancel')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('sales.cancel')
  cancelSale(
    @Param('businessId') businessId: string,
    @Param('saleId') saleId: string,
  ) {
    return this.businessService.cancelSale(businessId, saleId);
  }

    // INVOICES AND PAYMENTS

  @Get(':businessId/payments')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('payments.read')
  findPayments(
    @Param('businessId') businessId: string,
    @Query() dto: GetPaymentsDto,
  ) {
    return this.businessService.findPayments(businessId, dto);
  }

  @Post(':businessId/invoices')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('invoices.create')
  createInvoice(
    @Param('businessId') businessId: string,
    @Body() dto: CreateInvoiceDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.createInvoice(businessId, dto, request.user.userId)
      : this.businessService.createInvoice(businessId, dto);
  }

  @Get(':businessId/invoices')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('invoices.read')
  findInvoices(
    @Param('businessId') businessId: string,
    @Query() dto: GetInvoicesDto,
  ) {
    return this.businessService.findInvoices(businessId, dto);
  }

  @Get(':businessId/invoices/:invoiceId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('invoices.read')
  findInvoice(
    @Param('businessId') businessId: string,
    @Param('invoiceId') invoiceId: string,
  ) {
    return this.businessService.findInvoice(businessId, invoiceId);
  }

  @Patch(':businessId/invoices/:invoiceId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('invoices.update')
  updateInvoice(
    @Param('businessId') businessId: string,
    @Param('invoiceId') invoiceId: string,
    @Body() dto: UpdateInvoiceDto,
  ) {
    return this.businessService.updateInvoice(
      businessId,
      invoiceId,
      dto,
    );
  }

  @Post(':businessId/invoices/:invoiceId/issue')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('invoices.issue')
  issueInvoice(
    @Param('businessId') businessId: string,
    @Param('invoiceId') invoiceId: string,
  ) {
    return this.businessService.issueInvoice(businessId, invoiceId);
  }

  @Post(':businessId/invoices/:invoiceId/cancel')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('invoices.cancel')
  cancelInvoice(
    @Param('businessId') businessId: string,
    @Param('invoiceId') invoiceId: string,
  ) {
    return this.businessService.cancelInvoice(businessId, invoiceId);
  }

  @Post(':businessId/invoices/:invoiceId/payments')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('payments.create')
  createPayment(
    @Param('businessId') businessId: string,
    @Param('invoiceId') invoiceId: string,
    @Body() dto: CreatePaymentDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.createPayment(
          businessId,
          invoiceId,
          dto,
          request!.user!.userId,
        )
      : this.businessService.createPayment(businessId, invoiceId, dto);
  }

  @Get(':businessId/invoices/:invoiceId/payments')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('payments.read')
  getInvoicePayments(
    @Param('businessId') businessId: string,
    @Param('invoiceId') invoiceId: string,
  ) {
    return this.businessService.findInvoice(businessId, invoiceId);
  }

  @Patch(':businessId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('business.update')
  updateBusiness(
    @Param('businessId') businessId: string,
    @Body() dto: UpdateBusinessDto,
  ) {
    return this.businessService.updateBusiness(businessId, dto);
  }

  @Get(':businessId')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('business.read')
  getBusiness(
    @Param('businessId') businessId: string,
  ) {
    return this.businessService.findOne(businessId);
  }

    @Post(':businessId/purchase-orders')
  @RequirePermissions('purchases.create')
  createPurchaseOrder(
    @Param('businessId') businessId: string,
    @Body() dto: CreatePurchaseOrderDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.createPurchaseOrder(businessId, dto, request.user.userId)
      : this.businessService.createPurchaseOrder(businessId, dto);
  }

  @Get(':businessId/purchase-orders')
  @RequirePermissions('purchases.read')
  findPurchaseOrders(@Param('businessId') businessId: string) {
    return this.businessService.findPurchaseOrders(businessId);
  }

  @Get(':businessId/purchase-orders/:purchaseOrderId')
  @RequirePermissions('purchases.read')
  findPurchaseOrder(
    @Param('businessId') businessId: string,
    @Param('purchaseOrderId') purchaseOrderId: string,
  ) {
    return this.businessService.findPurchaseOrder(businessId, purchaseOrderId);
  }

  @Patch(':businessId/purchase-orders/:purchaseOrderId')
  @RequirePermissions('purchases.update')
  updatePurchaseOrder(
    @Param('businessId') businessId: string,
    @Param('purchaseOrderId') purchaseOrderId: string,
    @Body() dto: UpdatePurchaseOrderDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.updatePurchaseOrder(businessId, purchaseOrderId, dto, request.user.userId)
      : this.businessService.updatePurchaseOrder(businessId, purchaseOrderId, dto);
  }

  @Post(':businessId/purchase-orders/:purchaseOrderId/order')
  @RequirePermissions('purchases.update')
  orderPurchaseOrder(
    @Param('businessId') businessId: string,
    @Param('purchaseOrderId') purchaseOrderId: string,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.orderPurchaseOrder(businessId, purchaseOrderId, request.user.userId)
      : this.businessService.orderPurchaseOrder(businessId, purchaseOrderId);
  }

  @Post(':businessId/purchase-orders/:purchaseOrderId/receive')
  @RequirePermissions('purchases.receive')
  receivePurchaseOrder(
    @Param('businessId') businessId: string,
    @Param('purchaseOrderId') purchaseOrderId: string,
    @Body() dto: ReceivePurchaseOrderDto,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.receivePurchaseOrder(businessId, purchaseOrderId, dto, request.user.userId)
      : this.businessService.receivePurchaseOrder(businessId, purchaseOrderId, dto);
  }

  @Post(':businessId/purchase-orders/:purchaseOrderId/cancel')
  @RequirePermissions('purchases.cancel')
  cancelPurchaseOrder(
    @Param('businessId') businessId: string,
    @Param('purchaseOrderId') purchaseOrderId: string,
    @Req() request?: AuthenticatedRequest,
  ) {
    return request?.user?.userId
      ? this.businessService.cancelPurchaseOrder(businessId, purchaseOrderId, request.user.userId)
      : this.businessService.cancelPurchaseOrder(businessId, purchaseOrderId);
  }

  @Get(':businessId/audit-logs')
@UseGuards(BusinessMembershipGuard, PermissionsGuard)
@RequirePermissions('audit.read')
findAuditLogs(
  @Param('businessId') businessId: string,
  @Query() dto: GetAuditLogsDto,
) {
  return this.businessService.findAuditLogs(businessId, dto);
}


}
