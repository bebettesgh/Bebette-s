import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/adminAuth";
import { prisma } from "@/lib/prisma";

const CONFIRMED_STATUSES = new Set([
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
]);

export async function GET(req: Request) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  try {
    const now = new Date();
    const accraTodayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Accra",
    }).format(now);
    const startOfToday = new Date(`${accraTodayStr}T00:00:00.000Z`);
    const endOfToday = new Date(`${accraTodayStr}T23:59:59.999Z`);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [orders, products, skus, lunchItems, movements] = await Promise.all([
      prisma.order.findMany({
        select: {
          id: true,
          reference: true,
          customerName: true,
          customerPhone: true,
          fulfillmentType: true,
          status: true,
          totalGhs: true,
          orderType: true,
          lunchMenuDate: true,
          createdAt: true,
          items: {
            select: {
              productName: true,
              quantity: true,
              unitPriceGhs: true,
              sku: {
                select: {
                  product: {
                    select: {
                      leadTimeHours: true,
                      category: { select: { name: true, slug: true } },
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.product.findMany({
        select: {
          id: true,
          name: true,
          isAvailable: true,
          category: { select: { name: true } },
        },
      }),
      prisma.productSku.findMany({
        where: { trackInventory: true },
        select: {
          id: true,
          name: true,
          stockQuantity: true,
          reservedQuantity: true,
          lowStockThreshold: true,
          isAvailable: true,
          product: { select: { name: true, isAvailable: true } },
        },
      }),
      prisma.lunchMenuItem.findMany({
        where: {
          OR: [{ isAvailable: false }, { stock: { not: null, lte: 5 } }],
        },
        select: {
          id: true,
          name: true,
          stock: true,
          isAvailable: true,
          menuDay: { select: { date: true } },
        },
        orderBy: { stock: "asc" },
        take: 25,
      }),
      prisma.inventoryMovement.findMany({
        select: { changeType: true, quantityDelta: true },
      }),
    ]);

    const statusCounts: Record<string, number> = {};
    let todaySalesGhs = 0;
    let weeklySalesGhs = 0;
    let monthlySalesGhs = 0;
    let totalConfirmedRevenueGhs = 0;
    let pendingPaymentGhs = 0;
    let paymentSubmittedGhs = 0;
    let todayOrders = 0;
    let weeklyOrders = 0;
    let monthlyOrders = 0;

    const customerOrderCounts = new Map<string, number>();
    const productStats = new Map<string, { name: string; units: number; revenueGhs: number }>();
    const categoryStats = new Map<string, { name: string; units: number; revenueGhs: number }>();

    const upcomingBulkOrders: Array<{
      id: string;
      reference: string;
      customerName: string;
      status: string;
      totalGhs: number;
      fulfillmentType: string;
      createdAt: Date;
    }> = [];

    for (const order of orders) {
      statusCounts[order.status] = (statusCounts[order.status] ?? 0) + 1;
      customerOrderCounts.set(order.customerPhone, (customerOrderCounts.get(order.customerPhone) ?? 0) + 1);

      const isToday = order.createdAt >= startOfToday && order.createdAt <= endOfToday;
      const isWeek = order.createdAt >= sevenDaysAgo;
      const isMonth = order.createdAt >= thirtyDaysAgo;

      if (isToday) todayOrders++;
      if (isWeek) weeklyOrders++;
      if (isMonth) monthlyOrders++;

      if (order.status === "PENDING_PAYMENT") pendingPaymentGhs += order.totalGhs;
      if (order.status === "PAYMENT_SUBMITTED") paymentSubmittedGhs += order.totalGhs;

      if (CONFIRMED_STATUSES.has(order.status)) {
        totalConfirmedRevenueGhs += order.totalGhs;
        if (isToday) todaySalesGhs += order.totalGhs;
        if (isWeek) weeklySalesGhs += order.totalGhs;
        if (isMonth) monthlySalesGhs += order.totalGhs;

        for (const item of order.items) {
          const lineTotal = item.unitPriceGhs * item.quantity;
          const prevProd = productStats.get(item.productName) ?? {
            name: item.productName,
            units: 0,
            revenueGhs: 0,
          };
          prevProd.units += item.quantity;
          prevProd.revenueGhs += lineTotal;
          productStats.set(item.productName, prevProd);

          const catName = item.sku?.product?.category?.name || "Daily Lunch / Custom";
          const prevCat = categoryStats.get(catName) ?? {
            name: catName,
            units: 0,
            revenueGhs: 0,
          };
          prevCat.units += item.quantity;
          prevCat.revenueGhs += lineTotal;
          categoryStats.set(catName, prevCat);
        }
      }

      const isBulkOrPreorder =
        !["COMPLETED", "CANCELLED", "EXPIRED"].includes(order.status) &&
        order.items.some(
          (i) =>
            (i.sku?.product?.leadTimeHours ?? 0) > 0 ||
            i.sku?.product?.category?.slug === "bulk-meals" ||
            i.sku?.product?.category?.slug === "catering"
        );
      if (isBulkOrPreorder && upcomingBulkOrders.length < 10) {
        upcomingBulkOrders.push({
          id: order.id,
          reference: order.reference,
          customerName: order.customerName,
          status: order.status,
          totalGhs: order.totalGhs,
          fulfillmentType: order.fulfillmentType,
          createdAt: order.createdAt,
        });
      }
    }

    const totalCustomers = customerOrderCounts.size;
    const repeatCustomers = Array.from(customerOrderCounts.values()).filter((c) => c > 1).length;

    const movementCounts: Record<string, number> = {};
    for (const m of movements) {
      movementCounts[m.changeType] = (movementCounts[m.changeType] ?? 0) + 1;
    }

    const lowStockSkus = skus.filter(
      (s) => s.stockQuantity !== null && s.stockQuantity <= (s.lowStockThreshold ?? 5)
    );
    const unavailableProducts = products.filter((p) => !p.isAvailable);

    return NextResponse.json({
      overview: {
        totalOrders: orders.length,
        statusCounts,
        todayOrders,
        weeklyOrders,
        monthlyOrders,
        todaySalesGhs,
        weeklySalesGhs,
        monthlySalesGhs,
        totalConfirmedRevenueGhs,
        pendingPaymentGhs,
        paymentSubmittedGhs,
        lowStockSkuCount: lowStockSkus.length,
        unavailableProductCount: unavailableProducts.length,
        lowStockLunchCount: lunchItems.length,
      },
      lowStockSkus,
      unavailableProducts,
      lowStockLunchItems: lunchItems,
      upcomingBulkOrders,
      bestSellingProducts: Array.from(productStats.values())
        .sort((a, b) => b.revenueGhs - a.revenueGhs)
        .slice(0, 10),
      categoryPerformance: Array.from(categoryStats.values()).sort(
        (a, b) => b.revenueGhs - a.revenueGhs
      ),
      customerRetention: {
        totalCustomers,
        repeatCustomers,
        repeatRatePct:
          totalCustomers > 0 ? Math.round((repeatCustomers / totalCustomers) * 100) : 0,
      },
      movementCounts,
    });
  } catch {
    return NextResponse.json({ error: "Could not load analytics." }, { status: 500 });
  }
}
