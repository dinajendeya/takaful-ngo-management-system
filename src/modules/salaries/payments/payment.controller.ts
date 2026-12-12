import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import type {
  GeneratePayrollDto,
  ListPaymentsQuery,
  PaymentParams,
  PaySalaryDto,
  UpdatePendingPaymentDto,
} from "./payment.types.js";
import * as paymentService from "./payment.service.js";

export const generatePayroll = async (
  req: Request<{}, unknown, GeneratePayrollDto>,
  res: Response,
) => {
  const result = await paymentService.generatePayroll(req.body, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(result) });
};

export const findAll = async (req: Request, res: Response) => {
  const result = await paymentService.listPayments(
    req.query as unknown as ListPaymentsQuery,
    req.user!,
  );
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<PaymentParams>, res: Response) => {
  const payment = await paymentService.getPaymentById(req.params.id, req.user!);
  return res.status(200).json({ success: true, data: serialize(payment) });
};

export const updatePending = async (
  req: Request<PaymentParams, unknown, UpdatePendingPaymentDto>,
  res: Response,
) => {
  const payment = await paymentService.updatePendingPayment(
    req.params.id,
    req.body,
    (req as any).user,
  );
  return res.status(200).json({ success: true, data: serialize(payment) });
};

export const pay = async (
  req: Request<PaymentParams, unknown, PaySalaryDto>,
  res: Response,
) => {
  const payment = await paymentService.paySalary(
    req.params.id,
    req.body,
    (req as any).user,
  );
  return res.status(200).json({ success: true, data: serialize(payment) });
};
