import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { PrismaClient } = require('../src/generated/prisma');

const prisma = new PrismaClient();

async function main() {
  const perms = [
    ['engagement.read', 'engagement', 'View engagement, surveys, recognition'],
    ['engagement.write', 'engagement', 'Manage engagement, surveys, rewards'],
  ];
  for (const [code, module, description] of perms) {
    await prisma.permission.upsert({
      where: { code },
      update: { module, description },
      create: { code, module, description },
    });
  }
  const codes = perms.map((p) => p[0]);
  const permissionRows = await prisma.permission.findMany({
    where: { code: { in: codes } },
  });
  const roles = await prisma.role.findMany({
    where: {
      code: { in: ['ADMIN', 'HR_HEAD', 'HR_MANAGER', 'CEO', 'SUPER_ADMIN'] },
    },
  });
  let linked = 0;
  for (const role of roles) {
    for (const p of permissionRows) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: role.id, permissionId: p.id },
        },
        update: {},
        create: { roleId: role.id, permissionId: p.id },
      });
      linked++;
    }
  }
  const commWrite = await prisma.permission.findUnique({
    where: { code: 'communications.write' },
  });
  if (commWrite) {
    const rps = await prisma.rolePermission.findMany({
      where: { permissionId: commWrite.id },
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
      linked,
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
