import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.SUPER_ADMIN_EMAIL ?? "owner@alphatrading.local").toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log("Super admin already exists:", email);
  } else {
    const passwordHash = await bcrypt.hash(process.env.SUPER_ADMIN_PASSWORD ?? "ChangeMe-Admin-123!", 10);
    await prisma.user.create({
      data: {
        email, username: process.env.SUPER_ADMIN_USERNAME ?? "owner", passwordHash,
        role: "SUPER_ADMIN", plan: "PRO_ACTIVE", emailVerified: true,
        proExpiresAt: new Date(Date.now() + 3650 * 86400000),
      },
    });
    console.log("Created super admin:", email);
  }

  // A few public reusable scripts for the Pine library.
  const count = await prisma.script.count();
  if (count === 0) {
    const admin = await prisma.user.findFirst({ where: { role: "SUPER_ADMIN" } });
    if (admin) {
      await prisma.script.createMany({
        data: [
          { userId: admin.id, name: "EMA Crossover (public)", version: "v5", isPublic: true, code: "//@version=5\nindicator(\"EMA Crossover\", overlay=true)\nfast = ta.ema(close, 9)\nslow = ta.ema(close, 21)\nplot(fast, color=color.cyan)\nplot(slow, color=color.orange)\n" },
          { userId: admin.id, name: "RSI (public)", version: "v5", isPublic: true, code: "//@version=5\nindicator(\"RSI\", overlay=false)\nrs = ta.rsi(close, 14)\nplot(rs, color=color.purple)\n" },
        ],
      });
      console.log("Seeded public scripts");
    }
  }
}

main().then(() => prisma.$disconnect()).catch((e) => { console.error(e); process.exit(1); });