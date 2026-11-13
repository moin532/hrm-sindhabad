import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { PrismaClient } = require('../src/generated/prisma');
const prisma = new PrismaClient();

async function main() {
  const perms = [
    ['analytics.read', 'analytics', 'View HR analytics and workforce intelligence'],
    ['analytics.write', 'analytics', 'Manage saved analytics reports and insights'],
  ];
  for (const [code, module, description] of perms) {
    await prisma.permission.upsert({
      where: { code },
      update: { module, description },
      create: { code, module, description },
    });
  }
  const permissionRows = await prisma.permission.findMany({
    where: { code: { in: perms.map((p) => p[0]) } },
  });
  const roles = await prisma.role.findMany({
    where: {
      code: { in: ['ADMIN', 'HR_HEAD', 'HR_MANAGER', 'CEO', 'SUPER_ADMIN'] },
    },
  });
  for (const role of roles) {
    for (const p of permissionRows) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: role.id, permissionId: p.id },
        },
        update: {},
        create: { roleId: role.id, permissionId: p.id },
      });
    }
  }
  const dash = await prisma.permission.findUnique({
    where: { code: 'dashboard.read' },
  });
  if (dash) {
    const rps = await prisma.rolePermission.findMany({
      where: { permissionId: dash.id },
    });
    for (const rp of rps) {
      for (const p of permissionRows) {
        await prisma.rolePermission.upsert({
          where: {
            roleId_permissionId: {
              roleId: rp.roleId,
              permissionId: p.id,
            },
          },
          update: {},
          create: { roleId: rp.roleId, permissionId: p.id },
        });
      }
    }
  }
  console.log(
    JSON.stringify({
      ok: true,
      roles: roles.length,
      perms: permissionRows.map((p) => p.code),
    }),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
