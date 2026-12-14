import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { globalErrorHandler } from "./common/middlewares/error-handler.js";
import { AppError } from "./common/utils/AppError.js";

import branchRoutes from "./modules/branches/branch.routes.js";
import authRoutes from "./modules/auth/user-auth/auth.routes.js";
import userRoutes from "./modules/auth/users/user.routes.js";
import familyRoutes from "./modules/family/families/family.routes.js";
import familyRequestRoutes from "./modules/family/family-requests/family-request.routes.js";
import categoryRoutes from "./modules/catalog/categories/category.routes.js";
import itemRoutes from "./modules/catalog/items/item.routes.js";
import parcelRoutes from "./modules/parcels/parcel.routes.js"
import inventoryRoutes from "./modules/inventory/inventories/inventory.routes.js"
import inventoryTransactionRoutes from "./modules/inventory/transactions/transaction.routes.js"
import projectRoutes from "./modules/project/projects/project.routes.js";
import distributionRoutes from "./modules/distribution/distributions/distribution.route.js";
import monetaryDistributionRoutes from "./modules/distribution/monetary-distributions/monetary-distribution.routes.js";
import parcelDistributionRoutes from "./modules/distribution/parcel-distributions/parcel-distribution.routes.js";
import projectFundRoutes from "./modules/project/project-funds/fund.routes.js";
import projectExpenseRoutes from "./modules/project/expenses/expense.routes.js";
import donorRoutes from "./modules/donation/donors/donor.routes.js";
import donationRoutes from "./modules/donation/donations/donation.routes.js";
import accountRoutes from "./modules/financial/accounts/account.route.js";
import expenseRoutes from "./modules/financial/expenses/expense.route.js";
import transactionRoutes from "./modules/financial/transactions/transaction.route.js";
import contractRoutes from "./modules/salary/contracts/contract.route.js";
import paymentRoutes from "./modules/salary/payments/payment.route.js";
import volunteerRoutes from "./modules/volunteers/volunteer.routes.js";
import auditRoutes from "./modules/audit/audit.route.js";

const app = express();

app.use(express.json());
app.use(cors());
app.use(helmet());
app.use(morgan("dev"));

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/families", familyRoutes);
app.use("/api/family-requests", familyRequestRoutes);
app.use("/api/branches", branchRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/items", itemRoutes);
app.use("/api/templates", parcelRoutes);
app.use("/api/inventories", inventoryRoutes);
app.use("/api/inventory-transactions", inventoryTransactionRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/distributions", distributionRoutes);
app.use("/api/distributions/monetary", monetaryDistributionRoutes);
app.use("/api/distributions/parcels", parcelDistributionRoutes);
app.use("/api/project-funds", projectFundRoutes);
app.use("/api/project-expenses", projectExpenseRoutes);
app.use("/api/donors", donorRoutes);
app.use("/api/donations", donationRoutes);
app.use("/api/financial/accounts", accountRoutes);
app.use("/api/financial/expenses", expenseRoutes);
app.use("/api/financial/transactions", transactionRoutes);
app.use("/api/contracts", contractRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/volunteers", volunteerRoutes);
app.use("/api/audits", auditRoutes);

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Takaful API is running",
  });
});

app.use((req, res, next) => {
  next(new AppError(`Route ${req.originalUrl} not found`, 404));
});

app.use(globalErrorHandler);

export default app;